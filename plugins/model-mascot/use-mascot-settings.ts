import { useEffect, useMemo, useState } from "react";
import { useSettings } from "@get-bb/plugin-sdk/app";
import { readMascotStyle } from "./artwork.js";
import { parseCustomMappings } from "./mascots.js";
import {
  BB_THREAD_LIST_REDUCE_MOTION_KEYS,
  DEFAULTS,
  MASCOT_SIZES,
  parseBbReduceMotionChoice,
  resolveShouldAnimateMascot,
} from "./settings.js";

export type MascotSettings = ReturnType<typeof useMascotSettings>;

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
    mascotStyle: readMascotStyle(safeValues.mascotStyle),
    mascotSize: MASCOT_SIZES.find((size) => size === safeValues.mascotSize) ?? DEFAULTS.mascotSize,
    perchEasterEggChance: readPercentage(
      safeValues.perchEasterEggChance,
      DEFAULTS.perchEasterEggChance,
    ),
    customRules: parsed.rules,
  };
}
