export const MASCOT_SIZES = ["compact", "medium", "large"] as const;
export type MascotSize = (typeof MASCOT_SIZES)[number];

export const DEFAULTS = {
  showOnNewThread: true,
  showInThreadHeader: true,
  showInThreadCard: false,
  showInThreadRail: false,
  useAinaFallback: true,
  animateWhenRunning: true,
  mascotSize: "medium",
  perchEasterEggChance: 15,
  customMappings: "",
} as const;

export const BB_THREAD_LIST_REDUCE_MOTION_KEYS = [
  "bb.thread-list.reduceMotion",
  "bb.thread-list-extras.reduceMotion",
] as const;

export function parseBbReduceMotionChoice(raw: string | null | undefined): boolean | null {
  if (raw === "true") return true;
  if (raw === "false") return false;
  return null;
}

export function resolveShouldAnimateMascot(args: {
  readonly pluginAnimateEnabled: boolean;
  readonly systemPrefersReducedMotion: boolean;
  readonly bbReduceMotionChoice: boolean | null;
  readonly isCoarsePointer: boolean;
  readonly documentHidden?: boolean;
}): boolean {
  if (!args.pluginAnimateEnabled) return false;
  if (args.documentHidden) return false;
  if (args.systemPrefersReducedMotion) return false;
  const bbReduced =
    args.bbReduceMotionChoice !== null ? args.bbReduceMotionChoice : args.isCoarsePointer;
  return !bbReduced;
}

export function shouldTriggerPerchEasterEgg(
  chancePercent: number,
  randomValue: number = Math.random(),
): boolean {
  if (!Number.isFinite(chancePercent) || chancePercent <= 0) return false;
  if (chancePercent >= 100) return true;
  return randomValue * 100 < chancePercent;
}
