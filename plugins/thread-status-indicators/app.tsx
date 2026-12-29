import { useEffect, useLayoutEffect, useState, type ComponentType } from "react";
import {
  definePluginApp,
  useSdk,
  useSettings,
  useSidebarThreadDraft,
  useSidebarThreadRowStatuses,
  type ExperimentalThreadRowMetadataDataInput,
  type ExperimentalThreadRowMetadataProps,
  type PluginBrowserBbSdk,
  type PluginSidebarThreadRowStatus,
} from "@get-bb/plugin-sdk/app";
import {
  clearAllOverlays,
  EMPTY_SNAPSHOT,
  isOwnMutation,
  OVERLAY_CSS,
  STYLE_ATTR,
  syncSidebarThreadIndicators,
  type ThreadStatusSnapshot,
} from "./dom-sync.js";
import {
  indexSidebarThreads,
  parseSettings,
  type SidebarThreadSummary,
  type ThreadStatusSettings,
} from "./status-logic.js";

const EMPTY_STRING_SET: ReadonlySet<string> = new Set();

interface StoreState {
  threads: readonly SidebarThreadSummary[];
  rowStatuses: ReadonlyMap<string, PluginSidebarThreadRowStatus>;
  unreadSideChatSourceIds: ReadonlySet<string>;
  settings: ThreadStatusSettings;
  draftCounts: Map<string, number>;
}

const storeState: StoreState = {
  threads: [],
  rowStatuses: new Map(),
  unreadSideChatSourceIds: EMPTY_STRING_SET,
  settings: EMPTY_SNAPSHOT.settings,
  draftCounts: new Map(),
};

let currentSnapshot: ThreadStatusSnapshot = EMPTY_SNAPSHOT;
const storeListeners = new Set<() => void>();

function rebuildSnapshot(): void {
  const draftThreadIds = new Set<string>();
  for (const [threadId, count] of storeState.draftCounts) {
    if (count > 0) draftThreadIds.add(threadId);
  }
  currentSnapshot = {
    index: indexSidebarThreads(storeState.threads),
    rowStatuses: storeState.rowStatuses,
    draftThreadIds,
    unreadSideChatSourceIds: storeState.unreadSideChatSourceIds,
    settings: storeState.settings,
  };
  for (const listener of storeListeners) {
    listener();
  }
}

function setCollectedState(next: {
  threads: readonly SidebarThreadSummary[];
  rowStatuses: ReadonlyMap<string, PluginSidebarThreadRowStatus>;
  unreadSideChatSourceIds: ReadonlySet<string>;
  settings: ThreadStatusSettings;
}): void {
  storeState.threads = next.threads;
  storeState.rowStatuses = next.rowStatuses;
  storeState.unreadSideChatSourceIds = next.unreadSideChatSourceIds;
  storeState.settings = next.settings;
  rebuildSnapshot();
}

function resetCollectedState(): void {
  storeState.threads = [];
  storeState.rowStatuses = new Map();
  storeState.unreadSideChatSourceIds = EMPTY_STRING_SET;
  storeState.settings = EMPTY_SNAPSHOT.settings;
  rebuildSnapshot();
}

function adjustDraftCount(threadId: string, delta: 1 | -1): void {
  const prev = storeState.draftCounts.get(threadId) ?? 0;
  const next = Math.max(0, prev + delta);
  if (next === 0) {
    storeState.draftCounts.delete(threadId);
  } else {
    storeState.draftCounts.set(threadId, next);
  }
  if ((prev > 0) !== (next > 0)) {
    rebuildSnapshot();
  }
}

function sameStringSet(
  left: ReadonlySet<string>,
  right: ReadonlySet<string>,
): boolean {
  if (left.size !== right.size) return false;
  for (const item of left) {
    if (!right.has(item)) return false;
  }
  return true;
}

function useUnreadSideChatSourceIds(
  sdk: PluginBrowserBbSdk,
  enabled: boolean,
): ReadonlySet<string> {
  const [sourceIds, setSourceIds] =
    useState<ReadonlySet<string>>(EMPTY_STRING_SET);

  useEffect(() => {
    if (!enabled) {
      setSourceIds((prev) => (prev.size === 0 ? prev : EMPTY_STRING_SET));
      return;
    }
    if (typeof sdk?.threads?.list !== "function") return;

    const controller = new AbortController();
    let loading = false;
    let pending = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (delayMs: number) => {
      if (timer !== undefined || controller.signal.aborted) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (loading) {
          pending = true;
        } else {
          void refresh();
        }
      }, delayMs);
    };

    let knownSideChatIds = new Set<string>();
    const changedDuringLoad = new Set<string>();
    const refresh = async () => {
      if (loading || controller.signal.aborted) return;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return;
      }
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      loading = true;
      try {
        const nextIds = new Set<string>();
        const nextKnown = new Set<string>();
        for (let offset = 0; ; offset += 100) {
          const page = await sdk.threads.list({
            archived: false,
            includeHidden: true,
            originKind: "fork",
            originPluginId: "side-chat",
            limit: 100,
            offset,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          for (const chat of page) {
            if (
              chat.visibility === "hidden" &&
              chat.sourceThreadId !== null &&
              chat.archivedAt === null &&
              chat.deletedAt === null
            ) {
              nextKnown.add(chat.id);
              if ((chat.lastReadAt ?? 0) < chat.latestAttentionAt) {
                nextIds.add(chat.sourceThreadId);
              }
            }
          }
          if (page.length < 100) break;
        }
        knownSideChatIds = nextKnown;
        for (const id of nextKnown) {
          if (changedDuringLoad.has(id)) {
            pending = true;
            break;
          }
        }
        setSourceIds((prev) => (sameStringSet(prev, nextIds) ? prev : nextIds));
      } catch {
        // Ignore transient network/abort errors; next thread event will retry.
      } finally {
        changedDuringLoad.clear();
        loading = false;
        if (pending && !controller.signal.aborted) {
          pending = false;
          schedule(250);
        }
      }
    };

    const unsubscribeChanged =
      typeof sdk.subscribe === "function"
        ? sdk.subscribe({
            event: "thread:changed",
            callback: ({ id, changes }) => {
              if (
                !id ||
                changes.includes("thread-created") ||
                changes.includes("archived-changed") ||
                changes.includes("thread-deleted") ||
                knownSideChatIds.has(id)
              ) {
                schedule(250);
              } else if (loading) {
                changedDuringLoad.add(id);
              }
            },
          })
        : () => {};

    const unsubscribeConnection =
      typeof sdk.subscribe === "function"
        ? sdk.subscribe({
            event: "realtime:connection",
            callback: ({ state }) => {
              if (state === "connected") schedule(250);
            },
          })
        : () => {};

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        schedule(100);
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    void refresh();

    return () => {
      controller.abort();
      if (timer !== undefined) clearTimeout(timer);
      unsubscribeChanged();
      unsubscribeConnection();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }, [enabled, sdk]);

  return sourceIds;
}

function useThreadStatusSnapshot({
  threads,
}: ExperimentalThreadRowMetadataDataInput): null {
  const sdk = useSdk();
  const { values } = useSettings();
  const rowStatuses = useSidebarThreadRowStatuses();
  const settings = parseSettings(values);
  const unreadSideChatSourceIds = useUnreadSideChatSourceIds(
    sdk,
    settings.showUnreadWorking,
  );

  useLayoutEffect(() => {
    setCollectedState({
      threads,
      rowStatuses,
      unreadSideChatSourceIds,
      settings,
    });
  }, [
    rowStatuses,
    settings.showChildWorking,
    settings.showUnreadWorking,
    threads,
    unreadSideChatSourceIds,
  ]);

  useLayoutEffect(() => {
    return () => {
      resetCollectedState();
    };
  }, []);

  return null;
}

function ThreadRowDraftProbe({
  thread,
}: ExperimentalThreadRowMetadataProps<null>) {
  const { hasUnsubmittedDraft } = useSidebarThreadDraft(thread.id);

  useLayoutEffect(() => {
    if (!hasUnsubmittedDraft) return;
    adjustDraftCount(thread.id, 1);
    return () => {
      adjustDraftCount(thread.id, -1);
    };
  }, [hasUnsubmittedDraft, thread.id]);

  return null;
}

function mountOverlay() {
  if (typeof document === "undefined") return;

  const style = document.createElement("style");
  style.setAttribute(STYLE_ATTR, "");
  style.textContent = OVERLAY_CSS;
  document.head.appendChild(style);

  let scheduled = false;
  let rafId: number | null = null;
  let disposed = false;

  const runSync = () => {
    scheduled = false;
    rafId = null;
    if (disposed) return;
    syncSidebarThreadIndicators(document, currentSnapshot);
  };

  const scheduleSync = () => {
    if (scheduled || disposed) return;
    scheduled = true;
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(runSync);
    } else {
      queueMicrotask(runSync);
    }
  };

  const observer = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i += 1) {
      const record = records[i];
      if (record && !isOwnMutation(record)) {
        scheduleSync();
        return;
      }
    }
  });

  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "aria-expanded",
        "aria-label",
        "data-sidebar-thread-id",
        "data-sidebar-thread-trailing-indicator",
      ],
    });
  }

  storeListeners.add(scheduleSync);
  runSync();

  return () => {
    disposed = true;
    storeListeners.delete(scheduleSync);
    observer.disconnect();
    if (rafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
    }
    clearAllOverlays(document);
    style.remove();
  };
}

export default definePluginApp((app) => {
  app.contentScripts.register({
    id: "thread-status-overlay",
    mount: mountOverlay,
  });

  const extendedSlots = app.slots as unknown as {
    experimental_threadRowMetadata: (registration: {
      id: string;
      placement?: "metadata" | "before-title" | "before-project";
      order?: number;
      useData?: (input: ExperimentalThreadRowMetadataDataInput) => null;
      component: ComponentType<ExperimentalThreadRowMetadataProps<null>>;
    }) => void;
  };

  extendedSlots.experimental_threadRowMetadata({
    id: "thread-status-observer",
    placement: "before-project",
    order: 100,
    useData: useThreadStatusSnapshot,
    component: ThreadRowDraftProbe,
  });
});
