import { t as slotText, useT, translateDepth } from "./i18n.js";
import { modelLabel } from "./model-label.js";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from "react";
import type {
  ExperimentalThreadContextCardProps,
  ExperimentalThreadRailProps,
  PluginHomepageSectionProps,
  PluginSettingsSectionProps,
} from "@get-bb/plugin-sdk";
import {
  definePluginApp,
  experimental_InfoSection as InfoSection,
  experimental_THREAD_INFO_SECTION_GROUPS as SECTION_GROUPS,
  experimental_usePluginId,
  experimental_useProviders,
  experimental_useSidebarThreads,
  useComposer,
  useComposers,
  useSettings,
} from "@get-bb/plugin-sdk/app";
import {
  BB_THREAD_LIST_REDUCE_MOTION_KEYS,
  DEPTH_ART,
  MASCOT_CATALOG,
  MASCOT_SIZES,
  MASCOT_STATES,
  depthEffect,
  mascotImageFile,
  PORTRAIT_STATES,
  readMascotStyle,
  mascotForTier,
  parseBbReduceMotionChoice,
  parseCustomMappings,
  resolveMascot,
  resolveShouldAnimateMascot,
  shouldTriggerPerchEasterEgg,
  type CustomMappingRule,
  type DepthEffect,
  type MascotDefinition,
  type MascotSize,
  type MascotStyle,
  type MascotState,
} from "./mascots.js";
import {
  EMPTY_MODEL_FALLBACK_GRACE_MS,
  mascotSelectionCache,
} from "./selection-cache.js";
import { Lightning } from "./lightning.js";
import "./app.css";

interface MascotSettings {
  readonly showOnNewThread: boolean;
  readonly showInThreadHeader: boolean;
  readonly showInThreadCard: boolean;
  readonly showInThreadRail: boolean;
  readonly useAinaFallback: boolean;
  readonly animateWhenRunning: boolean;
  readonly mascotStyle: MascotStyle;
  readonly mascotSize: MascotSize;
  readonly perchEasterEggChance: number;
  readonly customRules: readonly CustomMappingRule[];
  readonly customMappingErrors: readonly string[];
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readPercentage(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  return fallback;
}

function readMascotSize(value: unknown): MascotSize {
  if (
    typeof value === "string" &&
    (MASCOT_SIZES as readonly string[]).includes(value)
  ) {
    return value as MascotSize;
  }
  return "medium";
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const COARSE_POINTER_QUERY = "(pointer: coarse)";

function readBbReduceMotionFromStorage(): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    for (const key of BB_THREAD_LIST_REDUCE_MOTION_KEYS) {
      const parsed = parseBbReduceMotionChoice(window.localStorage.getItem(key));
      if (parsed !== null) return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function useMediaMatches(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : false,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia(query);
    setMatches(media.matches);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function useBbReduceMotionChoice(): boolean | null {
  const [choice, setChoice] = useState<boolean | null>(() =>
    readBbReduceMotionFromStorage(),
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sync = () => {
      const next = readBbReduceMotionFromStorage();
      setChoice((prev) => (prev === next ? prev : next));
    };
    sync();
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        (BB_THREAD_LIST_REDUCE_MOTION_KEYS as readonly string[]).includes(
          event.key,
        )
      ) {
        sync();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    const observer =
      typeof MutationObserver !== "undefined" && document.head
        ? new MutationObserver(sync)
        : null;
    observer?.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
      observer?.disconnect();
    };
  }, []);
  return choice;
}

function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() =>
    typeof document !== "undefined"
      ? document.visibilityState === "hidden"
      : false,
  );
  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setHidden(document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return hidden;
}

function useMascotSettings(): MascotSettings {
  const { values } = useSettings();
  const prefersReducedMotion = useMediaMatches(REDUCED_MOTION_QUERY);
  const isCoarsePointer = useMediaMatches(COARSE_POINTER_QUERY);
  const bbReduceMotionChoice = useBbReduceMotionChoice();
  const documentHidden = useDocumentHidden();
  const safeValues = values ?? {};
  const rawMappings =
    typeof safeValues.customMappings === "string"
      ? safeValues.customMappings
      : "";
  const parsed = useMemo(() => parseCustomMappings(rawMappings), [rawMappings]);
  return {
    showOnNewThread: readBoolean(safeValues.showOnNewThread, true),
    showInThreadHeader: readBoolean(safeValues.showInThreadHeader, true),
    showInThreadCard: readBoolean(safeValues.showInThreadCard, false),
    showInThreadRail: readBoolean(safeValues.showInThreadRail, false),
    useAinaFallback: readBoolean(safeValues.useAinaFallback, true),
    animateWhenRunning: resolveShouldAnimateMascot({
      pluginAnimateEnabled: readBoolean(safeValues.animateWhenRunning, true),
      systemPrefersReducedMotion: prefersReducedMotion,
      bbReduceMotionChoice,
      isCoarsePointer,
      documentHidden,
    }),
    mascotStyle: readMascotStyle(safeValues.mascotStyle),
    mascotSize: readMascotSize(safeValues.mascotSize),
    perchEasterEggChance: readPercentage(safeValues.perchEasterEggChance, 15),
    customRules: parsed.rules,
    customMappingErrors: parsed.errors,
  };
}

function mascotAssetUrl(
  pluginId: string,
  mascot: MascotDefinition,
  style: MascotStyle,
  state: MascotState,
  animate = false,
): string {
  const file = mascotImageFile(mascot, style, state, animate);
  return `/api/v1/plugins/${encodeURIComponent(pluginId)}/http/assets/${file}`;
}

type ThreadVisualState = "idle" | "running" | "error";

function resolveThreadVisualState(
  status: string | undefined,
  displayStatus: string | undefined,
  isComposerRunning: boolean,
): ThreadVisualState {
  if (
    isComposerRunning ||
    status === "active" ||
    status === "starting" ||
    displayStatus === "active" ||
    displayStatus === "starting" ||
    displayStatus === "provisioning"
  ) {
    return "running";
  }
  if (status === "error" || displayStatus === "error") {
    return "error";
  }
  return "idle";
}

function useResolvedMascot(args: {
  serviceTier: string | undefined;
  model?: string | null;
  providerId?: string | null;
  customRules: readonly CustomMappingRule[];
  fallbackToAina: boolean;
  allowProviderFallback?: boolean;
}): {
  mascot: MascotDefinition | null;
  providerName: string | null;
} {
  const { providers } = experimental_useProviders();
  const provider = args.providerId
    ? providers.find((item) => item.id === args.providerId)
    : undefined;
  const mascot = useMemo(
    () =>
      resolveMascot(
        {
          model: args.model,
          providerId: args.providerId,
          providerDisplayName: provider?.displayName,
          providerFamily: provider?.family,
        },
        args.customRules,
        {
          fallbackToAina: args.fallbackToAina,
          allowProviderFallback: args.allowProviderFallback,
        },
      ),
    [
      args.model,
      args.providerId,
      args.customRules,
      args.fallbackToAina,
      args.allowProviderFallback,
      provider?.displayName,
      provider?.family,
    ],
  );
  return {
    mascot: mascotForTier(mascot, args.serviceTier),
    providerName: provider?.displayName ?? args.providerId ?? null,
  };
}

const NEW_THREAD_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-24 w-24 sm:h-36 sm:w-36",
  medium: "h-32 w-32 sm:h-48 sm:w-48",
  large: "h-36 w-36 sm:h-60 sm:w-60",
};

const NEW_THREAD_SITTING_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-20 w-20 sm:h-28 sm:w-28",
  medium: "h-24 w-24 sm:h-36 sm:w-36",
  large: "h-28 w-28 sm:h-44 sm:w-44",
};

const CARD_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-24 w-24",
  medium: "h-32 w-32",
  large: "h-40 w-40",
};

const RAIL_SIZE_CLASS: Readonly<Record<MascotSize, string>> = {
  compact: "h-16 w-16",
  medium: "h-20 w-20",
  large: "h-24 w-24",
};

function SparkleGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      className={`h-3 w-3 ${className}`}
    >
      <path d="M8 1.2l1.45 4.35L13.8 7l-4.35 1.45L8 12.8 6.55 8.45 2.2 7l4.35-1.45L8 1.2z" />
    </svg>
  );
}

function DepthArt({
  effect,
  pluginId,
  animate,
}: {
  effect: DepthEffect;
  pluginId: string;
  animate: boolean;
}) {
  if (!effect) return null;
  const src = `/api/v1/plugins/${encodeURIComponent(pluginId)}/http/assets/${DEPTH_ART[effect]}`;
  return (
    <span
      aria-hidden="true"
      className={`mm-depth mm-${effect}`}
      data-motion={animate}
    >
      <img src={src} alt="" draggable={false} />
      {effect === "ultra" && <img src={src} alt="" draggable={false} />}
    </span>
  );
}

function poseMotionClass(
  state: MascotState,
  style: MascotStyle,
  animate: boolean,
): string {
  if (!animate) return "";
  if (state === "error") return "mm-sprite-error";
  return state === "working" && style !== "original" ? "mm-sprite-running" : "";
}

function MascotFigure({
  mascot,
  style,
  effect,
  pluginId,
  sizeClass,
  visualState,
  animate,
  compactIndicators = false,
}: {
  mascot: MascotDefinition;
  effect: DepthEffect;
  pluginId: string;
  style: MascotStyle;
  sizeClass: string;
  visualState: ThreadVisualState;
  animate: boolean;
  compactIndicators?: boolean;
}) {
  const isRunning = visualState === "running";
  const isError = visualState === "error";
  const mascotState: MascotState = isRunning
    ? "working"
    : isError
      ? "error"
      : "idle";
  const portrait = style !== "original";
  const motionClass = poseMotionClass(mascotState, style, animate);
  const stageStyle = {
    "--mm-accent": mascot.accentColor,
  } as CSSProperties;

  return (
    <div
      key={mascot.id}
      className="mm-enter mm-stage"
      style={stageStyle}
      data-awakened={mascot.assetId !== mascot.id || undefined}
      data-portrait={portrait || undefined}
      data-art={portrait ? mascot.id : mascot.assetId}
      data-pose={mascotState}
      data-compact={compactIndicators || undefined}
    >
      <DepthArt effect={effect} pluginId={pluginId} animate={animate} />
      <Lightning mascot={mascot} style={style} animate={animate} />
      {isRunning && animate ? <span aria-hidden="true" className="mm-aura" /> : null}
      <img
        src={mascotAssetUrl(pluginId, mascot, style, mascotState, animate)}
        alt={mascot.displayName}
        draggable={false}
        className={`mm-sprite object-contain ${sizeClass} ${motionClass}`}
      />
      {isRunning && animate && portrait && !compactIndicators ? (
        <>
          <span aria-hidden="true" className="mm-bubble">
            <span className="mm-bubble-dot" />
            <span className="mm-bubble-dot mm-bubble-dot-2" />
            <span className="mm-bubble-dot mm-bubble-dot-3" />
          </span>
          <SparkleGlyph className="mm-sparkle mm-sparkle-left" />
          <SparkleGlyph className="mm-sparkle mm-sparkle-right" />
        </>
      ) : null}
      {isError && !compactIndicators ? (
        <span
          aria-hidden="true"
          className="mm-bubble border-destructive/40 text-[11px] font-semibold leading-none text-destructive"
        >
          !
        </span>
      ) : null}
    </div>
  );
}

function StatusPill({
  visualState,
  animate,
  accentColor,
}: {
  visualState: ThreadVisualState;
  animate: boolean;
  accentColor: string;
}) {
  const t = useT();
  if (visualState === "running") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-foreground">
        <span
          aria-hidden="true"
          style={{ backgroundColor: accentColor }}
          className={`h-1.5 w-1.5 rounded-full ${animate ? "mm-status-dot" : ""}`}
        />
        {t("working")}
      </span>
    );
  }
  if (visualState === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        {t("error")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] text-muted-foreground">
      {t("idle")}
    </span>
  );
}

const PERCH_OVERHANG_RATIO = 0.31;

function NewThreadMascotHero(_props: PluginHomepageSectionProps) {
  const t = useT();
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const composer = useComposer();
  const selection = composer.selection;
  const newThreadProviderId = selection?.providerId ?? null;
  const newThreadLiveModel = selection?.model ?? null;
  const [graceElapsedForProviderId, setGraceElapsedForProviderId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!newThreadProviderId || newThreadLiveModel) return;
    const timer = window.setTimeout(() => {
      setGraceElapsedForProviderId(newThreadProviderId);
    }, EMPTY_MODEL_FALLBACK_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [newThreadProviderId, newThreadLiveModel]);

  const effectiveSelection = mascotSelectionCache.resolveNewThreadSelection({
    providerId: newThreadProviderId,
    model: newThreadLiveModel,
    reasoningLevel: selection?.reasoningLevel,
    serviceTier: selection?.serviceTier,
    fallbackGraceElapsed:
      newThreadProviderId !== null &&
      graceElapsedForProviderId === newThreadProviderId,
  });

  useEffect(() => {
    if (!selection?.providerId || !selection?.model) return;
    const snapshot = {
      providerId: selection.providerId,
      model: selection.model,
      reasoningLevel: selection.reasoningLevel,
      serviceTier: selection.serviceTier,
    };
    mascotSelectionCache.rememberNewThreadSelection(snapshot);
    return () => mascotSelectionCache.rememberNewThreadSelection(snapshot);
  }, [
    selection?.providerId,
    selection?.model,
    selection?.reasoningLevel,
    selection?.serviceTier,
  ]);

  const { mascot } = useResolvedMascot({
    serviceTier: effectiveSelection.serviceTier,
    model: effectiveSelection.model,
    providerId: newThreadProviderId,
    customRules: settings.customRules,
    fallbackToAina:
      settings.useAinaFallback && effectiveSelection.allowAinaFallback,
    allowProviderFallback: effectiveSelection.allowProviderFallback,
  });

  const heroRef = useRef<HTMLDivElement>(null);
  const spriteWrapRef = useRef<HTMLDivElement>(null);
  const rolledKeyRef = useRef<string | null>(null);
  const dismissedRef = useRef(false);
  const [isPerched, setIsPerched] = useState(false);
  const [isHoppingUp, setIsHoppingUp] = useState(false);
  const [perchOffsetY, setPerchOffsetY] = useState(0);

  const hasText = composer.text.length > 0;
  const canPerch = Boolean(mascot?.hasSittingSprite);

  // Roll easter egg once per mascot when entering with an empty draft on desktop viewports.
  useEffect(() => {
    if (!settings.showOnNewThread || !mascot || !canPerch) {
      setIsPerched(false);
      return;
    }
    const rollKey = `${mascot.id}:${settings.perchEasterEggChance}`;
    if (rolledKeyRef.current === rollKey) return;
    rolledKeyRef.current = rollKey;
    if (dismissedRef.current || hasText) {
      setIsPerched(false);
      return;
    }
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 640px)").matches;
    if (!isDesktop) {
      setIsPerched(false);
      return;
    }
    setIsPerched(shouldTriggerPerchEasterEgg(settings.perchEasterEggChance));
  }, [
    canPerch,
    hasText,
    mascot,
    settings.perchEasterEggChance,
    settings.showOnNewThread,
  ]);

  // The moment the user starts typing, hop smoothly back up to center stage.
  useEffect(() => {
    if (!hasText || !isPerched) return;
    dismissedRef.current = true;
    setIsPerched(false);
    setIsHoppingUp(true);
    const timer = window.setTimeout(() => setIsHoppingUp(false), 680);
    return () => window.clearTimeout(timer);
  }, [hasText, isPerched]);

  // Measure the exact vertical distance from the centered sprite down onto the project bar top edge.
  useLayoutEffect(() => {
    if (!isPerched) {
      setPerchOffsetY(0);
      return;
    }
    const hero = heroRef.current;
    const spriteWrap = spriteWrapRef.current;
    if (!hero || !spriteWrap) return;
    const viewport = hero.closest<HTMLElement>('[data-page-scroll-viewport=""]');
    if (!viewport) return;

    const measure = () => {
      const vpRect = viewport.getBoundingClientRect();
      const heroRect = hero.getBoundingClientRect();
      // Compute the sprite's resting (untranslated) bottom inside the centered hero.
      const spriteHeight = spriteWrap.offsetHeight;
      const heroTop = heroRect.top;
      const spriteBottomAtRest =
        heroTop + spriteWrap.offsetTop + spriteHeight;
      const overhang = Math.round(spriteHeight * PERCH_OVERHANG_RATIO);
      const delta = Math.max(0, vpRect.bottom - spriteBottomAtRest + overhang);
      setPerchOffsetY(Math.round(delta));
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(spriteWrap);
    return () => observer.disconnect();
  }, [isPerched, settings.mascotSize, mascot?.id]);

  if (!settings.showOnNewThread || !mascot) return null;

  const label = modelLabel(
    effectiveSelection.model,
    effectiveSelection.reasoningLevel,
    mascot.id,
    (level) => translateDepth(level, t),
  );
  const moverStyle: CSSProperties = {
    transform: isPerched ? `translateY(${perchOffsetY}px)` : "translateY(0px)",
  };
  const spriteMotionClass = !settings.animateWhenRunning
    ? ""
    : isPerched
      ? "mm-sprite-sitting"
      : isHoppingUp
        ? "mm-sprite-hop-up"
        : "mm-sprite-idle";

  return (
    <div
      ref={heroRef}
      data-model-mascot-hero=""
      data-model-mascot-perched={isPerched ? "true" : "false"}
      className="pointer-events-none flex flex-col items-center justify-center pb-1 pt-0 sm:py-6"
    >
      <div
        style={moverStyle}
        className={`mm-hero-mover flex flex-col items-center ${isHoppingUp ? "mm-hero-mover-hopping" : ""}`}
      >
        <div
          ref={spriteWrapRef}
          data-portrait={settings.mascotStyle !== "original" || undefined}
          data-art={settings.mascotStyle === "original" ? mascot.assetId : mascot.id}
          data-pose={isPerched ? "sitting" : "idle"}
          className="mm-enter mm-stage"
          data-awakened={mascot.assetId !== mascot.id || undefined}
        >
          <DepthArt
            effect={depthEffect(mascot, effectiveSelection.reasoningLevel)}
            pluginId={pluginId}
            animate={settings.animateWhenRunning}
          />
          <Lightning
            mascot={mascot}
            style={settings.mascotStyle}
            animate={settings.animateWhenRunning}
          />
          <img
            src={mascotAssetUrl(
              pluginId,
              mascot,
              settings.mascotStyle,
              isPerched ? "sitting" : "idle",
            )}
            alt={mascot.displayName}
            draggable={false}
            className={`mm-sprite object-contain ${
              isPerched
                ? NEW_THREAD_SITTING_SIZE_CLASS[settings.mascotSize]
                : NEW_THREAD_SIZE_CLASS[settings.mascotSize]
            } ${spriteMotionClass}`}
          />
        </div>
        <div
          className={`mt-1 flex max-w-full items-center gap-1.5 text-xs text-muted-foreground transition-opacity duration-300 sm:mt-1.5 ${
            isPerched ? "opacity-0" : "opacity-100"
          }`}
        >
          <span className="max-w-64 truncate font-medium text-foreground/85">
            {label ?? mascot.displayName}
          </span>
        </div>
      </div>
    </div>
  );
}

function useThreadMascotData(
  threadId: string,
  customRules: readonly CustomMappingRule[],
  fallbackToAina: boolean,
) {
  const t = useT();
  const { threads } = experimental_useSidebarThreads();
  const thread = threads.find((entry) => entry.id === threadId);
  const composers = useComposers();
  const threadComposer = composers.find(
    (entry) =>
      entry.scope.kind === "thread" && entry.scope.threadId === threadId,
  );
  const liveModel = threadComposer?.selection?.model ?? null;
  const liveReasoning = threadComposer?.selection?.reasoningLevel ?? null;
  const liveTier = threadComposer?.selection?.serviceTier;
  const composerProviderId = threadComposer?.selection?.providerId ?? null;
  const providerId = composerProviderId ?? thread?.providerId ?? null;
  const hasThreadComposer = Boolean(threadComposer);
  const isArchived = Boolean(thread?.isArchived);

  const [graceElapsedForThreadId, setGraceElapsedForThreadId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (liveModel || isArchived) return;
    const delayMs = hasThreadComposer
      ? EMPTY_MODEL_FALLBACK_GRACE_MS
      : EMPTY_MODEL_FALLBACK_GRACE_MS + 400;
    const timer = window.setTimeout(() => {
      setGraceElapsedForThreadId(threadId);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [hasThreadComposer, isArchived, liveModel, threadId]);

  useEffect(() => {
    if (!liveModel) return;
    mascotSelectionCache.rememberThreadSelection({
      threadId,
      providerId,
      model: liveModel,
      reasoningLevel: liveReasoning,
      serviceTier: liveTier,
    });
    if (
      composerProviderId &&
      thread?.providerId &&
      composerProviderId !== thread.providerId
    ) {
      mascotSelectionCache.rememberNewThreadSelection({
        providerId: composerProviderId,
        model: liveModel,
        reasoningLevel: liveReasoning,
        serviceTier: liveTier,
      });
    }
  }, [
    threadId,
    providerId,
    composerProviderId,
    thread?.providerId,
    liveModel,
    liveReasoning,
    liveTier,
  ]);

  const effectiveSelection = mascotSelectionCache.resolveThreadSelection({
    threadId,
    providerId,
    model: liveModel,
    reasoningLevel: liveReasoning,
    serviceTier: liveTier,
    hasThreadComposer,
    fallbackGraceElapsed: graceElapsedForThreadId === threadId,
    threadCreatedAt: thread?.createdAt ?? null,
    isArchived,
  });

  const { mascot, providerName } = useResolvedMascot({
    serviceTier: effectiveSelection.serviceTier,
    model: effectiveSelection.model,
    providerId,
    customRules,
    fallbackToAina: fallbackToAina && effectiveSelection.allowAinaFallback,
    allowProviderFallback: effectiveSelection.allowProviderFallback,
  });
  const visualState = resolveThreadVisualState(
    thread?.status,
    thread?.runtimeStatus,
    threadComposer?.isRunning ?? false,
  );
  return {
    mascot,
    effect: depthEffect(mascot, effectiveSelection.reasoningLevel),
    label: modelLabel(
      effectiveSelection.model,
      effectiveSelection.reasoningLevel,
      mascot?.id,
      (level) => translateDepth(level, t),
    ),
    providerName,
    visualState,
    threadTitle: thread?.title ?? null,
  };
}

interface MascotThreadHeaderTitleProps {
  readonly threadId: string;
  readonly projectId: string;
  readonly headerStyle?: "bar" | "floating";
  readonly threadTitle?: string;
  readonly isSecondaryPanelOpen?: boolean;
  readonly onToggleSecondaryPanel?: () => void;
}

function ThreadMascotHeaderPill({
  threadId,
  headerStyle,
  threadTitle: propTitle,
  isSecondaryPanelOpen,
  onToggleSecondaryPanel,
}: MascotThreadHeaderTitleProps) {
  const t = useT();
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const { mascot, effect, label, visualState, threadTitle: sidebarTitle } =
    useThreadMascotData(
      threadId,
      settings.customRules,
      settings.useAinaFallback,
    );

  // The browser keeps painting the previous portrait while the next WebP loads.
  // Keep its eye line until the new pose is visible.
  const [loadedPose, setLoadedPose] = useState<MascotState>();
  const resolvedTitle = propTitle || sidebarTitle || "";

  if (!settings.showInThreadHeader || !mascot) {
    if (headerStyle === "floating" && onToggleSecondaryPanel) {
      return (
        <button
          type="button"
          onClick={onToggleSecondaryPanel}
          aria-expanded={isSecondaryPanelOpen}
          className="flex min-w-0 items-center truncate text-sm font-medium text-foreground"
        >
          <span className="truncate">{resolvedTitle}</span>
        </button>
      );
    }
    return <span className="block truncate">{resolvedTitle}</span>;
  }

  const isRunning = visualState === "running";
  const isError = visualState === "error";
  const spriteState: MascotState = isRunning
    ? "working"
    : isError
      ? "error"
      : "idle";
  const title = label ?? mascot.displayName;
  const tooltip = [
    title,
    resolvedTitle && resolvedTitle !== title ? resolvedTitle : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const avatarStyle = {
    "--mm-accent": mascot.accentColor,
  } as CSSProperties;

  if (headerStyle === "floating") {
    const portrait = settings.mascotStyle !== "original";
    const museContent = (
      <>
        <span
          className="mm-portrait"
          data-portrait={portrait || undefined}
          data-mascot={mascot.id}
          data-pose={loadedPose ?? spriteState}
          data-awakened={mascot.assetId !== mascot.id || undefined}
        >
          <DepthArt
            effect={effect}
            pluginId={pluginId}
            animate={settings.animateWhenRunning}
          />
          <Lightning
            mascot={mascot}
            style={settings.mascotStyle}
            animate={settings.animateWhenRunning}
          />
          <span
            className={`mm-floating-chibi mm-floating-chibi-${settings.mascotSize} ${isRunning && settings.animateWhenRunning ? "mm-floating-chibi-running" : ""} ${isError ? "mm-floating-chibi-error" : ""}`}
            style={avatarStyle}
          >
            {isRunning && settings.animateWhenRunning ? (
              <span aria-hidden="true" className="mm-floating-chibi-aura" />
            ) : null}
            <img
              src={mascotAssetUrl(
                pluginId,
                mascot,
                settings.mascotStyle,
                spriteState,
                settings.animateWhenRunning,
              )}
              onLoad={() => setLoadedPose(spriteState)}
              alt={mascot.displayName}
              draggable={false}
              className={`mm-floating-chibi-img object-contain ${poseMotionClass(spriteState, settings.mascotStyle, settings.animateWhenRunning)}`}
            />
          </span>
        </span>
        <span className="mm-floating-label" style={avatarStyle}>
          {isRunning ? (
            <span
              aria-hidden="true"
              style={{ backgroundColor: mascot.accentColor }}
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${settings.animateWhenRunning ? "mm-status-dot" : ""}`}
            />
          ) : isError ? (
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive"
            />
          ) : null}
          <span className="mm-model-name truncate">{title}</span>
        </span>
      </>
    );

    if (onToggleSecondaryPanel) {
      return (
        <button
          type="button"
          onClick={onToggleSecondaryPanel}
          aria-expanded={isSecondaryPanelOpen}
          aria-label={t(isSecondaryPanelOpen ? "close" : "open", { name: title })}
          title={tooltip}
          className="mm-floating-mascot focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {museContent}
        </button>
      );
    }

    return (
      <span title={tooltip} className="mm-floating-mascot">
        {museContent}
      </span>
    );
  }

  const content = (
    <>
      <span
        className={`mm-header-avatar ${isRunning && settings.animateWhenRunning ? "mm-header-avatar-running" : ""} ${isError ? "mm-header-avatar-error" : ""}`}
        style={avatarStyle}
      >
        <img
          src={mascotAssetUrl(pluginId, mascot, settings.mascotStyle, spriteState)}
          alt={mascot.displayName}
          draggable={false}
          className={
            settings.mascotStyle === "original"
              ? "h-full w-full object-cover object-[50%_18%] scale-[1.55]"
              : "h-full w-full object-cover scale-125"
          }
        />
      </span>
      <span className="min-w-0 truncate text-sm font-medium text-foreground">
        {title}
      </span>
      {isRunning ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
          <span
            aria-hidden="true"
            style={{ backgroundColor: mascot.accentColor }}
            className={`h-1.5 w-1.5 rounded-full ${settings.animateWhenRunning ? "mm-status-dot" : ""}`}
          />
          <span className="hidden sm:inline">{t("working")}</span>
        </span>
      ) : isError ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-destructive">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-destructive"
          />
          <span className="hidden sm:inline">{t("error")}</span>
        </span>
      ) : null}
    </>
  );

  if (onToggleSecondaryPanel) {
    return (
      <button
        type="button"
        onClick={onToggleSecondaryPanel}
        aria-expanded={isSecondaryPanelOpen}
        aria-label={t(isSecondaryPanelOpen ? "close" : "open", { name: title })}
        title={tooltip}
        className="mm-header-pill inline-flex min-w-0 max-w-full items-center gap-2 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {content}
      </button>
    );
  }

  return (
    <span
      title={tooltip}
      className="mm-header-pill inline-flex min-w-0 max-w-full items-center gap-2"
    >
      {content}
    </span>
  );
}

function MascotInfoSectionBody({
  mascot,
  effect,
  pluginId,
  detailText,
  visualState,
  settings,
}: {
  mascot: MascotDefinition;
  effect: DepthEffect;
  pluginId: string;
  detailText: string;
  visualState: ThreadVisualState;
  settings: MascotSettings;
}) {
  return (
    <InfoSection
      label={mascot.displayName}
      trailing={
        <StatusPill
          visualState={visualState}
          animate={settings.animateWhenRunning}
          accentColor={mascot.accentColor}
        />
      }
    >
      <div className="flex flex-col items-center px-2 pb-1.5 pt-1">
        <MascotFigure
          style={settings.mascotStyle}
          effect={effect}
          mascot={mascot}
          pluginId={pluginId}
          sizeClass={CARD_SIZE_CLASS[settings.mascotSize]}
          visualState={visualState}
          animate={settings.animateWhenRunning}
        />
        <span
          className="mt-1 max-w-full truncate text-[11px] text-muted-foreground"
          title={detailText}
        >
          {detailText}
        </span>
      </div>
    </InfoSection>
  );
}

function ThreadMascotCardSection({
  threadId,
}: ExperimentalThreadContextCardProps) {
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const { mascot, effect, label, providerName, visualState } = useThreadMascotData(
    threadId,
    settings.customRules,
    settings.useAinaFallback,
  );

  if (!settings.showInThreadCard || !mascot) return null;

  return (
    <MascotInfoSectionBody
      effect={effect}
      mascot={mascot}
      pluginId={pluginId}
      detailText={label || providerName || mascot.subtitle}
      visualState={visualState}
      settings={settings}
    />
  );
}

function ThreadMascotInfoDrawerSection({
  threadId,
}: ExperimentalThreadContextCardProps) {
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const { mascot, effect, label, providerName, visualState } = useThreadMascotData(
    threadId,
    settings.customRules,
    settings.useAinaFallback,
  );

  if ((!settings.showInThreadHeader && !settings.showInThreadCard) || !mascot) {
    return null;
  }

  return (
    <MascotInfoSectionBody
      effect={effect}
      mascot={mascot}
      pluginId={pluginId}
      detailText={label || providerName || mascot.subtitle}
      visualState={visualState}
      settings={settings}
    />
  );
}

function ThreadMascotRailItem({
  threadId,
  visible,
}: ExperimentalThreadRailProps) {
  const t = useT();
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const { mascot, effect, label, visualState } = useThreadMascotData(
    threadId,
    settings.customRules,
    settings.useAinaFallback,
  );

  if (!visible || !settings.showInThreadRail || !mascot) return null;

  return (
    <div
      className="flex flex-col items-center gap-1 pt-2"
      title={`${label ?? mascot.displayName}${visualState === "running" ? " · " + t("working") : ""}`}
    >
      <MascotFigure
        style={settings.mascotStyle}
        effect={effect}
        mascot={mascot}
        pluginId={pluginId}
        sizeClass={RAIL_SIZE_CLASS[settings.mascotSize]}
        visualState={visualState}
        animate={settings.animateWhenRunning}
        compactIndicators
      />
    </div>
  );
}

function MascotSettingsPreview(_props: PluginSettingsSectionProps) {
  const t = useT();
  const settings = useMascotSettings();
  const pluginId = experimental_usePluginId();
  const [probe, setProbe] = useState("");
  const [selectedState, setSelectedState] = useState<MascotState>("idle");
  const states =
    settings.mascotStyle === "original" ? MASCOT_STATES : PORTRAIT_STATES;
  const previewState = states.find((state) => state === selectedState) ?? "idle";
  const matched = useMemo(() => {
    const trimmed = probe.trim();
    if (!trimmed) return null;
    return resolveMascot(
      { model: trimmed, providerId: trimmed },
      settings.customRules,
      { fallbackToAina: settings.useAinaFallback },
    );
  }, [probe, settings.customRules, settings.useAinaFallback]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium">{t("gallery")}</h3>
        <p className="text-xs text-muted-foreground">{t("description")}</p>
      </div>
      <div className="rounded-lg border border-border bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-foreground">
              {t("help")}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("instructions")}{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                acp-codebuddy = glm
              </code>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={probe}
            onChange={(event) => setProbe(event.target.value)}
            placeholder={t("probe")}
            className="mm-probe h-9 min-w-0 flex-1 basis-52 rounded-md border border-border bg-background px-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {probe.trim() ? (
            <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs">
              {matched ? (
                <>
                  <img
                    src={mascotAssetUrl(
                      pluginId,
                      matched,
                      settings.mascotStyle,
                      previewState,
                    )}
                    alt={matched.displayName}
                    className="h-6 w-6 object-contain"
                  />
                  <span className="font-medium text-foreground">
                    {matched.displayName}
                  </span>
                  <span className="text-muted-foreground">({matched.id})</span>
                </>
              ) : (
                <span className="text-muted-foreground">{t("missing")}</span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t("preview", { count: MASCOT_CATALOG.length })}
        </span>
        <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
          {states.map((stateKey) => (
            <button
              key={stateKey}
              type="button"
              aria-pressed={previewState === stateKey}
              onClick={() => setSelectedState(stateKey)}
              className={`rounded px-2.5 py-1 text-xs transition-colors ${
                previewState === stateKey
                  ? "bg-background font-medium text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(stateKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {MASCOT_CATALOG.map((mascot) => (
          <div
            key={mascot.id}
            className="flex flex-col items-center rounded-lg border border-border bg-card p-3 text-center"
          >
            <img
              src={mascotAssetUrl(
                pluginId,
                mascot,
                settings.mascotStyle,
                previewState,
                settings.animateWhenRunning,
              )}
              alt={`${mascot.displayName} (${t(previewState)})`}
              draggable={false}
              className={`mm-sprite h-24 w-24 object-contain ${poseMotionClass(previewState, settings.mascotStyle, settings.animateWhenRunning)}`}
            />
            <div className="mt-1.5 text-xs font-medium text-foreground">
              {mascot.displayName}
            </div>
            <div className="text-[11px] text-muted-foreground">
              ID: <code className="rounded bg-muted px-1">{mascot.id}</code>
            </div>
            <div
              className="mt-1 line-clamp-2 text-[10px] text-muted-foreground/80"
              title={mascot.defaultKeywords.join(", ")}
            >
              {mascot.defaultKeywords.slice(0, 4).join(" · ")}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const HOMEPAGE_SLOT_ID = "mascot-hero";

export default definePluginApp((app) => {
  app.contentScripts.register({
    id: "mascot-homepage-layout",
    mount({ pluginId }) {
      const anchor = `plugin-homepage:${pluginId}:${HOMEPAGE_SLOT_ID}`;
      const escapedAnchor = anchor.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
      const sectionSelector = `section[id="${escapedAnchor}"]`;
      const style = document.createElement("style");
      style.dataset.modelMascotHomepage = "";
      style.textContent = `
${sectionSelector} > h2 {
  display: none;
}
${sectionSelector}:not(:has([data-model-mascot-hero])) {
  display: none;
}
[data-testid="root-compose-compact-home"] > [data-page-scroll-viewport=""]:has([data-model-mascot-perched="true"]) {
  overflow: visible;
  position: relative;
  z-index: 2;
}
[data-testid="root-compose-compact-home"] > [data-page-scroll-viewport=""] > [data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child) {
  margin-top: 0;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
/* The host spacer budgets for recents, not the absolutely positioned hero.
   Leave the largest sprite, its label and the top of the arc in view. */
[data-testid="root-compose-compact-scroll-content"]:has([data-model-mascot-hero]) {
  --mm-home-gap: clamp(1rem, min(11vh, 50vh - 19rem), 5.75rem);
  --mm-home-height: 11rem;
}
@media (min-width: 640px) {
  [data-testid="root-compose-compact-scroll-content"]:has([data-model-mascot-hero]) {
    --mm-home-height: 20rem;
  }
}
[data-testid="root-compose-compact-leading-spacer"]:has(+ div > [data-testid="plugin-homepage-sections"] > ${sectionSelector}:only-child [data-model-mascot-hero]) {
  min-height: calc(var(--mm-home-height) + var(--mm-home-gap));
}
[data-testid="root-compose-compact-scroll-content"] > div:has(> [data-testid="plugin-homepage-sections"]) {
  position: relative;
}
[data-testid="root-compose-compact-scroll-content"] [data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child) {
  position: absolute;
  bottom: 100%;
  left: 0;
  right: 0;
  min-height: auto;
  margin-top: 0;
  margin-bottom: 0;
  padding-bottom: var(--mm-home-gap);
}
[data-testid="plugin-homepage-sections"]:has(> ${sectionSelector}:only-child:not(:has([data-model-mascot-hero]))) {
  display: none;
}
`.trim();
      document.head.appendChild(style);
      return () => style.remove();
    },
  });

  app.slots.homepageSection({
    id: HOMEPAGE_SLOT_ID,
    title: slotText("home"),
    component: NewThreadMascotHero,
  });

  const extendedSlots = app.slots as unknown as {
    experimental_threadHeaderTitle?: (registration: {
      id: string;
      component: ComponentType<MascotThreadHeaderTitleProps>;
    }) => void;
    experimental_threadInfoSection?: (registration: {
      id: string;
      title: string;
      group: string;
      order?: number;
      component: ComponentType<ExperimentalThreadContextCardProps>;
    }) => void;
  };

  extendedSlots.experimental_threadHeaderTitle?.({
    id: "mascot-header-pill",
    component: ThreadMascotHeaderPill,
  });

  extendedSlots.experimental_threadInfoSection?.({
    id: "thread-mascot-profile",
    title: slotText("mascot"),
    group: SECTION_GROUPS.related,
    order: 5,
    component: ThreadMascotInfoDrawerSection,
  });

  app.slots.experimental_threadContextItem({
    id: "thread-mascot",
    title: slotText("mascot"),
    group: SECTION_GROUPS.related,
    order: 90,
    card: {
      section: ThreadMascotCardSection,
    },
  });

  app.slots.experimental_threadRail({
    id: "mascot-rail",
    order: 90,
    component: ThreadMascotRailItem,
  });

  app.slots.settingsSection({
    id: "mascot-gallery",
    component: MascotSettingsPreview,
  });
});
