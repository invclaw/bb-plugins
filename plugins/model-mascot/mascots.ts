export const MASCOT_IDS = [
  "claude",
  "gpt",
  "gemini",
  "deepseek",
  "qwen",
  "kimi",
  "glm",
  "grok",
  "aina",
] as const;

export type MascotId = (typeof MASCOT_IDS)[number];

const FAST_IDS = ["gpt", "claude"] as const;
type AssetId = MascotId | `${(typeof FAST_IDS)[number]}-fast`;

export interface MascotDefinition {
  readonly id: MascotId;
  readonly displayName: string;
  readonly subtitle: string;
  readonly accentColor: string;
  readonly assetId: AssetId;
  readonly hasSittingSprite?: boolean;
  readonly workingSpriteFrames?: number;
  readonly defaultKeywords: readonly string[];
}

export const MASCOT_CATALOG: readonly MascotDefinition[] = [
  {
    id: "claude",
    displayName: "Claude",
    subtitle: "Anthropic",
    accentColor: "#D97742",
    assetId: "claude",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["claude", "anthropic", "sonnet", "opus", "haiku"],
  },
  {
    id: "gpt",
    displayName: "ChatGPT",
    subtitle: "OpenAI",
    accentColor: "#8AA4C8",
    assetId: "gpt",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["gpt", "chatgpt", "openai", "codex", "o1", "o3", "o4"],
  },
  {
    id: "gemini",
    displayName: "Gemini",
    subtitle: "Google",
    accentColor: "#8B5CF6",
    assetId: "gemini",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: [
      "gemini",
      "google",
      "antigravity",
      "acp-agy",
      "neon",
      "helium",
      "carbon",
      "hydrogen",
      "argon",
      "gemma",
    ],
  },
  {
    id: "deepseek",
    displayName: "DeepSeek",
    subtitle: "DeepSeek",
    accentColor: "#3B82F6",
    assetId: "deepseek",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["deepseek", "acp-dsh", "dsh"],
  },
  {
    id: "qwen",
    displayName: "Qwen",
    subtitle: "Alibaba Cloud",
    accentColor: "#7C6AF2",
    assetId: "qwen",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["qwen", "qwq", "tongyi"],
  },
  {
    id: "kimi",
    displayName: "Kimi",
    subtitle: "Moonshot AI",
    accentColor: "#4F6BED",
    assetId: "kimi",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["kimi", "moonshot"],
  },
  {
    id: "glm",
    displayName: "Z.ai",
    subtitle: "GLM",
    accentColor: "#64748B",
    assetId: "glm",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["glm", "zhipu", "chatglm", "z.ai", "zai"],
  },
  {
    id: "grok",
    displayName: "Grok",
    subtitle: "xAI",
    accentColor: "#DC2626",
    assetId: "grok",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["grok", "xai", "acp-grok"],
  },
  {
    id: "aina",
    displayName: "Aina",
    subtitle: "Aina Original",
    accentColor: "#6D7CFF",
    assetId: "aina",
    hasSittingSprite: true,
    workingSpriteFrames: 4,
    defaultKeywords: ["aina"],
  },
];

export const MASCOT_BY_ID: Readonly<Record<MascotId, MascotDefinition>> =
  Object.fromEntries(MASCOT_CATALOG.map((item) => [item.id, item])) as Record<
    MascotId,
    MascotDefinition
  >;

export const FAST_MASCOTS = FAST_IDS.map(
  (id): MascotDefinition => ({
    ...MASCOT_BY_ID[id],
    assetId: `${id}-fast`,
    workingSpriteFrames: 2,
  }),
);

export function mascotForTier(
  mascot: MascotDefinition | null,
  serviceTier: string | undefined,
): MascotDefinition | null {
  if (!mascot || (serviceTier !== "fast" && serviceTier !== "ultrafast")) {
    return mascot;
  }
  return FAST_MASCOTS.find((variant) => variant.id === mascot.id) ?? mascot;
}

export const DEPTH_ART = {
  ultra: "gpt-companion.webp",
  persistent: "gpt-halo.webp",
} as const;

export type DepthEffect = keyof typeof DEPTH_ART | null;

export function depthEffect(
  mascot: MascotDefinition | null,
  level: string | null,
): DepthEffect {
  if (mascot?.id !== "gpt") return null;
  return level === "ultra" || level === "persistent" ? level : null;
}

export const MASCOT_SIZES = ["compact", "medium", "large"] as const;
export type MascotSize = (typeof MASCOT_SIZES)[number];

export const PORTRAIT_STYLES = ["manga", "chibi", "tarot", "neo-chinese", "retro-cel"] as const;
export type MascotStyle = "original" | (typeof PORTRAIT_STYLES)[number];

export function readMascotStyle(value: unknown): MascotStyle {
  return PORTRAIT_STYLES.find((style) => style === value) ?? "original";
}

export const PORTRAIT_STATES = ["idle", "working", "error"] as const;
export const MASCOT_STATES = [...PORTRAIT_STATES, "sitting"] as const;
export type MascotState = (typeof MASCOT_STATES)[number];
export type ThreadPose = (typeof PORTRAIT_STATES)[number];

// The gallery lists the style's poses. An individual character can have fewer.
export function mascotPoses(
  style: MascotStyle,
  mascot?: MascotDefinition,
): readonly MascotState[] {
  return style === "original" && (!mascot || mascot.hasSittingSprite)
    ? MASCOT_STATES
    : PORTRAIT_STATES;
}

export function resolveThreadPose(
  status: string | undefined,
  runtimeStatus: string | undefined,
  isComposerRunning: boolean,
): ThreadPose {
  const busy = (value: string | undefined) => value === "active" || value === "starting";
  if (isComposerRunning || busy(status) || busy(runtimeStatus) || runtimeStatus === "provisioning") {
    return "working";
  }
  return status === "error" || runtimeStatus === "error" ? "error" : "idle";
}

export function mascotAssetFile(id: AssetId, state: MascotState = "idle"): string {
  return state === "idle" ? `${id}.webp` : `${id}-${state}.webp`;
}

export function mascotWorkingSheetFile(id: AssetId): string {
  return `${id}-working-anim.webp`;
}

export function mascotImageFile(
  mascot: MascotDefinition,
  style: MascotStyle,
  state: MascotState,
  animate: boolean,
): string {
  const pose = mascotPoses(style, mascot).includes(state) ? state : "idle";
  if (style !== "original") {
    return `${style}-${mascotAssetFile(mascot.id, pose)}`;
  }
  return pose === "working" && animate && (mascot.workingSpriteFrames ?? 0) > 1
    ? mascotWorkingSheetFile(mascot.assetId)
    : mascotAssetFile(mascot.assetId, pose);
}

export const BB_THREAD_LIST_REDUCE_MOTION_KEYS = [
  "bb.thread-list.reduceMotion",
  "bb.thread-list-extras.reduceMotion",
] as const;

export function parseBbReduceMotionChoice(
  raw: string | null | undefined,
): boolean | null {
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
    args.bbReduceMotionChoice !== null
      ? args.bbReduceMotionChoice
      : args.isCoarsePointer;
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

export interface CustomMappingRule {
  readonly pattern: string;
  readonly mascotId: MascotId;
}

export interface ParsedCustomMappings {
  readonly rules: readonly CustomMappingRule[];
  readonly errors: readonly string[];
}

const MASCOT_ALIASES: Readonly<Record<string, MascotId>> = {
  claude: "claude",
  anthropic: "claude",
  gpt: "gpt",
  chatgpt: "gpt",
  openai: "gpt",
  codex: "gpt",
  gemini: "gemini",
  google: "gemini",
  deepseek: "deepseek",
  qwen: "qwen",
  kimi: "kimi",
  moonshot: "kimi",
  glm: "glm",
  zai: "glm",
  "z.ai": "glm",
  zhipu: "glm",
  grok: "grok",
  xai: "grok",
  aina: "aina",
};

export function normalizeMascotId(raw: string): MascotId | null {
  const key = raw.trim().toLowerCase();
  return MASCOT_ALIASES[key] ?? null;
}

/**
 * Parse multiline custom mapping text.
 * Each non-empty, non-comment (`#`) line uses `pattern = mascotId` (or `pattern: mascotId`).
 */
export function parseCustomMappings(input: string): ParsedCustomMappings {
  const rules: CustomMappingRule[] = [];
  const errors: string[] = [];
  const lines = input.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index]!.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^(.+?)\s*[=:]\s*([^\s#]+)$/);
    if (!match) {
      errors.push(
        `Line ${index + 1}: expected "pattern = mascot" (e.g. "my-model = claude").`,
      );
      continue;
    }
    const pattern = match[1]!.trim().toLowerCase();
    const rawTarget = match[2]!.trim();
    if (!pattern) {
      errors.push(`Line ${index + 1}: pattern cannot be empty.`);
      continue;
    }
    const mascotId = normalizeMascotId(rawTarget);
    if (!mascotId) {
      errors.push(
        `Line ${index + 1}: unknown mascot "${rawTarget}". Valid: ${MASCOT_IDS.join(", ")}.`,
      );
      continue;
    }
    rules.push({ pattern, mascotId });
  }
  return { rules, errors };
}

interface MatcherRule {
  readonly mascotId: MascotId;
  readonly pattern: RegExp;
}

const MODEL_MATCHERS: readonly MatcherRule[] = [
  { mascotId: "claude", pattern: /(?:^|[^a-z])(claude|anthropic|sonnet|opus|haiku)(?:[^a-z]|$)/i },
  { mascotId: "gemini", pattern: /(?:^|[^a-z])(gemini|gemma|neon|helium|carbon|hydrogen|argon)(?:[^a-z]|$)/i },
  { mascotId: "deepseek", pattern: /(?:^|[^a-z])(deepseek|dsh)(?:[^a-z]|$)/i },
  { mascotId: "qwen", pattern: /(?:^|[^a-z])(qwen|qwq|tongyi)(?:[^a-z]|$)/i },
  { mascotId: "kimi", pattern: /(?:^|[^a-z])(kimi|moonshot)(?:[^a-z]|$)/i },
  { mascotId: "glm", pattern: /(?:^|[^a-z])(glm|chatglm|zhipu|zai)(?:[^a-z]|$)|z\.ai/i },
  { mascotId: "grok", pattern: /(?:^|[^a-z])(grok|xai)(?:[^a-z]|$)/i },
  {
    mascotId: "gpt",
    pattern:
      /(?:^|[^a-z])(gpt|chatgpt|openai|codex)(?:[^a-z]|$)|(?:^|[^a-z0-9])o[134](?:[^a-z0-9]|$)/i,
  },
  { mascotId: "aina", pattern: /(?:^|[^a-z])aina(?:[^a-z]|$)/i },
];

const PROVIDER_MATCHERS: readonly MatcherRule[] = [
  { mascotId: "claude", pattern: /(?:^|[^a-z])(claude|anthropic)(?:[^a-z]|$)/i },
  { mascotId: "gpt", pattern: /(?:^|[^a-z])(codex|openai|chatgpt|gpt)(?:[^a-z]|$)/i },
  { mascotId: "gemini", pattern: /(?:^|[^a-z])(agy|antigravity|gemini|google)(?:[^a-z]|$)/i },
  { mascotId: "deepseek", pattern: /(?:^|[^a-z])(deepseek|dsh)(?:[^a-z]|$)/i },
  { mascotId: "qwen", pattern: /(?:^|[^a-z])(qwen|tongyi)(?:[^a-z]|$)/i },
  { mascotId: "kimi", pattern: /(?:^|[^a-z])(kimi|moonshot)(?:[^a-z]|$)/i },
  { mascotId: "glm", pattern: /(?:^|[^a-z])(glm|zhipu|zai)(?:[^a-z]|$)|z\.ai/i },
  { mascotId: "grok", pattern: /(?:^|[^a-z])(grok|xai)(?:[^a-z]|$)/i },
  { mascotId: "aina", pattern: /(?:^|[^a-z])aina(?:[^a-z]|$)/i },
];

export interface MascotMatchInput {
  readonly model?: string | null;
  readonly providerId?: string | null;
  readonly providerDisplayName?: string | null;
  readonly providerFamily?: string | null;
}

function matchCustom(
  haystacks: readonly string[],
  rules: readonly CustomMappingRule[],
): MascotId | null {
  for (const haystack of haystacks) {
    const normalized = haystack.trim().toLowerCase();
    if (!normalized) continue;
    for (const rule of rules) {
      if (normalized.includes(rule.pattern)) {
        return rule.mascotId;
      }
    }
  }
  return null;
}

function matchRegexes(
  haystacks: readonly string[],
  matchers: readonly MatcherRule[],
): MascotId | null {
  for (const haystack of haystacks) {
    const normalized = haystack.trim();
    if (!normalized) continue;
    for (const matcher of matchers) {
      if (matcher.pattern.test(normalized)) {
        return matcher.mascotId;
      }
    }
  }
  return null;
}

export interface ResolveMascotOptions {
  readonly fallbackToAina?: boolean;
  readonly allowProviderFallback?: boolean;
}

/**
 * Resolve which mascot corresponds to a selected or active model/provider.
 * Priority:
 *   1. User custom rules against model, then provider metadata (when provider fallback is allowed)
 *   2. Built-in model name keywords (important for multi-model providers like Antigravity/Cursor/Pi)
 *   3. Built-in provider id / displayName / family fallback (when provider fallback is allowed)
 *   4. Original Aina mascot fallback when enabled and a model/provider is present
 */
export function resolveMascot(
  input: MascotMatchInput,
  customRules: readonly CustomMappingRule[] = [],
  options: ResolveMascotOptions = {},
): MascotDefinition | null {
  const allowProviderFallback = options.allowProviderFallback !== false;
  const modelCandidates = [input.model ?? ""].filter(Boolean);
  const providerCandidates = [
    input.providerId ?? "",
    input.providerDisplayName ?? "",
    input.providerFamily ?? "",
  ].filter(Boolean);

  if (customRules.length > 0) {
    const customHit = matchCustom(
      allowProviderFallback
        ? [...modelCandidates, ...providerCandidates]
        : modelCandidates,
      customRules,
    );
    if (customHit) return MASCOT_BY_ID[customHit];
  }

  const modelHit = matchRegexes(modelCandidates, MODEL_MATCHERS);
  if (modelHit) return MASCOT_BY_ID[modelHit];

  if (allowProviderFallback) {
    const providerHit = matchRegexes(providerCandidates, PROVIDER_MATCHERS);
    if (providerHit) return MASCOT_BY_ID[providerHit];
  }

  if (
    options.fallbackToAina &&
    (modelCandidates.length > 0 || providerCandidates.length > 0)
  ) {
    return MASCOT_BY_ID.aina;
  }

  return null;
}
