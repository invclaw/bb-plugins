import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from "react";
import { toast } from "sonner";
import {
  definePluginApp,
  experimental_ProviderIcon as ProviderIcon,
  experimental_ProviderModelPicker as ProviderModelPicker,
  experimental_usePluginId,
  experimental_useProviders,
  useBbNavigate,
  useRealtime,
  useRpc,
  type ExperimentalProviderIconProps,
  type ExperimentalProviderModelPickerValue,
} from "@get-bb/plugin-sdk/app";
import type {
  AgentRouteUpsert,
  AvailableAgentView,
  CandidateView,
  RoutingMode,
  RoutingSnapshot,
  RoutingTier,
  TierUpdate,
  TierView,
  routingRpcContract,
} from "./contract.js";
import { panelStyles } from "./panel-styles.js";

const TIER_ORDER: readonly RoutingTier[] = [
  "simple",
  "medium",
  "complex",
  "advisor",
];

const TIER_LABELS: Record<RoutingTier, string> = {
  simple: "简单",
  medium: "中等",
  complex: "复杂",
  advisor: "顾问",
};

const MODE_LABELS: Record<RoutingMode, string> = {
  "weighted-load-balance": "加权均衡",
  "load-balance": "均分均衡",
  fallback: "顺序回退",
};

const PALETTE = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#6366f1",
] as const;

const CODEX_SHADES = [
  "#10b981",
  "#06b6d4",
  "#14b8a6",
  "#84cc16",
  "#22c55e",
] as const;

type ProfileProviderDescriptor = {
  readonly id: string;
  readonly displayName: string;
  readonly pluginId?: string | null;
  readonly logoUrl?: string | null;
  readonly icon?: { readonly glyph: string } | null;
};

type ProviderIconWithProfilesProps = ExperimentalProviderIconProps & {
  profileProviders?: readonly ProfileProviderDescriptor[];
};

const ProfileAwareProviderIcon =
  ProviderIcon as ComponentType<ProviderIconWithProfilesProps>;

const NESTED_OVERLAY_SELECTOR =
  '[data-radix-popper-content-wrapper], [data-slot="popover-content"], [data-slot="drawer-content"], [data-vaul-drawer], [role="dialog"], [role="listbox"]';

const ALIAS_RE = /^[a-zA-Z0-9._-]{1,64}$/u;

const STYLE_ATTR = "data-model-routing-styles";
const injectedDocs = new WeakMap<Document, string>();

function ensureStyles(doc: Document | null | undefined) {
  if (!doc?.head) return;
  if (injectedDocs.get(doc) === panelStyles) return;
  let style = doc.head.querySelector<HTMLStyleElement>(`style[${STYLE_ATTR}]`);
  if (!style) {
    style = doc.createElement("style");
    style.setAttribute(STYLE_ATTR, "1");
    doc.head.appendChild(style);
  }
  if (style.textContent !== panelStyles) style.textContent = panelStyles;
  injectedDocs.set(doc, panelStyles);
}

function colorForAlias(alias: string, index: number): string {
  const lower = alias.toLowerCase();
  if (lower === "pi" || lower.includes("claude") || lower.includes("fable")) {
    return "#d97706";
  }
  if (lower === "codex" || lower === "astra") {
    return CODEX_SHADES[0]!;
  }
  if (lower.includes("codex")) {
    const suffix = lower.replace(/^codex[-_]?/u, "");
    const code = suffix ? suffix.charCodeAt(0) : index;
    return CODEX_SHADES[(code % (CODEX_SHADES.length - 1)) + 1]!;
  }
  if (lower.includes("agy") || lower.includes("carbon") || lower.includes("neon")) {
    return "#3b82f6";
  }
  if (lower.includes("deepseek")) {
    return "#6366f1";
  }
  if (lower.includes("cursor")) {
    return "#8b5cf6";
  }
  return PALETTE[index % PALETTE.length]!;
}

function shortModelName(model: string | null): string {
  if (!model) return "未配置路由";
  const parts = model.split("/");
  return parts[parts.length - 1] || model;
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}h${remMins}m` : `${hours}h`;
}

function formatPercent(weight: number, total: number): string {
  if (total <= 0 || weight <= 0) return "0%";
  const pct = (weight / total) * 100;
  return pct < 10 && !Number.isInteger(Math.round(pct * 10) / 10)
    ? `${pct.toFixed(1)}%`
    : `${Math.round(pct)}%`;
}

function slugifyToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/gu, "-")
    .replace(/^[-._]+|[-._]+$/gu, "")
    .slice(0, 24);
}

function baseAliasForProvider(providerId: string): string {
  const stripped = providerId.replace(/^acp-/u, "").replace(/-sdk$/u, "");
  if (stripped === "claude-code") return "claude";
  if (/^codex-[a-z0-9]$/u.test(stripped)) {
    return stripped.replace("-", "");
  }
  return slugifyToken(stripped) || "agent";
}

function suggestAliasForSelection(params: {
  providerId: string;
  model: string;
  presentAliases: ReadonlySet<string>;
  allKnownMeta: ReadonlyMap<string, CandidateView | AvailableAgentView>;
}): { alias: string; kind: "reuse" | "update" | "create" } {
  const { providerId, model, presentAliases, allKnownMeta } = params;

  // 1. Prefer an unused existing alias with the exact provider and model.
  for (const [alias, info] of allKnownMeta.entries()) {
    if (presentAliases.has(alias)) continue;
    if (info.provider === providerId && info.model === model) {
      return { alias, kind: "reuse" };
    }
  }

  // 2. Otherwise prefer an unused existing alias on the same provider.
  for (const [alias, info] of allKnownMeta.entries()) {
    if (presentAliases.has(alias)) continue;
    if (info.provider === providerId) {
      return { alias, kind: "update" };
    }
  }

  // 3. Otherwise derive a fresh alias that does not collide with existing agents.
  const base = baseAliasForProvider(providerId);
  if (!allKnownMeta.has(base)) {
    return { alias: base, kind: "create" };
  }

  const modelPart = slugifyToken(shortModelName(model).split(/[-_]/u)[0] ?? "");
  const withModel = modelPart ? `${base}-${modelPart}` : `${base}-alt`;
  if (!allKnownMeta.has(withModel)) {
    return { alias: withModel, kind: "create" };
  }

  for (let i = 2; i <= 99; i += 1) {
    const candidate = `${base}-${i}`;
    if (!allKnownMeta.has(candidate)) {
      return { alias: candidate, kind: "create" };
    }
  }
  return { alias: `${base}-new`, kind: "create" };
}

interface DraftCandidate {
  alias: string;
  weight: number;
}

interface TierDraft {
  mode: RoutingMode;
  candidates: DraftCandidate[];
}

type DraftMap = Record<RoutingTier, TierDraft>;

function buildDraftFromSnapshot(snapshot: RoutingSnapshot): DraftMap {
  const draft = {} as DraftMap;
  for (const tier of TIER_ORDER) {
    const view = snapshot.tiers.find((item) => item.tier === tier);
    draft[tier] = {
      mode:
        view?.mode ??
        (tier === "advisor" ? "load-balance" : "weighted-load-balance"),
      candidates: (view?.candidates ?? []).map((c) => ({
        alias: c.alias,
        weight: c.weight,
      })),
    };
  }
  return draft;
}

function isTierDraftEqual(a: TierDraft, b: TierDraft): boolean {
  if (a.mode !== b.mode) return false;
  if (a.candidates.length !== b.candidates.length) return false;
  for (let i = 0; i < a.candidates.length; i += 1) {
    const ca = a.candidates[i]!;
    const cb = b.candidates[i]!;
    if (ca.alias !== cb.alias || ca.weight !== cb.weight) return false;
  }
  return true;
}

function roundWeight(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? Math.trunc(rounded) : rounded;
}

function isInsideNestedOverlay(path: EventTarget[]): boolean {
  return path.some(
    (node) =>
      node instanceof Element &&
      Boolean(node.closest?.(NESTED_OVERLAY_SELECTOR)),
  );
}

function Glyph({
  name,
  spinning = false,
  className,
}: {
  name:
    | "routing"
    | "refresh"
    | "undo"
    | "settings"
    | "collapse"
    | "pause"
    | "play"
    | "remove"
    | "up"
    | "down"
    | "plus";
  spinning?: boolean;
  className?: string;
}) {
  const cls = `${className ?? "mr-icon"}${spinning ? " mr-spin" : ""}`;
  const paths = {
    routing: (
      <>
        <path d="M4 6h16" />
        <path d="M4 12h16" />
        <path d="M4 18h16" />
        <circle cx="9" cy="6" r="2.2" fill="currentColor" />
        <circle cx="15" cy="12" r="2.2" fill="currentColor" />
        <circle cx="10.5" cy="18" r="2.2" fill="currentColor" />
      </>
    ),
    refresh: (
      <>
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </>
    ),
    undo: (
      <>
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
      </>
    ),
    settings: (
      <>
        <path d="M4 7h16M4 17h16" />
        <circle cx="9" cy="7" r="2" />
        <circle cx="15" cy="17" r="2" />
      </>
    ),
    collapse: <path d="m6 9 6 6 6-6" />,
    pause: (
      <>
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </>
    ),
    play: <path d="m7 5 12 7-12 7V5Z" fill="currentColor" />,
    remove: <path d="M18 6 6 18M6 6l12 12" />,
    up: <path d="m18 15-6-6-6 6" />,
    down: <path d="m6 9 6 6 6-6" />,
    plus: <path d="M12 5v14M5 12h14" />,
  };
  return (
    <svg
      className={cls}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function RoutingPopover({ dismiss }: { dismiss(): void }) {
  const panelRef = useRef<HTMLElement>(null);
  const pluginId = experimental_usePluginId();
  const navigate = useBbNavigate();
  const rpc = useRpc<typeof routingRpcContract>();
  const { providers: bbProviders } = experimental_useProviders();
  const bbProviderById = useMemo(
    () => new Map(bbProviders.map((provider) => [provider.id, provider])),
    [bbProviders],
  );

  useLayoutEffect(() => {
    ensureStyles(
      panelRef.current?.ownerDocument ??
        (typeof document !== "undefined" ? document : null),
    );
  }, []);

  // Dismiss when clicking outside the popover without interfering with BB's
  // portaled ProviderModelPicker popover/drawer or trigger toggle.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const owner = panel.ownerDocument;
    let disposed = false;
    let restoreOutsideFocus: HTMLElement | null = null;
    let pointerDownInNestedOverlay = false;

    const onPointerDown = (event: PointerEvent) => {
      pointerDownInNestedOverlay = isInsideNestedOverlay(event.composedPath());
    };
    const onOutsideClick = (event: MouseEvent) => {
      const wasNested = pointerDownInNestedOverlay;
      pointerDownInNestedOverlay = false;
      if (event.button !== 0 || wasNested) return;
      const path = event.composedPath();
      if (path.includes(panel) || isInsideNestedOverlay(path)) return;
      queueMicrotask(() => {
        if (disposed || !panel.isConnected) return;
        const focused = owner.activeElement;
        if (
          focused instanceof HTMLElement &&
          focused !== owner.body &&
          !panel.contains(focused)
        ) {
          restoreOutsideFocus = focused;
        }
        dismiss();
      });
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (owner.querySelector(NESTED_OVERLAY_SELECTOR)) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement
      ) {
        target.blur();
        return;
      }
      dismiss();
    };
    owner.addEventListener("pointerdown", onPointerDown, true);
    owner.addEventListener("click", onOutsideClick, true);
    owner.addEventListener("keydown", onKeyDown);
    return () => {
      disposed = true;
      owner.removeEventListener("pointerdown", onPointerDown, true);
      owner.removeEventListener("click", onOutsideClick, true);
      owner.removeEventListener("keydown", onKeyDown);
      if (restoreOutsideFocus?.isConnected) {
        restoreOutsideFocus.focus({ preventScroll: true });
      }
    };
  }, [dismiss]);

  const storageKey = `${pluginId}.selected-tier.v1`;
  const [activeTier, setActiveTier] = useState<RoutingTier>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved && (TIER_ORDER as readonly string[]).includes(saved)) {
        return saved as RoutingTier;
      }
    } catch {
      // Ignore storage failures.
    }
    return "medium";
  });

  const selectTier = useCallback(
    (tier: RoutingTier) => {
      setActiveTier(tier);
      setAddOpen(false);
      try {
        window.localStorage.setItem(storageKey, tier);
      } catch {
        // Ignore storage failures.
      }
    },
    [storageKey],
  );

  const [snapshot, setSnapshot] = useState<RoutingSnapshot | null>(null);
  const [draft, setDraft] = useState<DraftMap | null>(null);
  const [pendingUpserts, setPendingUpserts] = useState<AgentRouteUpsert[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [linkMediumComplex, setLinkMediumComplex] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now);

  // Add-from-BB-agent-list drawer state.
  const [addOpen, setAddOpen] = useState(false);
  const [pickerValue, setPickerValue] =
    useState<ExperimentalProviderModelPickerValue>({
      providerId: "",
      model: "",
      reasoningLevel: "medium",
    });
  const [addAlias, setAddAlias] = useState("");
  const [aliasManuallyEdited, setAliasManuallyEdited] = useState(false);
  const [addWeight, setAddWeight] = useState(1);

  const rememberedWeightsRef = useRef<Map<string, number>>(new Map());
  const dirtyRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const savedDraft = useMemo(
    () => (snapshot ? buildDraftFromSnapshot(snapshot) : null),
    [snapshot],
  );

  const dirtyTiers = useMemo(() => {
    if (!draft || !savedDraft) return [] as RoutingTier[];
    const set = new Set<RoutingTier>();
    for (const tier of TIER_ORDER) {
      if (!isTierDraftEqual(draft[tier], savedDraft[tier])) {
        set.add(tier);
      }
    }
    for (const upsert of pendingUpserts) {
      set.add(upsert.tier);
    }
    return TIER_ORDER.filter((tier) => set.has(tier));
  }, [draft, pendingUpserts, savedDraft]);

  const isDirty = dirtyTiers.length > 0;
  dirtyRef.current = isDirty;

  const refresh = useCallback(
    async (options?: { resetDraft?: boolean }) => {
      setLoading(true);
      setLoadError(null);
      try {
        const next = await rpc.call("getSnapshot", null);
        setSnapshot(next);
        const nextDraft = buildDraftFromSnapshot(next);
        if (options?.resetDraft || !dirtyRef.current) {
          setDraft(nextDraft);
          setPendingUpserts([]);
          setSaveError(null);
          setLinkMediumComplex(
            isTierDraftEqual(nextDraft.medium, nextDraft.complex),
          );
        }
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : "读取模型派发配置失败",
        );
      } finally {
        setLoading(false);
      }
    },
    [rpc],
  );

  useEffect(() => {
    void refresh({ resetDraft: true });
  }, [refresh]);

  useRealtime("routing:updated", () => {
    if (!dirtyRef.current) {
      void refresh({ resetDraft: true });
    }
  });

  // Effective agent metadata per tier = snapshot agents + unsaved BB picker upserts.
  const agentInfoByTier = useMemo(() => {
    const map = new Map<
      RoutingTier,
      Map<string, CandidateView | AvailableAgentView>
    >();
    if (!snapshot) return map;
    for (const tierView of snapshot.tiers) {
      const inner = new Map<string, CandidateView | AvailableAgentView>();
      for (const c of tierView.candidates) inner.set(c.alias, c);
      for (const a of tierView.availableAgents) inner.set(a.alias, a);
      map.set(tierView.tier, inner);
    }
    for (const upsert of pendingUpserts) {
      const inner = map.get(upsert.tier);
      if (!inner) continue;
      const prev = inner.get(upsert.alias);
      inner.set(upsert.alias, {
        alias: upsert.alias,
        provider: upsert.provider,
        model: upsert.model,
        reasoning: upsert.reasoning ?? null,
        routeSource: "tier",
        cooldown: prev?.cooldown ?? null,
      });
    }
    return map;
  }, [pendingUpserts, snapshot]);

  const currentDraft = draft?.[activeTier] ?? null;
  const currentMetaMap = agentInfoByTier.get(activeTier);

  const quickExistingAgents = useMemo(() => {
    if (!currentMetaMap || !currentDraft) return [] as AvailableAgentView[];
    const present = new Set(currentDraft.candidates.map((c) => c.alias));
    const list: AvailableAgentView[] = [];
    for (const [alias, info] of currentMetaMap.entries()) {
      if (present.has(alias)) continue;
      if (info.routeSource === "missing") continue;
      list.push({
        alias,
        provider: info.provider,
        model: info.model,
        reasoning: info.reasoning,
        routeSource: info.routeSource,
        cooldown: info.cooldown,
      });
    }
    return list.sort((a, b) => a.alias.localeCompare(b.alias));
  }, [currentDraft, currentMetaMap]);

  const mutateTier = useCallback(
    (tier: RoutingTier, updater: (prev: TierDraft) => TierDraft) => {
      setSaveError(null);
      setDraft((prev) => {
        if (!prev) return prev;
        const updated = updater(prev[tier]);
        const next: DraftMap = { ...prev, [tier]: updated };
        if (linkMediumComplex && (tier === "medium" || tier === "complex")) {
          const sibling: RoutingTier = tier === "medium" ? "complex" : "medium";
          next[sibling] = {
            mode: updated.mode,
            candidates: updated.candidates.map((c) => ({ ...c })),
          };
        }
        return next;
      });
    },
    [linkMediumComplex],
  );

  const handleWeightChange = useCallback(
    (alias: string, rawWeight: number) => {
      const weight = roundWeight(rawWeight);
      if (weight > 0) {
        rememberedWeightsRef.current.set(`${activeTier}:${alias}`, weight);
      }
      mutateTier(activeTier, (prev) => ({
        ...prev,
        candidates: prev.candidates.map((c) =>
          c.alias === alias ? { ...c, weight } : c,
        ),
      }));
    },
    [activeTier, mutateTier],
  );

  const handleTogglePause = useCallback(
    (alias: string, currentWeight: number) => {
      const key = `${activeTier}:${alias}`;
      if (currentWeight > 0) {
        rememberedWeightsRef.current.set(key, currentWeight);
        handleWeightChange(alias, 0);
      } else {
        const restored = rememberedWeightsRef.current.get(key) ?? 1;
        handleWeightChange(alias, restored > 0 ? restored : 1);
      }
    },
    [activeTier, handleWeightChange],
  );

  const handleRemoveCandidate = useCallback(
    (alias: string) => {
      const affectedTiers: RoutingTier[] =
        linkMediumComplex &&
        (activeTier === "medium" || activeTier === "complex")
          ? ["medium", "complex"]
          : [activeTier];
      mutateTier(activeTier, (prev) => ({
        ...prev,
        candidates: prev.candidates.filter((c) => c.alias !== alias),
      }));
      setPendingUpserts((prev) =>
        prev.filter(
          (item) =>
            !(item.alias === alias && affectedTiers.includes(item.tier)),
        ),
      );
    },
    [activeTier, linkMediumComplex, mutateTier],
  );

  const handleMoveCandidate = useCallback(
    (index: number, delta: -1 | 1) => {
      mutateTier(activeTier, (prev) => {
        const target = index + delta;
        if (target < 0 || target >= prev.candidates.length) return prev;
        const copy = [...prev.candidates];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item!);
        return { ...prev, candidates: copy };
      });
    },
    [activeTier, mutateTier],
  );

  const handleModeChange = useCallback(
    (mode: RoutingMode) => {
      mutateTier(activeTier, (prev) => ({
        mode,
        candidates:
          mode === "weighted-load-balance"
            ? prev.candidates.map((c) => ({
                alias: c.alias,
                weight: c.weight > 0 ? c.weight : 1,
              }))
            : prev.candidates.map((c) => ({ alias: c.alias, weight: 1 })),
      }));
    },
    [activeTier, mutateTier],
  );

  const handleQuickAddExisting = useCallback(
    (alias: string) => {
      mutateTier(activeTier, (prev) => {
        if (prev.candidates.some((c) => c.alias === alias)) return prev;
        return {
          ...prev,
          candidates: [...prev.candidates, { alias, weight: 1 }],
        };
      });
    },
    [activeTier, mutateTier],
  );

  const openAddDrawer = useCallback(() => {
    const present = new Set(
      (draft?.[activeTier]?.candidates ?? []).map((c) => c.alias),
    );
    const metaMap = agentInfoByTier.get(activeTier);
    const usedProviders = new Set<string>();
    for (const alias of present) {
      const p = metaMap?.get(alias)?.provider;
      if (p) usedProviders.add(p);
    }

    const availableProviders = bbProviders.filter((p) => p.available);
    const preferredProvider =
      availableProviders.find((p) => !usedProviders.has(p.id)) ??
      availableProviders[0] ??
      bbProviders[0];

    const seedProviderId = preferredProvider?.id ?? "codex";
    const seedValue: ExperimentalProviderModelPickerValue = {
      providerId: seedProviderId,
      model: "",
      reasoningLevel: activeTier === "complex" || activeTier === "advisor" ? "high" : "medium",
    };

    setPickerValue(seedValue);
    setAliasManuallyEdited(false);
    setAddWeight(1);
    if (metaMap) {
      const suggestion = suggestAliasForSelection({
        providerId: seedProviderId,
        model: "",
        presentAliases: present,
        allKnownMeta: metaMap,
      });
      setAddAlias(suggestion.alias);
    } else {
      setAddAlias(baseAliasForProvider(seedProviderId));
    }
    setAddOpen(true);
  }, [activeTier, agentInfoByTier, bbProviders, draft]);

  const handlePickerChange = useCallback(
    (next: ExperimentalProviderModelPickerValue) => {
      setPickerValue(next);
      if (!aliasManuallyEdited && currentMetaMap && currentDraft) {
        const present = new Set(currentDraft.candidates.map((c) => c.alias));
        const suggestion = suggestAliasForSelection({
          providerId: next.providerId,
          model: next.model,
          presentAliases: present,
          allKnownMeta: currentMetaMap,
        });
        setAddAlias(suggestion.alias);
      }
    },
    [aliasManuallyEdited, currentDraft, currentMetaMap],
  );

  const addPreview = useMemo(() => {
    const trimmedAlias = addAlias.trim();
    if (!trimmedAlias) {
      return { valid: false, tone: "warn" as const, hint: "请输入别名" };
    }
    if (!ALIAS_RE.test(trimmedAlias)) {
      return {
        valid: false,
        tone: "warn" as const,
        hint: "别名仅支持字母、数字、点、下划线和连字符",
      };
    }
    if (!pickerValue.providerId || !pickerValue.model) {
      return {
        valid: false,
        tone: "normal" as const,
        hint: "点击上方选择 BB 中的 Agent 与模型",
      };
    }
    const inCurrentTier =
      currentDraft?.candidates.some((c) => c.alias === trimmedAlias) ?? false;
    const existingInfo = currentMetaMap?.get(trimmedAlias);
    if (inCurrentTier) {
      return {
        valid: true,
        tone: "warn" as const,
        hint: `候选 ${trimmedAlias} 已在当前档位，确认后将更新其 ${activeTier} 路由与权重`,
      };
    }
    if (existingInfo) {
      if (
        existingInfo.provider === pickerValue.providerId &&
        existingInfo.model === pickerValue.model &&
        (existingInfo.reasoning ?? null) === (pickerValue.reasoningLevel ?? null)
      ) {
        return {
          valid: true,
          tone: "normal" as const,
          hint: `将复用已有配置 agents.${trimmedAlias}`,
        };
      }
      return {
        valid: true,
        tone: "normal" as const,
        hint: `将更新已有 agents.${trimmedAlias} 的 ${activeTier} 路由并加入列表`,
      };
    }
    return {
      valid: true,
      tone: "normal" as const,
      hint: `将新建 agents.${trimmedAlias}（${pickerValue.providerId}）并加入列表`,
    };
  }, [activeTier, addAlias, currentDraft, currentMetaMap, pickerValue]);

  const handleConfirmAddFromBb = useCallback(() => {
    if (!addPreview.valid || !currentDraft) return;
    const alias = addAlias.trim();
    const weight =
      currentDraft.mode === "weighted-load-balance"
        ? roundWeight(addWeight)
        : 1;
    const reasoning = pickerValue.reasoningLevel || null;

    // Determine whether we need to write/update agents.<alias> on target tier(s).
    const targetTiers: RoutingTier[] =
      linkMediumComplex &&
      (activeTier === "medium" || activeTier === "complex")
        ? ["medium", "complex"]
        : [activeTier];

    const newUpserts: AgentRouteUpsert[] = [];
    for (const tier of targetTiers) {
      const existing = agentInfoByTier.get(tier)?.get(alias);
      // On a linked sibling tier, keep an already-configured sibling route if
      // the user is reusing an existing alias (e.g. pi has sonnet on medium and opus on complex).
      const isSiblingWithRoute =
        tier !== activeTier &&
        existing &&
        existing.provider === pickerValue.providerId &&
        existing.routeSource !== "missing";
      if (isSiblingWithRoute) continue;

      const identical =
        existing &&
        existing.provider === pickerValue.providerId &&
        existing.model === pickerValue.model &&
        (existing.reasoning ?? null) === reasoning &&
        existing.routeSource === "tier";
      if (!identical) {
        newUpserts.push({
          alias,
          provider: pickerValue.providerId,
          tier,
          model: pickerValue.model,
          reasoning,
        });
      }
    }

    if (newUpserts.length > 0) {
      setPendingUpserts((prev) => {
        const next = prev.filter(
          (item) =>
            !newUpserts.some(
              (u) => u.alias === item.alias && u.tier === item.tier,
            ),
        );
        return [...next, ...newUpserts];
      });
    }

    mutateTier(activeTier, (prev) => {
      const idx = prev.candidates.findIndex((c) => c.alias === alias);
      if (idx >= 0) {
        return {
          ...prev,
          candidates: prev.candidates.map((c, i) =>
            i === idx ? { alias, weight } : c,
          ),
        };
      }
      return {
        ...prev,
        candidates: [...prev.candidates, { alias, weight }],
      };
    });

    setAddOpen(false);
  }, [
    activeTier,
    addAlias,
    addPreview.valid,
    addWeight,
    agentInfoByTier,
    currentDraft,
    linkMediumComplex,
    mutateTier,
    pickerValue,
  ]);

  const handleSyncSiblingNow = useCallback(() => {
    if (activeTier !== "medium" && activeTier !== "complex") return;
    const target: RoutingTier = activeTier === "medium" ? "complex" : "medium";
    setSaveError(null);
    setDraft((prev) => {
      if (!prev) return prev;
      const src = prev[activeTier];
      return {
        ...prev,
        [target]: {
          mode: src.mode,
          candidates: src.candidates.map((c) => ({ ...c })),
        },
      };
    });
    toast.message(
      `已将 ${TIER_LABELS[activeTier]} 配比同步至 ${TIER_LABELS[target]}（尚未保存）`,
    );
  }, [activeTier]);

  const localValidationError = useMemo(() => {
    if (!draft) return null;
    for (const tier of dirtyTiers) {
      const td = draft[tier];
      if (td.candidates.length === 0) {
        return `${TIER_LABELS[tier]}档位至少需要一个候选`;
      }
      const metaMap = agentInfoByTier.get(tier);
      if (td.mode === "weighted-load-balance") {
        const positive = td.candidates.filter((c) => c.weight > 0);
        if (positive.length === 0) {
          return `${TIER_LABELS[tier]}档位至少需要一个权重 > 0 的候选`;
        }
        for (const c of positive) {
          const info = metaMap?.get(c.alias);
          if (info && info.routeSource === "missing") {
            return `${c.alias} 没有 ${tier} 档位路由，请先暂停或移除`;
          }
        }
      } else {
        for (const c of td.candidates) {
          const info = metaMap?.get(c.alias);
          if (info && info.routeSource === "missing") {
            return `${c.alias} 没有 ${tier} 档位路由，不能留在 ${MODE_LABELS[td.mode]} 列表中`;
          }
        }
      }
    }
    return null;
  }, [agentInfoByTier, dirtyTiers, draft]);

  const handleSave = useCallback(async () => {
    if (!snapshot || !draft || dirtyTiers.length === 0 || localValidationError) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const tiers: TierUpdate[] = dirtyTiers.map((tier) => ({
        tier,
        mode: draft[tier].mode,
        candidates: draft[tier].candidates.map((c) => ({
          alias: c.alias,
          weight: roundWeight(c.weight),
        })),
      }));
      const referenced = new Set(
        tiers.flatMap((t) => t.candidates.map((c) => `${t.tier}:${c.alias}`)),
      );
      const effectiveUpserts = pendingUpserts.filter((u) =>
        referenced.has(`${u.tier}:${u.alias}`),
      );

      const result = await rpc.call("saveTiers", {
        expectedHash: snapshot.configHash,
        tiers,
        ...(effectiveUpserts.length > 0
          ? { agentUpserts: effectiveUpserts }
          : {}),
      });
      setSnapshot(result.snapshot);
      if (!result.ok) {
        setSaveError(result.error ?? "保存失败");
        if (result.conflict) {
          toast.error("配置文件已被外部修改，请核对后重试");
        }
        return;
      }
      const nextDraft = buildDraftFromSnapshot(result.snapshot);
      setDraft(nextDraft);
      setPendingUpserts([]);
      setAddOpen(false);
      setLinkMediumComplex(
        isTierDraftEqual(nextDraft.medium, nextDraft.complex),
      );
      const passedCount = result.dryRunResults.filter(
        (r) => r.status === "passed",
      ).length;
      const skippedCount = result.dryRunResults.filter(
        (r) => r.status === "skipped",
      ).length;
      if (passedCount > 0) {
        toast.success(`已保存配比，${passedCount} 个档位 dry-run 校验通过`);
      } else if (skippedCount > 0) {
        toast.success("已保存配比（已跳过 dry-run）");
      } else {
        toast.success("已保存模型派发配比");
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }, [
    dirtyTiers,
    draft,
    localValidationError,
    pendingUpserts,
    rpc,
    snapshot,
  ]);

  const handleUndo = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await rpc.call("undoLastSave", null);
      setSnapshot(result.snapshot);
      if (!result.ok) {
        setSaveError(result.error ?? "撤销失败");
        return;
      }
      const nextDraft = buildDraftFromSnapshot(result.snapshot);
      setDraft(nextDraft);
      setPendingUpserts([]);
      setAddOpen(false);
      setLinkMediumComplex(
        isTierDraftEqual(nextDraft.medium, nextDraft.complex),
      );
      toast.success("已恢复上次保存前的配置");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "撤销失败");
    } finally {
      setSaving(false);
    }
  }, [rpc]);

  const handleClearOverlay = useCallback(
    async (threadId: string) => {
      try {
        const result = await rpc.call("clearOverlay", { threadId });
        setSnapshot(result.snapshot);
        if (result.ok) {
          toast.success(`已清除临时覆盖 ${threadId}`);
        } else if (result.error) {
          toast.error(result.error);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "清除临时覆盖失败");
      }
    },
    [rpc],
  );

  const handleReset = useCallback(() => {
    if (!savedDraft) return;
    setDraft(savedDraft);
    setPendingUpserts([]);
    setAddOpen(false);
    setSaveError(null);
    setLinkMediumComplex(
      isTierDraftEqual(savedDraft.medium, savedDraft.complex),
    );
  }, [savedDraft]);

  const activeTotalWeight = useMemo(() => {
    if (!currentDraft) return 0;
    if (currentDraft.mode === "weighted-load-balance") {
      return currentDraft.candidates.reduce(
        (sum, c) => sum + (c.weight > 0 ? c.weight : 0),
        0,
      );
    }
    return currentDraft.candidates.length;
  }, [currentDraft]);

  const activeCandidates = useMemo(() => {
    if (!currentDraft) {
      return [] as Array<{
        alias: string;
        weight: number;
        color: string;
        cooled: boolean;
      }>;
    }
    return currentDraft.candidates
      .map((c, idx) => {
        const effectiveWeight =
          currentDraft.mode === "weighted-load-balance" ? c.weight : 1;
        const info = currentMetaMap?.get(c.alias);
        return {
          alias: c.alias,
          weight: effectiveWeight,
          color: colorForAlias(c.alias, idx),
          cooled: Boolean(info?.cooldown && info.cooldown.untilMs > nowMs),
        };
      })
      .filter((item) => item.weight > 0);
  }, [currentDraft, currentMetaMap, nowMs]);

  const tierHasCooldown = useCallback(
    (tier: RoutingTier) => {
      const tierView: TierView | undefined = snapshot?.tiers.find(
        (t) => t.tier === tier,
      );
      if (!tierView) return false;
      return tierView.candidates.some(
        (c) => c.enabled && c.cooldown && c.cooldown.untilMs > nowMs,
      );
    },
    [nowMs, snapshot],
  );

  const mediumComplexEqual = draft
    ? isTierDraftEqual(draft.medium, draft.complex)
    : false;

  return (
    <section
      ref={panelRef}
      className="mr-popover"
      aria-label="模型派发配比"
      data-bb-plugin={pluginId}
    >
      <header className="mr-head">
        <div className="mr-brand">
          <Glyph name="routing" className="mr-brand-icon" />
          <strong>模型派发</strong>
          {isDirty && <span className="mr-dirty-pill">未保存</span>}
        </div>
        {snapshot?.canUndo && !isDirty && (
          <button
            type="button"
            className="mr-icon-btn"
            title="撤销上次保存的配置"
            aria-label="撤销上次保存的配置"
            disabled={saving || loading}
            onClick={() => void handleUndo()}
          >
            <Glyph name="undo" />
          </button>
        )}
        <button
          type="button"
          className="mr-icon-btn"
          title="刷新配置"
          aria-label="刷新配置"
          disabled={loading || saving}
          onClick={() => void refresh({ resetDraft: true })}
        >
          <Glyph name="refresh" spinning={loading} />
        </button>
        <button
          type="button"
          className="mr-icon-btn"
          title="插件设置"
          aria-label="打开模型派发插件设置"
          onClick={() => {
            dismiss();
            navigate.experimental_toPluginManagement(pluginId);
          }}
        >
          <Glyph name="settings" />
        </button>
        <button
          type="button"
          className="mr-icon-btn"
          title="收起"
          aria-label="收起模型派发面板"
          onClick={dismiss}
        >
          <Glyph name="collapse" />
        </button>
      </header>

      <div className="mr-body">
        {loadError && (
          <p role="alert" className="mr-alert">
            {loadError}
          </p>
        )}

        {!snapshot && loading && (
          <p className="mr-empty" role="status">
            正在读取模型派发配置…
          </p>
        )}

        {snapshot && !snapshot.configExists && (
          <p className="mr-empty">
            未找到配置文件：{snapshot.configPath}
            <br />
            可在插件设置中修改 `configPath` 路径。
          </p>
        )}

        {snapshot && snapshot.configExists && snapshot.configError && (
          <p role="alert" className="mr-alert">
            {snapshot.configError}
          </p>
        )}

        {snapshot &&
          snapshot.configExists &&
          !snapshot.configError &&
          currentDraft && (
            <>
              {snapshot.overlays.map((overlay) => (
                <div key={overlay.threadId} className="mr-banner" role="note">
                  <div className="mr-banner-text">
                    <strong>临时覆盖生效</strong> · {overlay.threadId}
                    {overlay.tiers.length > 0 && ` (${overlay.tiers.join(", ")})`}
                    <span className="mr-banner-meta">
                      {overlay.note ? `${overlay.note} · ` : ""}
                      {overlay.expiresAt
                        ? `剩余 ${formatCountdown(Date.parse(overlay.expiresAt), nowMs)}`
                        : "长期有效"}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="mr-banner-btn"
                    onClick={() => void handleClearOverlay(overlay.threadId)}
                  >
                    清除
                  </button>
                </div>
              ))}

              <div className="mr-tiers" role="tablist" aria-label="派发档位">
                {TIER_ORDER.map((tier) => {
                  const td = draft![tier];
                  const activeCount =
                    td.mode === "weighted-load-balance"
                      ? td.candidates.filter((c) => c.weight > 0).length
                      : td.candidates.length;
                  const dirty = dirtyTiers.includes(tier);
                  const cooled = tierHasCooldown(tier);
                  return (
                    <button
                      key={tier}
                      type="button"
                      role="tab"
                      className="mr-tier-btn"
                      aria-selected={tier === activeTier}
                      aria-pressed={tier === activeTier}
                      onClick={() => selectTier(tier)}
                    >
                      <span className="mr-tier-label">
                        <span className="mr-tier-dot" data-tier={tier} />
                        {TIER_LABELS[tier]}
                      </span>
                      <span className="mr-tier-sub">{activeCount} 启用</span>
                      {(dirty || cooled) && (
                        <span
                          className="mr-tier-badge"
                          data-kind={dirty ? "dirty" : "cooldown"}
                          title={dirty ? "有未保存修改" : "含冷却中的候选"}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mr-controls">
                <select
                  className="mr-mode-select"
                  aria-label="调度模式"
                  value={currentDraft.mode}
                  onChange={(e) =>
                    handleModeChange(e.target.value as RoutingMode)
                  }
                >
                  {(Object.keys(MODE_LABELS) as RoutingMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {MODE_LABELS[mode]}
                    </option>
                  ))}
                </select>

                {(activeTier === "medium" || activeTier === "complex") && (
                  <div className="mr-sync-wrap">
                    <label
                      className="mr-sync-check"
                      title="开启后，调整中等或复杂档位时自动同步另一档位"
                    >
                      <input
                        type="checkbox"
                        checked={linkMediumComplex}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setLinkMediumComplex(checked);
                          if (checked && !mediumComplexEqual) {
                            handleSyncSiblingNow();
                          }
                        }}
                      />
                      联动中/复杂
                    </label>
                    {!linkMediumComplex && !mediumComplexEqual && (
                      <button
                        type="button"
                        className="mr-link-btn"
                        onClick={handleSyncSiblingNow}
                      >
                        同步到{activeTier === "medium" ? "复杂" : "中等"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {currentDraft.mode !== "fallback" && (
                <div className="mr-bar-section">
                  <div className="mr-bar-meta">
                    <span>
                      {currentDraft.mode === "weighted-load-balance"
                        ? `总权重 ${roundWeight(activeTotalWeight)} · ${activeCandidates.length} 个生效`
                        : `均分 · ${activeCandidates.length} 个候选`}
                    </span>
                    {snapshot.global.failover && <span>自动故障转移已开</span>}
                  </div>
                  <div
                    className="mr-bar-track"
                    role="img"
                    aria-label={`${TIER_LABELS[activeTier]}档位配比条`}
                  >
                    {activeCandidates.map((item) => {
                      const pct =
                        activeTotalWeight > 0
                          ? (item.weight / activeTotalWeight) * 100
                          : 0;
                      return (
                        <div
                          key={item.alias}
                          className="mr-bar-seg"
                          data-cooled={item.cooled || undefined}
                          style={{
                            width: `${pct}%`,
                            backgroundColor: item.color,
                          }}
                          title={`${item.alias} · ${formatPercent(item.weight, activeTotalWeight)}${item.cooled ? "（冷却中）" : ""}`}
                        />
                      );
                    })}
                  </div>
                  {activeCandidates.length > 0 && (
                    <div className="mr-legend">
                      {activeCandidates.map((item) => (
                        <span key={item.alias} className="mr-legend-item">
                          <span
                            className="mr-swatch"
                            style={{ backgroundColor: item.color }}
                          />
                          <span>{item.alias}</span>
                          <strong>
                            {formatPercent(item.weight, activeTotalWeight)}
                          </strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="mr-list" role="list" aria-label="候选模型列表">
                {currentDraft.candidates.length === 0 ? (
                  <p className="mr-empty">当前档位暂无候选，请在下方添加。</p>
                ) : (
                  currentDraft.candidates.map((cand, index) => {
                    const info = currentMetaMap?.get(cand.alias);
                    const isWeighted =
                      currentDraft.mode === "weighted-load-balance";
                    const paused = isWeighted && cand.weight <= 0;
                    const missingRoute = info?.routeSource === "missing";
                    const activeCooldown =
                      info?.cooldown && info.cooldown.untilMs > nowMs
                        ? info.cooldown
                        : null;
                    const color = colorForAlias(cand.alias, index);
                    const fullModelTooltip = info?.model
                      ? `${info.provider ?? "?"} · ${info.model}${info.reasoning ? ` · ${info.reasoning}` : ""}`
                      : "未配置此档位路由";
                    const providerRecord = info?.provider
                      ? (bbProviderById.get(info.provider) ?? {
                          id: info.provider,
                        })
                      : null;

                    return (
                      <div
                        key={cand.alias}
                        role="listitem"
                        className="mr-row"
                        data-paused={paused || undefined}
                        data-invalid={(!paused && missingRoute) || undefined}
                        style={
                          paused
                            ? undefined
                            : ({ "--mr-row-accent": color } as CSSProperties)
                        }
                      >
                        <div className="mr-row-top">
                          <div className="mr-row-title">
                            {providerRecord ? (
                              <span
                                className="mr-provider-badge-wrap"
                                title={
                                  "displayName" in providerRecord
                                    ? providerRecord.displayName
                                    : providerRecord.id
                                }
                              >
                                <ProfileAwareProviderIcon
                                  providerKind="agent"
                                  provider={providerRecord}
                                  profileProviders={bbProviders}
                                  className="mr-provider-icon"
                                />
                              </span>
                            ) : (
                              <span
                                className="mr-swatch"
                                data-paused={paused || undefined}
                                style={{ backgroundColor: color }}
                              />
                            )}
                            <span className="mr-alias" title={cand.alias}>
                              {cand.alias}
                            </span>
                            {paused && (
                              <span className="mr-pill mr-pill--paused">
                                已暂停
                              </span>
                            )}
                            {activeCooldown && (
                              <span
                                className="mr-pill mr-pill--cooldown"
                                title={activeCooldown.reason}
                              >
                                冷却{" "}
                                {formatCountdown(activeCooldown.untilMs, nowMs)}
                              </span>
                            )}
                            {!paused && missingRoute && (
                              <span className="mr-pill mr-pill--error">
                                无路由
                              </span>
                            )}
                          </div>
                          {isWeighted ? (
                            <span
                              className="mr-pct"
                              data-zero={paused || undefined}
                            >
                              {formatPercent(cand.weight, activeTotalWeight)}
                            </span>
                          ) : currentDraft.mode === "load-balance" ? (
                            <span className="mr-pct">
                              {formatPercent(1, activeTotalWeight)}
                            </span>
                          ) : (
                            <span className="mr-rank">#{index + 1}</span>
                          )}
                        </div>

                        <div className="mr-row-bottom">
                          <span
                            className="mr-row-model"
                            title={fullModelTooltip}
                          >
                            {shortModelName(info?.model ?? null)}
                            {info?.reasoning ? ` · ${info.reasoning}` : ""}
                          </span>

                          <div className="mr-row-controls">
                            {isWeighted ? (
                              <>
                                <div className="mr-stepper">
                                  <button
                                    type="button"
                                    className="mr-step-btn"
                                    aria-label={`减少 ${cand.alias} 权重`}
                                    disabled={cand.weight <= 0}
                                    onClick={() =>
                                      handleWeightChange(
                                        cand.alias,
                                        Math.max(0, cand.weight - 1),
                                      )
                                    }
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    className="mr-weight-input"
                                    aria-label={`${cand.alias} 权重`}
                                    min={0}
                                    step={1}
                                    inputMode="decimal"
                                    value={cand.weight}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      handleWeightChange(
                                        cand.alias,
                                        Number.isFinite(val) && val >= 0
                                          ? val
                                          : 0,
                                      );
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="mr-step-btn"
                                    aria-label={`增加 ${cand.alias} 权重`}
                                    onClick={() =>
                                      handleWeightChange(
                                        cand.alias,
                                        cand.weight + 1,
                                      )
                                    }
                                  >
                                    +
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  className="mr-mini-btn"
                                  title={paused ? "恢复权重" : "暂停（设为 0）"}
                                  aria-label={
                                    paused
                                      ? `恢复 ${cand.alias}`
                                      : `暂停 ${cand.alias}`
                                  }
                                  onClick={() =>
                                    handleTogglePause(cand.alias, cand.weight)
                                  }
                                >
                                  <Glyph name={paused ? "play" : "pause"} />
                                </button>
                              </>
                            ) : (
                              currentDraft.mode === "fallback" && (
                                <>
                                  <button
                                    type="button"
                                    className="mr-mini-btn"
                                    title="上移优先级"
                                    aria-label={`上移 ${cand.alias}`}
                                    disabled={index === 0}
                                    onClick={() =>
                                      handleMoveCandidate(index, -1)
                                    }
                                  >
                                    <Glyph name="up" />
                                  </button>
                                  <button
                                    type="button"
                                    className="mr-mini-btn"
                                    title="下移优先级"
                                    aria-label={`下移 ${cand.alias}`}
                                    disabled={
                                      index ===
                                      currentDraft.candidates.length - 1
                                    }
                                    onClick={() =>
                                      handleMoveCandidate(index, 1)
                                    }
                                  >
                                    <Glyph name="down" />
                                  </button>
                                </>
                              )
                            )}
                            <button
                              type="button"
                              className="mr-mini-btn mr-mini-btn--danger"
                              title="从此档位移除"
                              aria-label={`移除 ${cand.alias}`}
                              onClick={() => handleRemoveCandidate(cand.alias)}
                            >
                              <Glyph name="remove" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="mr-add-section">
                {!addOpen ? (
                  <>
                    {quickExistingAgents.length > 0 && (
                      <div className="mr-quick-row">
                        <span className="mr-quick-label">已有：</span>
                        {quickExistingAgents.map((agent) => (
                          <button
                            key={agent.alias}
                            type="button"
                            className="mr-quick-chip"
                            title={`${agent.provider ?? "?"} · ${agent.model ?? ""}${agent.reasoning ? ` · ${agent.reasoning}` : ""}`}
                            onClick={() => handleQuickAddExisting(agent.alias)}
                          >
                            + {agent.alias}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      className="mr-add-trigger"
                      onClick={openAddDrawer}
                    >
                      <Glyph name="plus" />
                      从 BB Agent 清单添加
                    </button>
                  </>
                ) : (
                  <div className="mr-add-card">
                    <div className="mr-add-card-head">
                      <span className="mr-add-card-title">
                        选择 BB Agent 与模型
                      </span>
                      <button
                        type="button"
                        className="mr-mini-btn"
                        aria-label="关闭添加面板"
                        onClick={() => setAddOpen(false)}
                      >
                        <Glyph name="remove" />
                      </button>
                    </div>

                    <div className="mr-picker-host">
                      <ProviderModelPicker
                        value={pickerValue}
                        onChange={handlePickerChange}
                        align="start"
                        className="mr-bb-picker"
                      />
                    </div>

                    <div className="mr-add-fields">
                      <label className="mr-field">
                        <span className="mr-field-label">配置别名</span>
                        <input
                          type="text"
                          className="mr-alias-input"
                          aria-label="候选别名"
                          placeholder="如 codexd"
                          value={addAlias}
                          onChange={(e) => {
                            setAliasManuallyEdited(true);
                            setAddAlias(e.target.value);
                          }}
                        />
                      </label>
                      {currentDraft.mode === "weighted-load-balance" && (
                        <div className="mr-field mr-field--weight">
                          <span className="mr-field-label">初始权重</span>
                          <div className="mr-stepper">
                            <button
                              type="button"
                              className="mr-step-btn"
                              aria-label="减少初始权重"
                              disabled={addWeight <= 0}
                              onClick={() =>
                                setAddWeight((w) => Math.max(0, w - 1))
                              }
                            >
                              −
                            </button>
                            <input
                              type="number"
                              className="mr-weight-input"
                              aria-label="初始权重"
                              min={0}
                              step={1}
                              inputMode="decimal"
                              value={addWeight}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setAddWeight(
                                  Number.isFinite(val) && val >= 0 ? val : 0,
                                );
                              }}
                            />
                            <button
                              type="button"
                              className="mr-step-btn"
                              aria-label="增加初始权重"
                              onClick={() => setAddWeight((w) => w + 1)}
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <p
                      className="mr-add-hint"
                      data-tone={addPreview.tone === "warn" ? "warn" : undefined}
                    >
                      {addPreview.hint}
                    </p>

                    <div className="mr-add-actions">
                      <button
                        type="button"
                        className="mr-btn"
                        onClick={() => setAddOpen(false)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className="mr-btn mr-btn--primary"
                        disabled={!addPreview.valid}
                        onClick={handleConfirmAddFromBb}
                      >
                        加入列表
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {(localValidationError || saveError) && (
                <p role="alert" className="mr-alert">
                  {localValidationError ?? saveError}
                </p>
              )}

              {isDirty && (
                <footer className="mr-footer">
                  <span className="mr-footer-meta">
                    已改 {dirtyTiers.map((t) => TIER_LABELS[t]).join("、")}
                  </span>
                  <div className="mr-footer-actions">
                    <button
                      type="button"
                      className="mr-btn"
                      disabled={saving}
                      onClick={handleReset}
                    >
                      重置
                    </button>
                    <button
                      type="button"
                      className="mr-btn mr-btn--primary"
                      disabled={saving || Boolean(localValidationError)}
                      onClick={() => void handleSave()}
                    >
                      {saving && <Glyph name="refresh" spinning />}
                      {saving
                        ? "校验保存中…"
                        : snapshot.validateOnSave && snapshot.dryRunAvailable
                          ? "保存并校验"
                          : "保存"}
                    </button>
                  </div>
                </footer>
              )}
            </>
          )}
      </div>
    </section>
  );
}

export default definePluginApp((app) => {
  app.experimental_sidebarFooter.register({
    kind: "disclosure",
    id: "routing",
    label: "模型派发",
    icon: "model-routing/routing",
    component: ({ dismiss }) => <RoutingPopover dismiss={dismiss} />,
  });
});
