export const NEW_THREAD_HANDOFF_TTL_MS = 15_000;
export const EMPTY_MODEL_FALLBACK_GRACE_MS = 1_200;
const MAX_CACHED_THREADS = 200;

export interface CachedSelection {
  readonly providerId: string | null;
  readonly model: string;
  readonly reasoningLevel: string | null;
  readonly serviceTier: string | undefined;
}

interface NewThreadCachedSelection {
  readonly model: string;
  readonly reasoningLevel: string | null;
  readonly serviceTier: string | undefined;
  readonly updatedAt: number;
}

export interface ResolvedSelection {
  readonly model: string | null;
  readonly reasoningLevel: string | null;
  readonly serviceTier: string | undefined;
  readonly allowProviderFallback: boolean;
  readonly allowAinaFallback: boolean;
}

function cleanNonEmpty(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isFreshThreadForHandoff(
  threadCreatedAt: number | null | undefined,
  now: number,
): boolean {
  if (threadCreatedAt == null || !Number.isFinite(threadCreatedAt)) {
    return true;
  }
  return Math.abs(now - threadCreatedAt) <= NEW_THREAD_HANDOFF_TTL_MS;
}

export function createSelectionCache() {
  const byThreadId = new Map<string, CachedSelection>();
  const newThreadByProvider = new Map<string, NewThreadCachedSelection>();

  function rememberThreadSelection(args: {
    readonly threadId: string;
    readonly providerId?: string | null;
    readonly model?: string | null;
    readonly reasoningLevel?: string | null;
    readonly serviceTier?: string;
  }): void {
    const model = cleanNonEmpty(args.model);
    if (!model) return;
    const providerId = cleanNonEmpty(args.providerId);
    const reasoningLevel = cleanNonEmpty(args.reasoningLevel);
    const previous = byThreadId.get(args.threadId);
    if (previous) {
      byThreadId.delete(args.threadId);
    }
    byThreadId.set(args.threadId, {
      providerId,
      model,
      reasoningLevel,
      serviceTier:
        args.serviceTier ??
        (previous?.providerId === providerId && previous.model === model
          ? previous.serviceTier
          : undefined),
    });
    if (byThreadId.size > MAX_CACHED_THREADS) {
      const oldestKey = byThreadId.keys().next().value;
      if (oldestKey !== undefined) byThreadId.delete(oldestKey);
    }
  }

  function rememberNewThreadSelection(args: {
    readonly providerId?: string | null;
    readonly model?: string | null;
    readonly reasoningLevel?: string | null;
    readonly serviceTier?: string;
    readonly now?: number;
  }): void {
    const providerId = cleanNonEmpty(args.providerId);
    const model = cleanNonEmpty(args.model);
    if (!providerId || !model) return;
    newThreadByProvider.set(providerId, {
      model,
      reasoningLevel: cleanNonEmpty(args.reasoningLevel),
      serviceTier: args.serviceTier,
      updatedAt: args.now ?? Date.now(),
    });
  }

  function resolveNewThreadSelection(args: {
    readonly providerId?: string | null;
    readonly model?: string | null;
    readonly reasoningLevel?: string | null;
    readonly serviceTier?: string;
    readonly fallbackGraceElapsed?: boolean;
    readonly now?: number;
  }): ResolvedSelection {
    const liveModel = cleanNonEmpty(args.model);
    const liveReasoning = cleanNonEmpty(args.reasoningLevel);
    if (liveModel) {
      return {
        model: liveModel,
        reasoningLevel: liveReasoning,
        serviceTier: args.serviceTier,
        allowProviderFallback: true,
        allowAinaFallback: true,
      };
    }
    const providerId = cleanNonEmpty(args.providerId);
    if (providerId) {
      const cached = newThreadByProvider.get(providerId);
      const now = args.now ?? Date.now();
      if (cached && now - cached.updatedAt <= NEW_THREAD_HANDOFF_TTL_MS) {
        return {
          model: cached.model,
          reasoningLevel: liveReasoning ?? cached.reasoningLevel,
          serviceTier: args.serviceTier ?? cached.serviceTier,
          allowProviderFallback: true,
          allowAinaFallback: true,
        };
      }
    }
    const allowFallback = Boolean(args.fallbackGraceElapsed);
    return {
      model: null,
      reasoningLevel: liveReasoning,
      serviceTier: args.serviceTier,
      allowProviderFallback: allowFallback,
      allowAinaFallback: allowFallback,
    };
  }

  function resolveThreadSelection(args: {
    readonly threadId: string;
    readonly providerId?: string | null;
    readonly model?: string | null;
    readonly reasoningLevel?: string | null;
    readonly serviceTier?: string;
    readonly hasThreadComposer: boolean;
    readonly fallbackGraceElapsed: boolean;
    readonly threadCreatedAt?: number | null;
    readonly isArchived?: boolean;
    readonly now?: number;
  }): ResolvedSelection {
    const liveModel = cleanNonEmpty(args.model);
    const liveReasoning = cleanNonEmpty(args.reasoningLevel);
    const providerId = cleanNonEmpty(args.providerId);
    const cached = byThreadId.get(args.threadId);
    const thread =
      cached &&
      (!providerId || !cached.providerId || cached.providerId === providerId)
        ? cached
        : undefined;
    const draft = providerId ? newThreadByProvider.get(providerId) : undefined;
    const now = args.now ?? Date.now();
    const handoff =
      draft &&
      now - draft.updatedAt <= NEW_THREAD_HANDOFF_TTL_MS &&
      isFreshThreadForHandoff(args.threadCreatedAt, now)
        ? draft
        : undefined;

    // On first send the composer can expose its model before its tier is verified.
    // Match each fallback to that model and never override an explicit "default".
    const fallback = thread ?? handoff;
    const model = liveModel ?? fallback?.model;
    if (model) {
      return {
        model,
        reasoningLevel:
          liveReasoning ??
          (liveModel ? null : (fallback?.reasoningLevel ?? null)),
        serviceTier:
          args.serviceTier ??
          (thread?.model === model ? thread.serviceTier : undefined) ??
          (handoff?.model === model ? handoff.serviceTier : undefined),
        allowProviderFallback: true,
        allowAinaFallback: true,
      };
    }

    const allowFallback =
      Boolean(args.isArchived) || Boolean(args.fallbackGraceElapsed);
    return {
      model: null,
      reasoningLevel: liveReasoning,
      serviceTier: args.serviceTier,
      allowProviderFallback: allowFallback,
      allowAinaFallback: allowFallback,
    };
  }

  return {
    rememberThreadSelection,
    rememberNewThreadSelection,
    resolveNewThreadSelection,
    resolveThreadSelection,
  };
}

export const mascotSelectionCache = createSelectionCache();
