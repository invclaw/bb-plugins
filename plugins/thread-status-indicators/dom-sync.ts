import type { PluginSidebarThreadRowStatus } from "@get-bb/plugin-sdk/app";
import {
  collectDescendants,
  DEFAULT_SETTINGS,
  hasAnyUnreadSideChat,
  resolveThreadStatusOverride,
  type SidebarThreadIndex,
  type ThreadStatusOverride,
  type ThreadStatusSettings,
} from "./status-logic.js";

const SVG_NS = "http://www.w3.org/2000/svg";
export const ACTIVE_ATTR = "data-bb-tsi-active";
export const GLYPH_ATTR = "data-bb-tsi-glyph";
export const STYLE_ATTR = "data-bb-tsi-styles";

export interface ThreadStatusSnapshot {
  readonly index: SidebarThreadIndex;
  readonly rowStatuses: ReadonlyMap<string, PluginSidebarThreadRowStatus>;
  readonly draftThreadIds: ReadonlySet<string>;
  readonly unreadSideChatSourceIds: ReadonlySet<string>;
  readonly settings: ThreadStatusSettings;
}

export const EMPTY_SNAPSHOT: ThreadStatusSnapshot = {
  index: { byId: new Map(), childrenByParentId: new Map() },
  rowStatuses: new Map(),
  draftThreadIds: new Set(),
  unreadSideChatSourceIds: new Set(),
  settings: DEFAULT_SETTINGS,
};

export const OVERLAY_CSS = `
[data-sidebar-thread-trailing-indicator][${ACTIVE_ATTR}] > :not([${GLYPH_ATTR}]) {
  display: none !important;
}
[${GLYPH_ATTR}] {
  position: relative;
  display: inline-flex;
  width: 1rem;
  height: 1rem;
  align-items: center;
  justify-content: center;
  color: var(--muted-foreground);
  pointer-events: none;
}
[${GLYPH_ATTR}="unread-working"] .bb-tsi-ring {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
[${GLYPH_ATTR}="unread-working"] .bb-tsi-envelope {
  position: relative;
  width: 100%;
  height: 100%;
}
[${GLYPH_ATTR}="child-working"] .bb-tsi-child {
  display: inline-flex;
  width: 1rem;
  height: 1rem;
  align-items: center;
  justify-content: center;
  opacity: 0.5;
}
[${GLYPH_ATTR}] svg {
  width: 100%;
  height: 100%;
}
`.trim();

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  doc: Document,
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const element = doc.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    element.setAttribute(key, value);
  }
  return element;
}

export function createGlyphElement(
  doc: Document,
  override: ThreadStatusOverride,
): HTMLSpanElement {
  const root = doc.createElement("span");
  root.setAttribute(GLYPH_ATTR, override.kind);
  root.setAttribute("role", "img");
  root.setAttribute("aria-label", override.label);

  if (override.kind === "unread-working") {
    const ringMotion = doc.createElement("span");
    ringMotion.className = "bb-tsi-ring bb-motion-spin";
    ringMotion.setAttribute("data-motion", "spin");
    ringMotion.setAttribute("aria-hidden", "true");

    const ringSvg = createSvgElement(doc, "svg", {
      viewBox: "0 0 20 20",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    });
    ringSvg.appendChild(
      createSvgElement(doc, "circle", {
        cx: "10",
        cy: "10",
        r: "8",
        "stroke-dasharray": "32 18",
        opacity: "0.65",
      }),
    );
    ringMotion.appendChild(ringSvg);

    const envelopeSvg = createSvgElement(doc, "svg", {
      viewBox: "0 0 20 20",
      class: "bb-tsi-envelope",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    });
    envelopeSvg.appendChild(
      createSvgElement(doc, "rect", {
        x: "5",
        y: "6.5",
        width: "10",
        height: "7",
        rx: "1",
      }),
    );
    envelopeSvg.appendChild(
      createSvgElement(doc, "path", {
        d: "m5.5 7 4.5 3.5 4.5-3.5",
      }),
    );

    root.appendChild(ringMotion);
    root.appendChild(envelopeSvg);
    return root;
  }

  const childMotion = doc.createElement("span");
  childMotion.className = "bb-tsi-child bb-motion-shine";
  childMotion.setAttribute("data-motion", "shine");
  childMotion.setAttribute("aria-hidden", "true");

  const childSvg = createSvgElement(doc, "svg", {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  });
  for (const d of [
    "M18.5 7C18.5 9.20914 16.7091 11 14.5 11C12.2909 11 10.5 9.20914 10.5 7C10.5 4.79086 12.2909 3 14.5 3C16.7091 3 18.5 4.79086 18.5 7Z",
    "M8 11C6.34315 11 5 9.65685 5 8C5 6.34315 6.34315 5 8 5",
    "M14.5 14C9.8125 14 7 16.5 7 19C7 20.1046 7.83947 21 8.875 21H20.125C21.1605 21 22 20.1046 22 19C22 16.5 19.1875 14 14.5 14Z",
    "M4 19.9992H3.5C2.67157 19.9992 2 19.2317 2 18.2849C2 16.673 3.27307 15.0612 5.5 14.3613",
  ]) {
    childSvg.appendChild(createSvgElement(doc, "path", { d }));
  }
  childMotion.appendChild(childSvg);
  root.appendChild(childMotion);
  return root;
}

function readNativeAriaLabel(indicatorEl: Element): string | null {
  for (let i = 0; i < indicatorEl.children.length; i += 1) {
    const child = indicatorEl.children[i];
    if (!child || child.hasAttribute(GLYPH_ATTR)) continue;
    const direct = child.getAttribute("aria-label");
    if (direct) return direct;
    const nested = child.querySelector("[aria-label]");
    const nestedLabel = nested?.getAttribute("aria-label");
    if (nestedLabel) return nestedLabel;
  }
  return null;
}

function findOverlayChild(indicatorEl: Element): Element | null {
  for (let i = 0; i < indicatorEl.children.length; i += 1) {
    const child = indicatorEl.children[i];
    if (child && child.hasAttribute(GLYPH_ATTR)) return child;
  }
  return null;
}

export function clearIndicatorOverlay(indicatorEl: Element): void {
  const existing = findOverlayChild(indicatorEl);
  if (existing !== null) {
    existing.remove();
  }
  if (indicatorEl.hasAttribute(ACTIVE_ATTR)) {
    indicatorEl.removeAttribute(ACTIVE_ATTR);
  }
}

export function clearAllOverlays(root: ParentNode): void {
  const active = root.querySelectorAll(
    `[data-sidebar-thread-trailing-indicator][${ACTIVE_ATTR}]`,
  );
  for (let i = 0; i < active.length; i += 1) {
    const indicatorEl = active[i];
    if (indicatorEl) clearIndicatorOverlay(indicatorEl);
  }
  const stray = root.querySelectorAll(`[${GLYPH_ATTR}]`);
  for (let i = 0; i < stray.length; i += 1) {
    stray[i]?.remove();
  }
}

export function syncSidebarThreadIndicators(
  doc: Document,
  snapshot: ThreadStatusSnapshot,
): void {
  const rows = doc.querySelectorAll("[data-sidebar-rename-row]");
  const seenIndicators = new Set<Element>();

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row) continue;
    const indicatorEl = row.querySelector(
      "[data-sidebar-thread-trailing-indicator]",
    );
    if (!indicatorEl) continue;
    seenIndicators.add(indicatorEl);

    const idEl = row.querySelector("[data-sidebar-thread-id]");
    const threadId = idEl?.getAttribute("data-sidebar-thread-id");
    if (!threadId) {
      clearIndicatorOverlay(indicatorEl);
      continue;
    }

    const thread = snapshot.index.byId.get(threadId);
    if (!thread) {
      clearIndicatorOverlay(indicatorEl);
      continue;
    }

    const isCollapsed =
      row.querySelector('button[aria-expanded="false"]') !== null;
    const hiddenDescendants = isCollapsed
      ? collectDescendants(threadId, snapshot.index.childrenByParentId)
      : [];
    const hasDraft =
      snapshot.draftThreadIds.has(threadId) ||
      hiddenDescendants.some((child) => snapshot.draftThreadIds.has(child.id));

    const override = resolveThreadStatusOverride({
      thread,
      hiddenDescendants,
      hasDraft,
      rowStatus: snapshot.rowStatuses.get(threadId) ?? null,
      hasUnreadSideChat: hasAnyUnreadSideChat(
        threadId,
        hiddenDescendants,
        snapshot.unreadSideChatSourceIds,
      ),
      nativeAriaLabel: readNativeAriaLabel(indicatorEl),
      settings: snapshot.settings,
    });

    if (override === null) {
      clearIndicatorOverlay(indicatorEl);
      continue;
    }

    const existing = findOverlayChild(indicatorEl);
    if (
      existing !== null &&
      existing.getAttribute(GLYPH_ATTR) === override.kind &&
      existing.getAttribute("aria-label") === override.label &&
      indicatorEl.getAttribute(ACTIVE_ATTR) === override.kind
    ) {
      continue;
    }

    if (existing !== null) {
      existing.remove();
    }
    indicatorEl.setAttribute(ACTIVE_ATTR, override.kind);
    indicatorEl.appendChild(createGlyphElement(doc, override));
  }

  const activeIndicators = doc.querySelectorAll(
    `[data-sidebar-thread-trailing-indicator][${ACTIVE_ATTR}]`,
  );
  for (let i = 0; i < activeIndicators.length; i += 1) {
    const indicatorEl = activeIndicators[i];
    if (indicatorEl && !seenIndicators.has(indicatorEl)) {
      clearIndicatorOverlay(indicatorEl);
    }
  }
}

export function isOwnMutation(record: MutationRecord): boolean {
  if (
    record.type === "attributes" &&
    (record.attributeName === ACTIVE_ATTR ||
      record.attributeName === GLYPH_ATTR)
  ) {
    return true;
  }
  if (record.type === "childList") {
    const nodes = [
      ...Array.from(record.addedNodes),
      ...Array.from(record.removedNodes),
    ];
    if (
      nodes.length > 0 &&
      nodes.every(
        (node) =>
          node.nodeType === 1 && (node as Element).hasAttribute(GLYPH_ATTR),
      )
    ) {
      return true;
    }
  }
  return false;
}
