import { useEffect, useMemo, useState } from "react";
import { useSettings } from "@get-bb/plugin-sdk/app";
import {
  DAILY_ROTATION_STYLES,
  isDailyStyleSetting,
  localDateKey,
  msUntilNextLocalMidnight,
  readMascotStyle,
} from "./artwork.js";
import { parseCustomMappings } from "./mascots.js";
import {
  BB_THREAD_LIST_REDUCE_MOTION_KEYS,
  DEFAULTS,
  MASCOT_SIZES,
  parseBbReduceMotionChoice,
  resolveShouldAnimateMascot,
} from "./settings.js";

export type MascotSettings = ReturnType<typeof useMascotSettings>;

const DAILY_OVERRIDE_KEY = "bb.model-mascot.dailyOverride";
const DAILY_CHANGE_EVENT = "bb-model-mascot-daily-change";

function readDailyOffsetForDate(dateKey: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(DAILY_OVERRIDE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: unknown; offset?: unknown };
    if (parsed.date !== dateKey || typeof parsed.offset !== "number" || !Number.isFinite(parsed.offset)) {
      return 0;
    }
    return Math.trunc(parsed.offset);
  } catch {
    return 0;
  }
}

export function cycleTodayDailyStyle(): void {
  if (typeof window === "undefined") return;
  const dateKey = localDateKey();
  const count = DAILY_ROTATION_STYLES.length;
  const nextOffset = (readDailyOffsetForDate(dateKey) + 1) % count;
  try {
    window.localStorage.setItem(
      DAILY_OVERRIDE_KEY,
      JSON.stringify({ date: dateKey, offset: nextOffset }),
    );
  } catch {
    return;
  }
  window.dispatchEvent(new Event(DAILY_CHANGE_EVENT));
}

function useDailyRotationState(enabled: boolean): { readonly dateKey: string; readonly offset: number } {
  const [state, setState] = useState(() => {
    const dateKey = localDateKey();
    return { dateKey, offset: readDailyOffsetForDate(dateKey) };
  });

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    let timerId: number | undefined;
    const sync = () => {
      const dateKey = localDateKey();
      const offset = readDailyOffsetForDate(dateKey);
      setState((prev) =>
        prev.dateKey === dateKey && prev.offset === offset ? prev : { dateKey, offset },
      );
    };
    const scheduleMidnight = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        sync();
        scheduleMidnight();
      }, msUntilNextLocalMidnight());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === DAILY_OVERRIDE_KEY) sync();
    };
    sync();
    scheduleMidnight();
    window.addEventListener("storage", onStorage);
    window.addEventListener(DAILY_CHANGE_EVENT, sync);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(DAILY_CHANGE_EVENT, sync);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [enabled]);

  return state;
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

export function useMediaMatches(query: string): boolean {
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
  const [choice, setChoice] = useState<boolean | null>(() => readBbReduceMotionFromStorage());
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
        (BB_THREAD_LIST_REDUCE_MOTION_KEYS as readonly string[]).includes(event.key)
      ) {
        sync();
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    const observer =
      typeof MutationObserver !== "undefined" && document.head ? new MutationObserver(sync) : null;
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
    typeof document !== "undefined" ? document.visibilityState === "hidden" : false,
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

export function useMascotSettings() {
  const { values } = useSettings();
  const prefersReducedMotion = useMediaMatches(REDUCED_MOTION_QUERY);
  const isCoarsePointer = useMediaMatches(COARSE_POINTER_QUERY);
  const bbReduceMotionChoice = useBbReduceMotionChoice();
  const documentHidden = useDocumentHidden();
  const safeValues = values ?? {};
  const isDailyStyle = isDailyStyleSetting(safeValues.mascotStyle);
  const daily = useDailyRotationState(isDailyStyle);
  const rawMappings =
    typeof safeValues.customMappings === "string"
      ? safeValues.customMappings
      : DEFAULTS.customMappings;
  const parsed = useMemo(() => parseCustomMappings(rawMappings), [rawMappings]);
  return {
    showOnNewThread: readBoolean(safeValues.showOnNewThread, DEFAULTS.showOnNewThread),
    showInThreadHeader: readBoolean(safeValues.showInThreadHeader, DEFAULTS.showInThreadHeader),
    showInThreadCard: readBoolean(safeValues.showInThreadCard, DEFAULTS.showInThreadCard),
    showInThreadRail: readBoolean(safeValues.showInThreadRail, DEFAULTS.showInThreadRail),
    useAinaFallback: readBoolean(safeValues.useAinaFallback, DEFAULTS.useAinaFallback),
    animateWhenRunning: resolveShouldAnimateMascot({
      pluginAnimateEnabled: readBoolean(safeValues.animateWhenRunning, DEFAULTS.animateWhenRunning),
      systemPrefersReducedMotion: prefersReducedMotion,
      bbReduceMotionChoice,
      isCoarsePointer,
      documentHidden,
    }),
    isDailyStyle,
    mascotStyle: readMascotStyle(safeValues.mascotStyle, {
      dateKey: daily.dateKey,
      dailyOffset: daily.offset,
    }),
    mascotSize: MASCOT_SIZES.find((size) => size === safeValues.mascotSize) ?? DEFAULTS.mascotSize,
    perchEasterEggChance: readPercentage(
      safeValues.perchEasterEggChance,
      DEFAULTS.perchEasterEggChance,
    ),
    customRules: parsed.rules,
  };
}
