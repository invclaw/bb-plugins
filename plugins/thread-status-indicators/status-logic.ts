import type {
  PluginSidebarThread,
  PluginSidebarThreadIndicator,
  PluginSidebarThreadRowStatus,
} from "@get-bb/plugin-sdk/app";

export type ThreadStatusOverrideKind = "unread-working" | "child-working";

export interface ThreadStatusOverride {
  readonly kind: ThreadStatusOverrideKind;
  readonly label: string;
}

export interface ThreadStatusSettings {
  readonly showUnreadWorking: boolean;
  readonly showChildWorking: boolean;
}

export const DEFAULT_SETTINGS: ThreadStatusSettings = {
  showUnreadWorking: true,
  showChildWorking: true,
};

export const UNREAD_WORKING_LABEL = "Thread working with unread replies";
export const CHILD_WORKING_LABEL = "Child threads working";

export const NATIVE_PROTECTED_LABELS: ReadonlySet<string> = new Set([
  "Unread thread failed",
  "Thread needs user input",
  "Thread working with unsubmitted draft",
  "Queued message failed to send",
]);

export type SidebarThreadSummary = Pick<
  PluginSidebarThread,
  | "id"
  | "parentThreadId"
  | "status"
  | "runtimeStatus"
  | "activity"
  | "queuedWork"
  | "hasPendingInteraction"
  | "isUnread"
  | "isArchived"
>;

const RUNNING_RUNTIME_STATUSES: Readonly<
  Record<PluginSidebarThread["runtimeStatus"], boolean>
> = {
  active: true,
  provisioning: true,
  starting: true,
  stopping: true,
  error: false,
  idle: false,
  pending: false,
  "waiting-for-host": false,
};

const DONE_THREAD_STATUSES: Readonly<
  Record<PluginSidebarThread["status"], boolean>
> = {
  error: true,
  idle: true,
  active: false,
  starting: false,
  stopping: false,
  pending: false,
};

const INDICATORS_OVER_ROW_STATUS: ReadonlySet<PluginSidebarThreadIndicator> =
  new Set(["runtime", "unread-error", "waiting-for-input"]);

const BLOCKED_OVERRIDE_INDICATORS: ReadonlySet<PluginSidebarThreadIndicator> =
  new Set([
    "unread-error",
    "waiting-for-input",
    "working-draft",
    "queued-failed",
  ]);

interface IndicatorFlags {
  pending: boolean;
  unreadError: boolean;
  unreadSuccess: boolean;
  runtime: boolean;
  workflow: boolean;
  backgroundAgent: boolean;
  backgroundCommand: boolean;
  planMode: boolean;
}

export function parseSettings(
  raw: Record<string, unknown> | null | undefined,
): ThreadStatusSettings {
  return {
    showUnreadWorking:
      typeof raw?.showUnreadWorking === "boolean"
        ? raw.showUnreadWorking
        : DEFAULT_SETTINGS.showUnreadWorking,
    showChildWorking:
      typeof raw?.showChildWorking === "boolean"
        ? raw.showChildWorking
        : DEFAULT_SETTINGS.showChildWorking,
  };
}

export interface SidebarThreadIndex {
  readonly byId: ReadonlyMap<string, SidebarThreadSummary>;
  readonly childrenByParentId: ReadonlyMap<
    string,
    readonly SidebarThreadSummary[]
  >;
}

export function indexSidebarThreads(
  threads: readonly SidebarThreadSummary[],
): SidebarThreadIndex {
  const byId = new Map<string, SidebarThreadSummary>();
  const childrenByParentId = new Map<string, SidebarThreadSummary[]>();
  for (const thread of threads) {
    byId.set(thread.id, thread);
    if (thread.parentThreadId !== null) {
      let children = childrenByParentId.get(thread.parentThreadId);
      if (children === undefined) {
        children = [];
        childrenByParentId.set(thread.parentThreadId, children);
      }
      children.push(thread);
    }
  }
  return { byId, childrenByParentId };
}

export function collectDescendants(
  threadId: string,
  childrenByParentId: ReadonlyMap<string, readonly SidebarThreadSummary[]>,
): SidebarThreadSummary[] {
  const result: SidebarThreadSummary[] = [];
  const visited = new Set<string>([threadId]);
  const stack: string[] = [threadId];
  while (stack.length > 0) {
    const currentId = stack.pop();
    if (currentId === undefined) continue;
    const children = childrenByParentId.get(currentId);
    if (children === undefined) continue;
    for (const child of children) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      result.push(child);
      stack.push(child.id);
    }
  }
  return result;
}

function addThreadFlags(
  flags: IndicatorFlags,
  thread: SidebarThreadSummary,
): void {
  const unreadDone =
    thread.parentThreadId === null &&
    thread.isUnread &&
    DONE_THREAD_STATUSES[thread.status];
  flags.pending = flags.pending || thread.hasPendingInteraction;
  flags.unreadError = flags.unreadError || (unreadDone && thread.status === "error");
  flags.unreadSuccess =
    flags.unreadSuccess || (unreadDone && thread.status !== "error");
  flags.runtime = flags.runtime || RUNNING_RUNTIME_STATUSES[thread.runtimeStatus];
  flags.workflow = flags.workflow || thread.activity.workflows > 0;
  flags.backgroundAgent =
    flags.backgroundAgent || thread.activity.backgroundAgents > 0;
  flags.backgroundCommand =
    flags.backgroundCommand || thread.activity.backgroundCommands > 0;
  flags.planMode = flags.planMode || thread.activity.planMode > 0;
}

function resolveIndicator(
  flags: IndicatorFlags,
  queuedWork: SidebarThreadSummary["queuedWork"],
  hasUnsubmittedDraft: boolean,
  isWorking: boolean,
): PluginSidebarThreadIndicator {
  if (flags.unreadError) return "unread-error";
  if (flags.pending) return "waiting-for-input";
  if (hasUnsubmittedDraft && isWorking) return "working-draft";
  if (flags.planMode) return "plan-mode";
  if (flags.runtime) return "runtime";
  if (flags.workflow) return "workflow";
  if (queuedWork === "failed") return "queued-failed";
  if (flags.unreadSuccess) return "unread-success";
  if (flags.backgroundAgent) return "background-agent";
  if (flags.backgroundCommand) return "background-command";
  if (queuedWork === "waiting") return "queued-waiting";
  if (hasUnsubmittedDraft) return "draft";
  return "none";
}

function resolveStatus(input: {
  thread: SidebarThreadSummary;
  hiddenThreads: readonly SidebarThreadSummary[];
  hasUnsubmittedDraft: boolean;
  rowStatus: PluginSidebarThreadRowStatus | null;
}): {
  indicator: PluginSidebarThreadIndicator;
  rowStatus: PluginSidebarThreadRowStatus | null;
  isWorking: boolean;
} {
  const flags: IndicatorFlags = {
    pending: false,
    unreadError: false,
    unreadSuccess: false,
    runtime: false,
    workflow: false,
    backgroundAgent: false,
    backgroundCommand: false,
    planMode: false,
  };
  addThreadFlags(flags, input.thread);
  for (const hiddenThread of input.hiddenThreads) {
    addThreadFlags(flags, hiddenThread);
  }
  const isThreadWorking =
    flags.runtime ||
    flags.workflow ||
    flags.backgroundAgent ||
    flags.backgroundCommand ||
    flags.planMode;
  const indicator = resolveIndicator(
    flags,
    input.thread.queuedWork,
    input.hasUnsubmittedDraft,
    isThreadWorking,
  );
  const shownRowStatus = INDICATORS_OVER_ROW_STATUS.has(indicator)
    ? null
    : input.rowStatus;
  return {
    indicator,
    rowStatus: shownRowStatus,
    isWorking: isThreadWorking || input.rowStatus?.tone === "running",
  };
}

export interface ResolveOverrideInput {
  readonly thread: SidebarThreadSummary;
  readonly hiddenDescendants: readonly SidebarThreadSummary[];
  readonly hasDraft: boolean;
  readonly rowStatus: PluginSidebarThreadRowStatus | null;
  readonly hasUnreadSideChat: boolean;
  readonly nativeAriaLabel: string | null;
  readonly settings: ThreadStatusSettings;
}

export function resolveThreadStatusOverride(
  input: ResolveOverrideInput,
): ThreadStatusOverride | null {
  if (input.thread.isArchived) return null;
  if (
    input.nativeAriaLabel !== null &&
    NATIVE_PROTECTED_LABELS.has(input.nativeAriaLabel)
  ) {
    return null;
  }

  const combined = resolveStatus({
    thread: input.thread,
    hiddenThreads: input.hiddenDescendants,
    hasUnsubmittedDraft: input.hasDraft,
    rowStatus: input.rowStatus,
  });

  const working =
    combined.isWorking &&
    combined.rowStatus === null &&
    !BLOCKED_OVERRIDE_INDICATORS.has(combined.indicator);

  if (!working) return null;

  const unread =
    input.hasUnreadSideChat ||
    (input.thread.parentThreadId === null && input.thread.isUnread);

  if (unread && input.settings.showUnreadWorking) {
    return {
      kind: "unread-working",
      label: UNREAD_WORKING_LABEL,
    };
  }

  if (input.hiddenDescendants.length > 0 && input.settings.showChildWorking) {
    const selfOnly = resolveStatus({
      thread: input.thread,
      hiddenThreads: [],
      hasUnsubmittedDraft: false,
      rowStatus: input.rowStatus,
    });
    if (!selfOnly.isWorking) {
      return {
        kind: "child-working",
        label: CHILD_WORKING_LABEL,
      };
    }
  }

  return null;
}

export function hasAnyUnreadSideChat(
  threadId: string,
  hiddenDescendants: readonly SidebarThreadSummary[],
  unreadSideChatSourceIds: ReadonlySet<string>,
): boolean {
  if (unreadSideChatSourceIds.size === 0) return false;
  if (unreadSideChatSourceIds.has(threadId)) return true;
  for (const child of hiddenDescendants) {
    if (unreadSideChatSourceIds.has(child.id)) return true;
  }
  return false;
}
