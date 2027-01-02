import { MASCOT_CATALOG, type MascotDefinition, type MascotId } from "./mascots.js";

export type ThreadStatus = "idle" | "working" | "error";
export type MascotPose = ThreadStatus | "sitting";

interface ArtStyle {
  readonly id: string;
  readonly label: string;
  readonly errorArt?: readonly MascotId[];
  readonly seatedArt?: readonly MascotId[];
  readonly animatedWork?: readonly MascotId[];
}

// Keep the existing extras opt-in. Adding a character to the catalog should
// only require idle and working images, even in an older style.
const originalCast: readonly MascotId[] = [
  "claude",
  "gpt",
  "gemini",
  "deepseek",
  "qwen",
  "kimi",
  "glm",
  "grok",
  "aina",
];

export const DEFAULT_STYLE = {
  id: "original",
  label: "Original (full body)",
  errorArt: originalCast,
  seatedArt: originalCast,
  animatedWork: originalCast,
} as const satisfies ArtStyle;

export const STYLES = [
  DEFAULT_STYLE,
  { id: "manga", label: "Manga portrait", errorArt: originalCast },
  { id: "chibi", label: "Chibi sticker", errorArt: originalCast },
  { id: "tarot", label: "Tarot medallion", errorArt: originalCast },
  { id: "neo-chinese", label: "Modern Chinese portrait", errorArt: originalCast },
  { id: "retro-cel", label: "Retro cel anime", errorArt: originalCast },
  { id: "vanillaware", label: "Painted storybook" },
  { id: "pixel", label: "Retro pixel portrait" },
] as const satisfies readonly ArtStyle[];

export type MascotStyle = ArtStyle & { readonly id: (typeof STYLES)[number]["id"] };
export type PortraitId = Exclude<MascotStyle["id"], "original">;

export const DAILY_STYLE_ID = "daily" as const;
export const DAILY_STYLE_LABEL = "Daily auto-switch" as const;

export const STYLE_OPTIONS = [...STYLES.map((style) => style.id), DAILY_STYLE_ID] as const;
export const STYLE_OPTION_LABELS: Readonly<Record<(typeof STYLE_OPTIONS)[number], string>> = {
  ...Object.fromEntries(STYLES.map((style) => [style.id, style.label])),
  [DAILY_STYLE_ID]: DAILY_STYLE_LABEL,
} as Record<(typeof STYLE_OPTIONS)[number], string>;

// Curated cycle order so consecutive days contrast cleanly while covering every style once per cycle.
const DAILY_PRIORITY: readonly MascotStyle["id"][] = [
  "vanillaware",
  "pixel",
  "tarot",
  "retro-cel",
  "neo-chinese",
  "manga",
  "original",
  "chibi",
];

const ALL_STYLES: readonly MascotStyle[] = STYLES;

export const DAILY_ROTATION_STYLES: readonly MascotStyle[] = [
  ...DAILY_PRIORITY.flatMap((id) => {
    const found = ALL_STYLES.find((style) => style.id === id);
    return found ? [found] : [];
  }),
  ...ALL_STYLES.filter((style) => !DAILY_PRIORITY.includes(style.id)),
];

export function isDailyStyleSetting(value: unknown): boolean {
  return value === DAILY_STYLE_ID;
}

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function localDayNumber(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
  return Math.max(1_000, next.getTime() - now.getTime());
}

export function resolveDailyStyle(dateKey: string, offset = 0): MascotStyle {
  const count = DAILY_ROTATION_STYLES.length;
  const step = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  const index = (((localDayNumber(dateKey) + step) % count) + count) % count;
  return DAILY_ROTATION_STYLES[index] ?? DEFAULT_STYLE;
}

export function readMascotStyle(
  value: unknown,
  options?: { readonly dateKey?: string; readonly dailyOffset?: number },
): MascotStyle {
  if (value === DAILY_STYLE_ID) {
    return resolveDailyStyle(options?.dateKey ?? localDateKey(), options?.dailyOffset ?? 0);
  }
  return STYLES.find((style) => style.id === value) ?? DEFAULT_STYLE;
}

// Without an id the gallery offers the union of the cast's available poses.
export function mascotPoses(style: ArtStyle, id?: MascotId): readonly MascotPose[] {
  const includes = (ids: readonly MascotId[] = []) =>
    id === undefined ? ids.length > 0 : ids.includes(id);
  const poses: MascotPose[] = ["idle", "working"];
  if (includes(style.errorArt)) poses.push("error");
  if (includes(style.seatedArt)) poses.push("sitting");
  return poses;
}

function fastArtwork(style: ArtStyle, id: MascotId) {
  if (id !== "gpt" && id !== "claude") return null;
  return style.id === "original" ? "sprite" : "accessory";
}

export function mascotImage(
  style: ArtStyle,
  id: MascotId,
  requested: MascotPose,
  { serviceTier, animate }: { serviceTier?: string; animate?: boolean } = {},
) {
  // Status indicators follow the thread. Image alignment follows the actual pose.
  const pose = mascotPoses(style, id).includes(requested) ? requested : "idle";
  const speed =
    serviceTier === "fast" || serviceTier === "ultrafast" ? fastArtwork(style, id) : null;
  const artId = speed === "sprite" ? `${id}-fast` : id;
  const stem = style.id === "original" ? artId : `${style.id}-${id}`;
  const suffix = pose === "idle" ? "" : `-${pose}`;
  const animated = animate && pose === "working" && style.animatedWork?.includes(id);
  return {
    file: `${stem}${suffix}${animated ? "-anim" : ""}.webp`,
    pose,
    artId,
    fast: speed !== null,
    lightning: speed === "accessory",
  };
}

// Register exactly the URLs the renderer can request. Only the original
// full-body sprites have separate files for Fast and a server-side idle fallback.
export function* styleAssets(style: ArtStyle) {
  for (const { id } of MASCOT_CATALOG) {
    const tiers = fastArtwork(style, id) === "sprite" ? ["default", "fast"] : ["default"];
    for (const serviceTier of tiers) {
      const idle = mascotImage(style, id, "idle", { serviceTier }).file;
      for (const pose of mascotPoses(style, id)) {
        const { file } = mascotImage(style, id, pose, { serviceTier });
        const fallback = style.id === "original" && file !== idle ? idle : undefined;
        yield { file, fallback };
      }
      if (style.animatedWork?.includes(id)) {
        const { file } = mascotImage(style, id, "working", { serviceTier, animate: true });
        yield { file, fallback: undefined };
      }
    }
  }
}

export const DEPTH_ART = {
  ultra: "gpt-companion.webp",
  persistent: "gpt-halo.webp",
} as const;

export type DepthEffect = keyof typeof DEPTH_ART | null;

export function depthEffect(mascot: MascotDefinition | null, level: string | null): DepthEffect {
  if (mascot?.id !== "gpt") return null;
  return level === "ultra" || level === "persistent" ? level : null;
}

export function resolveThreadStatus(
  status: string | undefined,
  runtimeStatus: string | undefined,
  isComposerRunning: boolean,
): ThreadStatus {
  const busy = (value: string | undefined) => value === "active" || value === "starting";
  if (
    isComposerRunning ||
    busy(status) ||
    busy(runtimeStatus) ||
    runtimeStatus === "provisioning"
  ) {
    return "working";
  }
  return status === "error" || runtimeStatus === "error" ? "error" : "idle";
}
