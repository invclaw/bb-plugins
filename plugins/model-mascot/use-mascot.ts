import { useEffect, useMemo, useState } from "react";
import {
  experimental_usePluginId,
  experimental_useProviders,
  experimental_useSidebarThreads,
  useComposer,
  useComposers,
} from "@get-bb/plugin-sdk/app";
import { depthEffect, resolveThreadStatus } from "./artwork.js";
import { useT, translateDepth } from "./i18n.js";
import { resolveMascot } from "./mascots.js";
import { modelLabel } from "./model-label.js";
import {
  EMPTY_MODEL_FALLBACK_GRACE_MS,
  mascotSelectionCache,
  type ResolvedSelection,
} from "./selection-cache.js";
import { useMascotSettings, type MascotSettings } from "./use-mascot-settings.js";

// Home and thread slots receive different composer snapshots. Resolve identity,
// label and both mode cues together once the cache has filled any gaps.
function useSelectedMascot(
  settings: MascotSettings,
  providerId: string | null,
  selection: ResolvedSelection,
) {
  const pluginId = experimental_usePluginId();
  const t = useT();
  const { providers } = experimental_useProviders();
  const provider = providerId ? providers.find((item) => item.id === providerId) : undefined;
  const { model, reasoningLevel, serviceTier, allowProviderFallback, allowAinaFallback } =
    selection;
  const { customRules, useAinaFallback } = settings;
  const mascot = useMemo(
    () =>
      resolveMascot(
        {
          model,
          providerId,
          providerDisplayName: provider?.displayName,
          providerFamily: provider?.family,
        },
        customRules,
        { allowProviderFallback, fallbackToAina: useAinaFallback && allowAinaFallback },
      ),
    [
      model,
      providerId,
      provider?.displayName,
      provider?.family,
      customRules,
      useAinaFallback,
      allowAinaFallback,
      allowProviderFallback,
    ],
  );
  if (!mascot) return null;
  const label = modelLabel(model, reasoningLevel, mascot.id, (level) => translateDepth(level, t));
  return {
    mascot,
    label: label ?? mascot.displayName,
    detail: label || provider?.displayName || providerId || mascot.subtitle,
    effect: depthEffect(mascot, reasoningLevel),
    serviceTier,
    style: settings.mascotStyle,
    size: settings.mascotSize,
    animate: settings.animateWhenRunning,
    pluginId,
  };
}

export type SelectedMascot = NonNullable<ReturnType<typeof useSelectedMascot>>;

export function useNewThreadMascot() {
  const settings = useMascotSettings();
  const composer = useComposer();
  const selection = composer.selection;
  const newThreadProviderId = selection?.providerId ?? null;
  const newThreadLiveModel = selection?.model ?? null;
  const [graceElapsedForProviderId, setGraceElapsedForProviderId] = useState<string | null>(null);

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
      newThreadProviderId !== null && graceElapsedForProviderId === newThreadProviderId,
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
  }, [selection?.providerId, selection?.model, selection?.reasoningLevel, selection?.serviceTier]);

  const selected = useSelectedMascot(settings, newThreadProviderId, effectiveSelection);
  return { selected, settings, hasText: composer.text.length > 0 };
}

export function useThreadMascot(threadId: string) {
  const settings = useMascotSettings();
  const { threads } = experimental_useSidebarThreads();
  const thread = threads.find((entry) => entry.id === threadId);
  const composers = useComposers();
  const threadComposer = composers.find(
    (entry) => entry.scope.kind === "thread" && entry.scope.threadId === threadId,
  );
  const liveModel = threadComposer?.selection?.model ?? null;
  const liveReasoning = threadComposer?.selection?.reasoningLevel ?? null;
  const liveTier = threadComposer?.selection?.serviceTier;
  const composerProviderId = threadComposer?.selection?.providerId ?? null;
  const providerId = composerProviderId ?? thread?.providerId ?? null;
  const hasThreadComposer = Boolean(threadComposer);
  const isArchived = Boolean(thread?.isArchived);

  const [graceElapsedForThreadId, setGraceElapsedForThreadId] = useState<string | null>(null);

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
    if (composerProviderId && thread?.providerId && composerProviderId !== thread.providerId) {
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

  const selected = useSelectedMascot(settings, providerId, effectiveSelection);
  const status = resolveThreadStatus(
    thread?.status,
    thread?.runtimeStatus,
    threadComposer?.isRunning ?? false,
  );
  return { selected, settings, status, threadTitle: thread?.title ?? null };
}
