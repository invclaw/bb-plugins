import assert from "node:assert/strict";
import test from "node:test";
import { resolveMascot } from "./mascots.js";
import {
  NEW_THREAD_HANDOFF_TTL_MS,
  createSelectionCache,
} from "./selection-cache.js";

test("preserves selected Claude model across Pi new-thread send without flashing Aina", () => {
  const cache = createSelectionCache();
  cache.rememberNewThreadSelection({
    providerId: "pi",
    model: "anthropic/claude-sonnet-4-5",
    reasoningLevel: "high",
    now: 1_000,
  });

  // Immediately after navigating to the newly created Pi thread, the thread
  // composer has not hydrated its model yet.
  const pending = cache.resolveThreadSelection({
    threadId: "thr_new_pi",
    providerId: "pi",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: false,
    fallbackGraceElapsed: false,
    now: 1_250,
  });

  assert.equal(pending.model, "anthropic/claude-sonnet-4-5");
  assert.equal(pending.reasoningLevel, "high");
  assert.equal(
    resolveMascot(
      { providerId: "pi", model: pending.model },
      [],
      { fallbackToAina: pending.allowAinaFallback },
    )?.id,
    "claude",
  );
});

test("keeps a thread's cached model when composer selection momentarily clears mid-send", () => {
  const cache = createSelectionCache();
  cache.rememberThreadSelection({
    threadId: "thr_pi_1",
    providerId: "pi",
    model: "claude-opus-4-6",
    reasoningLevel: "medium",
  });

  const transient = cache.resolveThreadSelection({
    threadId: "thr_pi_1",
    providerId: "pi",
    model: "",
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    now: 50_000,
  });

  assert.equal(transient.model, "claude-opus-4-6");
  assert.equal(transient.reasoningLevel, "medium");
  assert.equal(
    resolveMascot(
      { providerId: "pi", model: transient.model },
      [],
      { fallbackToAina: transient.allowAinaFallback },
    )?.id,
    "claude",
  );

  // Switching the same thread to another provider invalidates the old provider's cache
  // and defers provider fallback until model hydration completes or grace elapses.
  const switchedPending = cache.resolveThreadSelection({
    threadId: "thr_pi_1",
    providerId: "codex",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    now: 50_000,
  });
  assert.equal(switchedPending.model, null);
  assert.equal(switchedPending.allowProviderFallback, false);

  const switchedSettled = cache.resolveThreadSelection({
    threadId: "thr_pi_1",
    providerId: "codex",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: true,
    now: 51_500,
  });
  assert.equal(switchedSettled.allowProviderFallback, true);
  assert.equal(
    resolveMascot(
      { providerId: "codex", model: switchedSettled.model },
      [],
      {
        fallbackToAina: switchedSettled.allowAinaFallback,
        allowProviderFallback: switchedSettled.allowProviderFallback,
      },
    )?.id,
    "gpt",
  );
});

test("covers Cursor SDK, Copilot, and Antigravity generically without provider-specific hardcoding", () => {
  const cache = createSelectionCache();

  // Cursor SDK new-thread send preserves selected Claude model immediately.
  cache.rememberNewThreadSelection({
    providerId: "acp-cursor-sdk",
    model: "claude-4.5-sonnet",
    reasoningLevel: "high",
    now: 100_000,
  });
  const cursorNew = cache.resolveThreadSelection({
    threadId: "thr_cursor_new",
    providerId: "acp-cursor-sdk",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: false,
    fallbackGraceElapsed: false,
    threadCreatedAt: 100_200,
    now: 100_300,
  });
  assert.equal(cursorNew.model, "claude-4.5-sonnet");
  assert.equal(
    resolveMascot(
      { providerId: "acp-cursor-sdk", model: cursorNew.model },
      [],
      {
        fallbackToAina: cursorNew.allowAinaFallback,
        allowProviderFallback: cursorNew.allowProviderFallback,
      },
    )?.id,
    "claude",
  );

  // Clicking an older historical Cursor SDK thread within 15s of New Thread
  // must NOT borrow the New Thread's model even while the handoff cache is fresh.
  const oldCursorThread = cache.resolveThreadSelection({
    threadId: "thr_cursor_old",
    providerId: "acp-cursor-sdk",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    threadCreatedAt: 1_000,
    now: 100_500,
  });
  assert.equal(oldCursorThread.model, null);
  assert.equal(oldCursorThread.allowAinaFallback, false);
  assert.equal(oldCursorThread.allowProviderFallback, false);

  // Cold-opening an Antigravity (acp-agy) thread running Claude must NOT flash
  // Gemini via PROVIDER_MATCHERS before its composer hydrates the live model.
  const agyHydrating = cache.resolveThreadSelection({
    threadId: "thr_agy_claude",
    providerId: "acp-agy",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    threadCreatedAt: 1_000,
    now: 200_000,
  });
  assert.equal(agyHydrating.allowProviderFallback, false);
  assert.equal(
    resolveMascot(
      { providerId: "acp-agy", model: agyHydrating.model },
      [],
      {
        fallbackToAina: agyHydrating.allowAinaFallback,
        allowProviderFallback: agyHydrating.allowProviderFallback,
      },
    ),
    null,
  );

  // Once the real model arrives, Claude resolves immediately.
  const agyHydrated = cache.resolveThreadSelection({
    threadId: "thr_agy_claude",
    providerId: "acp-agy",
    model: "claude-sonnet-4-5",
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    threadCreatedAt: 1_000,
    now: 200_120,
  });
  assert.equal(
    resolveMascot(
      { providerId: "acp-agy", model: agyHydrated.model },
      [],
      {
        fallbackToAina: agyHydrated.allowAinaFallback,
        allowProviderFallback: agyHydrated.allowProviderFallback,
      },
    )?.id,
    "claude",
  );

  // Archived threads have no composer and immediately fall back cleanly.
  const archivedAgy = cache.resolveThreadSelection({
    threadId: "thr_agy_archived",
    providerId: "acp-agy",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: false,
    fallbackGraceElapsed: false,
    isArchived: true,
    now: 200_000,
  });
  assert.equal(archivedAgy.allowProviderFallback, true);
  assert.equal(
    resolveMascot(
      { providerId: "acp-agy", model: archivedAgy.model },
      [],
      {
        fallbackToAina: archivedAgy.allowAinaFallback,
        allowProviderFallback: archivedAgy.allowProviderFallback,
      },
    )?.id,
    "gemini",
  );
});

test("suppresses Aina flash on cold multi-model thread load until hydration grace expires", () => {
  const cache = createSelectionCache();

  // Cold open of an existing Pi thread before its composer hydrates model:
  // do not prematurely fall back to Aina.
  const coldLoading = cache.resolveThreadSelection({
    threadId: "thr_cold_pi",
    providerId: "pi",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    now: 100_000,
  });
  assert.equal(coldLoading.allowAinaFallback, false);
  assert.equal(
    resolveMascot(
      { providerId: "pi", model: coldLoading.model },
      [],
      { fallbackToAina: coldLoading.allowAinaFallback },
    ),
    null,
  );

  // Once the hydration grace expires and a provider still exposes no model,
  // Aina fallback is allowed.
  const afterGrace = cache.resolveThreadSelection({
    threadId: "thr_cold_pi",
    providerId: "pi",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: true,
    now: 101_000,
  });
  assert.equal(afterGrace.allowAinaFallback, true);
  assert.equal(
    resolveMascot(
      { providerId: "pi", model: afterGrace.model },
      [],
      { fallbackToAina: afterGrace.allowAinaFallback },
    )?.id,
    "aina",
  );

  // Once a concrete unrecognized model arrives, Aina shows immediately.
  const unknownModel = cache.resolveThreadSelection({
    threadId: "thr_cold_pi",
    providerId: "pi",
    model: "swe-2-1-medium",
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    now: 100_050,
  });
  assert.equal(unknownModel.allowAinaFallback, true);
  assert.equal(
    resolveMascot(
      { providerId: "pi", model: unknownModel.model },
      [],
      { fallbackToAina: unknownModel.allowAinaFallback },
    )?.id,
    "aina",
  );
});

test("expires stale new-thread handoff selections after TTL", () => {
  const cache = createSelectionCache();
  cache.rememberNewThreadSelection({
    providerId: "pi",
    model: "claude-sonnet-4-5",
    now: 1_000,
  });

  const expired = cache.resolveThreadSelection({
    threadId: "thr_later_pi",
    providerId: "pi",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: false,
    fallbackGraceElapsed: false,
    now: 1_000 + NEW_THREAD_HANDOFF_TTL_MS + 1,
  });
  assert.equal(expired.model, null);
  assert.equal(expired.allowAinaFallback, false);
});

test("keeps Fast through handoff and composer gaps without leaking to another selection", () => {
  const cache = createSelectionCache();
  const draft = { providerId: "codex", now: 1000 };
  cache.rememberNewThreadSelection({ ...draft, model: "gpt-5", serviceTier: "fast" });
  const pending = {
    ...draft,
    threadId: "thr_fast",
    hasThreadComposer: false,
    fallbackGraceElapsed: false,
  };
  assert.equal(cache.resolveNewThreadSelection(draft).serviceTier, "fast");
  assert.equal(cache.resolveThreadSelection(pending).serviceTier, "fast");
  assert.equal(
    cache.resolveThreadSelection({
      ...pending,
      now: 1001 + NEW_THREAD_HANDOFF_TTL_MS,
    }).serviceTier,
    undefined,
  );

  cache.rememberThreadSelection({ ...pending, model: "gpt-5", serviceTier: "ultrafast" });
  assert.equal(cache.resolveThreadSelection(pending).serviceTier, "ultrafast");
  assert.equal(
    cache.resolveThreadSelection({ ...pending, serviceTier: "default" }).serviceTier,
    "default",
  );
  assert.equal(cache.resolveThreadSelection({ ...pending, model: "gpt-4" }).serviceTier, undefined);
  assert.equal(
    cache.resolveThreadSelection({ ...pending, providerId: "pi" }).serviceTier,
    undefined,
  );
  cache.rememberThreadSelection({ ...pending, model: "gpt-5", serviceTier: "default" });
  assert.equal(cache.resolveThreadSelection(pending).serviceTier, "default");
});

test("first send keeps the draft tier while the thread exposes only its model", () => {
  const cache = createSelectionCache();
  const selection = { providerId: "codex", model: "gpt-6", now: 50_000 };
  cache.rememberNewThreadSelection({ ...selection, serviceTier: "fast" });
  const partial = {
    ...selection,
    threadId: "thr_first",
    threadCreatedAt: selection.now,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
  };
  assert.equal(cache.resolveThreadSelection(partial).serviceTier, "fast");
  cache.rememberThreadSelection(partial);
  assert.equal(cache.resolveThreadSelection(partial).serviceTier, "fast");
  assert.equal(
    cache.resolveThreadSelection({ ...partial, model: null }).serviceTier,
    "fast",
  );
  assert.equal(
    cache.resolveThreadSelection({ ...partial, model: "other" }).serviceTier,
    undefined,
  );
  assert.equal(
    cache.resolveThreadSelection({ ...partial, threadCreatedAt: 1 })
      .serviceTier,
    undefined,
  );
  assert.equal(
    cache.resolveThreadSelection({ ...partial, serviceTier: "default" })
      .serviceTier,
    "default",
  );
  cache.rememberThreadSelection({ ...partial, serviceTier: "default" });
  cache.rememberThreadSelection(partial);
  assert.equal(cache.resolveThreadSelection(partial).serviceTier, "default");
});
