import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHILD_WORKING_LABEL,
  collectDescendants,
  DEFAULT_SETTINGS,
  hasAnyUnreadSideChat,
  indexSidebarThreads,
  parseSettings,
  resolveThreadStatusOverride,
  UNREAD_WORKING_LABEL,
  type SidebarThreadSummary,
} from "./status-logic.js";
import {
  ACTIVE_ATTR,
  clearAllOverlays,
  GLYPH_ATTR,
  syncSidebarThreadIndicators,
  type ThreadStatusSnapshot,
} from "./dom-sync.js";

function makeThread(
  overrides: Partial<SidebarThreadSummary> = {},
): SidebarThreadSummary {
  return {
    id: "thr_root",
    parentThreadId: null,
    status: "idle",
    runtimeStatus: "idle",
    activity: {
      workflows: 0,
      backgroundAgents: 0,
      backgroundCommands: 0,
      planMode: 0,
    },
    queuedWork: "none",
    hasPendingInteraction: false,
    isUnread: false,
    isArchived: false,
    ...overrides,
  };
}

describe("parseSettings", () => {
  it("falls back to defaults when unset or malformed", () => {
    assert.deepEqual(parseSettings(undefined), DEFAULT_SETTINGS);
    assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
    assert.deepEqual(
      parseSettings({ showUnreadWorking: "no", showChildWorking: 0 }),
      DEFAULT_SETTINGS,
    );
  });

  it("respects explicit boolean settings", () => {
    assert.deepEqual(
      parseSettings({ showUnreadWorking: false, showChildWorking: true }),
      { showUnreadWorking: false, showChildWorking: true },
    );
  });
});

describe("resolveThreadStatusOverride", () => {
  it("shows unread-working envelope for unread root threads with active runtime", () => {
    const result = resolveThreadStatusOverride({
      thread: makeThread({
        status: "active",
        runtimeStatus: "active",
        isUnread: true,
      }),
      hiddenDescendants: [],
      hasDraft: false,
      rowStatus: null,
      hasUnreadSideChat: false,
      nativeAriaLabel: "Thread working",
      settings: DEFAULT_SETTINGS,
    });
    assert.deepEqual(result, {
      kind: "unread-working",
      label: UNREAD_WORKING_LABEL,
    });
  });

  it("shows unread-working envelope for unread root threads with workflow or background agent", () => {
    for (const activity of [
      { workflows: 1, backgroundAgents: 0, backgroundCommands: 0, planMode: 0 },
      { workflows: 0, backgroundAgents: 1, backgroundCommands: 0, planMode: 0 },
      { workflows: 0, backgroundAgents: 0, backgroundCommands: 1, planMode: 0 },
      { workflows: 0, backgroundAgents: 0, backgroundCommands: 0, planMode: 1 },
    ]) {
      const result = resolveThreadStatusOverride({
        thread: makeThread({ isUnread: true, activity }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: null,
        settings: DEFAULT_SETTINGS,
      });
      assert.deepEqual(result, {
        kind: "unread-working",
        label: UNREAD_WORKING_LABEL,
      });
    }
  });

  it("returns null for read working threads without hidden child-only work", () => {
    const result = resolveThreadStatusOverride({
      thread: makeThread({
        status: "active",
        runtimeStatus: "active",
        isUnread: false,
      }),
      hiddenDescendants: [],
      hasDraft: false,
      rowStatus: null,
      hasUnreadSideChat: false,
      nativeAriaLabel: "Thread working",
      settings: DEFAULT_SETTINGS,
    });
    assert.equal(result, null);
  });

  it("returns null for idle unread threads that are not working", () => {
    const result = resolveThreadStatusOverride({
      thread: makeThread({ isUnread: true }),
      hiddenDescendants: [],
      hasDraft: false,
      rowStatus: null,
      hasUnreadSideChat: false,
      nativeAriaLabel: "Unread thread succeeded",
      settings: DEFAULT_SETTINGS,
    });
    assert.equal(result, null);
  });

  it("never overrides higher-priority native states or plugin rowStatus", () => {
    // Unread error
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({
          status: "error",
          runtimeStatus: "active",
          isUnread: true,
        }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: null,
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );

    // Waiting for input
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({
          runtimeStatus: "active",
          hasPendingInteraction: true,
          isUnread: true,
        }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: null,
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );

    // Working draft
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({
          runtimeStatus: "active",
          isUnread: true,
        }),
        hiddenDescendants: [],
        hasDraft: true,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: null,
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );

    // Working draft detected from native aria-label (e.g. hidden child draft)
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: false }),
        hiddenDescendants: [
          makeThread({
            id: "thr_child",
            parentThreadId: "thr_root",
            runtimeStatus: "active",
          }),
        ],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: "Thread working with unsubmitted draft",
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );

    // Queued failed
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({
          queuedWork: "failed",
          activity: {
            workflows: 0,
            backgroundAgents: 1,
            backgroundCommands: 0,
            planMode: 0,
          },
          isUnread: true,
        }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: null,
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );

    // Visible plugin rowStatus on non-runtime indicator
    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({
          activity: {
            workflows: 1,
            backgroundAgents: 0,
            backgroundCommands: 0,
            planMode: 0,
          },
          isUnread: true,
        }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: { icon: "Check", label: "Custom", tone: "running" },
        hasUnreadSideChat: false,
        nativeAriaLabel: "Custom",
        settings: DEFAULT_SETTINGS,
      }),
      null,
    );
  });

  it("shows child-working for collapsed parents with only hidden descendant work and prioritizes unread parent", () => {
    const child = makeThread({
      id: "thr_child",
      parentThreadId: "thr_root",
      runtimeStatus: "active",
    });

    assert.deepEqual(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: false }),
        hiddenDescendants: [child],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: "Thread working",
        settings: DEFAULT_SETTINGS,
      }),
      { kind: "child-working", label: CHILD_WORKING_LABEL },
    );

    assert.deepEqual(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: true }),
        hiddenDescendants: [child],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: "Thread working",
        settings: DEFAULT_SETTINGS,
      }),
      { kind: "unread-working", label: UNREAD_WORKING_LABEL },
    );
  });

  it("supports unread side chat while working and honors settings switches", () => {
    const child = makeThread({
      id: "thr_child",
      parentThreadId: "thr_root",
      runtimeStatus: "active",
    });
    const unreadSources = new Set(["thr_child"]);
    assert.equal(hasAnyUnreadSideChat("thr_root", [child], unreadSources), true);

    assert.deepEqual(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: false }),
        hiddenDescendants: [child],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: true,
        nativeAriaLabel: "Thread working",
        settings: DEFAULT_SETTINGS,
      }),
      { kind: "unread-working", label: UNREAD_WORKING_LABEL },
    );

    assert.deepEqual(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: true }),
        hiddenDescendants: [child],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: "Thread working",
        settings: { showUnreadWorking: false, showChildWorking: true },
      }),
      { kind: "child-working", label: CHILD_WORKING_LABEL },
    );

    assert.equal(
      resolveThreadStatusOverride({
        thread: makeThread({ isUnread: true, runtimeStatus: "active" }),
        hiddenDescendants: [],
        hasDraft: false,
        rowStatus: null,
        hasUnreadSideChat: false,
        nativeAriaLabel: "Thread working",
        settings: { showUnreadWorking: false, showChildWorking: false },
      }),
      null,
    );
  });

  it("collects multi-level descendants safely even with cycles", () => {
    const a = makeThread({ id: "a", parentThreadId: "root" });
    const b = makeThread({ id: "b", parentThreadId: "a" });
    const cycle = makeThread({ id: "root", parentThreadId: "b" });
    const index = indexSidebarThreads([cycle, a, b]);
    const descendants = collectDescendants("root", index.childrenByParentId);
    assert.deepEqual(
      descendants.map((t) => t.id),
      ["a", "b"],
    );
  });
});

// Minimal DOM stub to test syncSidebarThreadIndicators idempotency and cleanup without jsdom.
class FakeElement {
  readonly tagName: string;
  readonly attrs = new Map<string, string>();
  readonly children: FakeElement[] = [];
  parentNode: FakeElement | null = null;
  className = "";

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  setAttribute(name: string, value: string): void {
    if (name === "class") this.className = value;
    this.attrs.set(name, value);
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
  }

  appendChild(child: FakeElement): FakeElement {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  matchesSelector(selector: string): boolean {
    if (selector === "[data-sidebar-rename-row]") {
      return this.hasAttribute("data-sidebar-rename-row");
    }
    if (selector === "[data-sidebar-thread-id]") {
      return this.hasAttribute("data-sidebar-thread-id");
    }
    if (selector === "[data-sidebar-thread-trailing-indicator]") {
      return this.hasAttribute("data-sidebar-thread-trailing-indicator");
    }
    if (selector === 'button[aria-expanded="false"]') {
      return (
        this.tagName === "button" && this.getAttribute("aria-expanded") === "false"
      );
    }
    if (selector === "[aria-label]") {
      return this.hasAttribute("aria-label");
    }
    if (
      selector === `[data-sidebar-thread-trailing-indicator][${ACTIVE_ATTR}]`
    ) {
      return (
        this.hasAttribute("data-sidebar-thread-trailing-indicator") &&
        this.hasAttribute(ACTIVE_ATTR)
      );
    }
    if (selector === `[${GLYPH_ATTR}]`) {
      return this.hasAttribute(GLYPH_ATTR);
    }
    return false;
  }

  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = [];
    const visit = (node: FakeElement) => {
      for (const child of node.children) {
        if (child.matchesSelector(selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function createFakeDocument(): { doc: Document; root: FakeElement } {
  const root = new FakeElement("body");
  const doc = {
    createElement: (tag: string) => new FakeElement(tag),
    createElementNS: (_ns: string, tag: string) => new FakeElement(tag),
    querySelectorAll: (selector: string) => root.querySelectorAll(selector),
    querySelector: (selector: string) => root.querySelector(selector),
  } as unknown as Document;
  return { doc, root };
}

describe("syncSidebarThreadIndicators", () => {
  it("overlays unread-working glyph without mutating native child, stays idempotent, and cleans up", () => {
    const { doc, root } = createFakeDocument();
    const row = new FakeElement("div");
    row.setAttribute("data-sidebar-rename-row", "");
    const link = new FakeElement("a");
    link.setAttribute("data-sidebar-thread-id", "thr_1");
    const indicator = new FakeElement("span");
    indicator.setAttribute("data-sidebar-thread-trailing-indicator", "");
    const nativeGlyph = new FakeElement("span");
    nativeGlyph.setAttribute("aria-label", "Thread working");
    indicator.appendChild(nativeGlyph);
    row.appendChild(link);
    row.appendChild(indicator);
    root.appendChild(row);

    const thread = makeThread({
      id: "thr_1",
      runtimeStatus: "active",
      isUnread: true,
    });
    const snapshot: ThreadStatusSnapshot = {
      index: indexSidebarThreads([thread]),
      rowStatuses: new Map(),
      draftThreadIds: new Set(),
      unreadSideChatSourceIds: new Set(),
      settings: DEFAULT_SETTINGS,
    };

    syncSidebarThreadIndicators(doc, snapshot);
    assert.equal(indicator.getAttribute(ACTIVE_ATTR), "unread-working");
    assert.equal(indicator.children.length, 2);
    assert.equal(indicator.children[0], nativeGlyph);
    const firstOverlay = indicator.children[1]!;
    assert.equal(firstOverlay.getAttribute(GLYPH_ATTR), "unread-working");
    assert.equal(firstOverlay.getAttribute("aria-label"), UNREAD_WORKING_LABEL);

    // Idempotent second sync keeps the exact same DOM node
    syncSidebarThreadIndicators(doc, snapshot);
    assert.equal(indicator.children[1], firstOverlay);

    // Clearing when marked read removes overlay and leaves native glyph untouched
    const readSnapshot: ThreadStatusSnapshot = {
      ...snapshot,
      index: indexSidebarThreads([{ ...thread, isUnread: false }]),
    };
    syncSidebarThreadIndicators(doc, readSnapshot);
    assert.equal(indicator.hasAttribute(ACTIVE_ATTR), false);
    assert.deepEqual(indicator.children, [nativeGlyph]);

    // Re-apply and test clearAllOverlays on dispose
    syncSidebarThreadIndicators(doc, snapshot);
    assert.equal(indicator.children.length, 2);
    clearAllOverlays(doc);
    assert.equal(indicator.hasAttribute(ACTIVE_ATTR), false);
    assert.deepEqual(indicator.children, [nativeGlyph]);
  });

  it("renders child-working only when the parent row is collapsed", () => {
    const { doc, root } = createFakeDocument();
    const row = new FakeElement("div");
    row.setAttribute("data-sidebar-rename-row", "");
    const link = new FakeElement("a");
    link.setAttribute("data-sidebar-thread-id", "thr_parent");
    const toggle = new FakeElement("button");
    toggle.setAttribute("aria-expanded", "false");
    const indicator = new FakeElement("span");
    indicator.setAttribute("data-sidebar-thread-trailing-indicator", "");
    const nativeGlyph = new FakeElement("span");
    nativeGlyph.setAttribute("aria-label", "Thread working");
    indicator.appendChild(nativeGlyph);
    row.appendChild(link);
    row.appendChild(toggle);
    row.appendChild(indicator);
    root.appendChild(row);

    const parent = makeThread({ id: "thr_parent", isUnread: false });
    const child = makeThread({
      id: "thr_child",
      parentThreadId: "thr_parent",
      runtimeStatus: "active",
    });
    const snapshot: ThreadStatusSnapshot = {
      index: indexSidebarThreads([parent, child]),
      rowStatuses: new Map(),
      draftThreadIds: new Set(),
      unreadSideChatSourceIds: new Set(),
      settings: DEFAULT_SETTINGS,
    };

    syncSidebarThreadIndicators(doc, snapshot);
    assert.equal(indicator.getAttribute(ACTIVE_ATTR), "child-working");
    assert.equal(
      indicator.children[1]?.getAttribute("aria-label"),
      CHILD_WORKING_LABEL,
    );

    // Expanding the parent removes the child-working overlay
    toggle.setAttribute("aria-expanded", "true");
    syncSidebarThreadIndicators(doc, snapshot);
    assert.equal(indicator.hasAttribute(ACTIVE_ATTR), false);
    assert.deepEqual(indicator.children, [nativeGlyph]);
  });
});
