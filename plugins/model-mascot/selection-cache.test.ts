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

  // Switching the same thread to another provider invalidates the old provider's cache.
  const switched = cache.resolveThreadSelection({
    threadId: "thr_pi_1",
    providerId: "codex",
    model: null,
    reasoningLevel: null,
    hasThreadComposer: true,
    fallbackGraceElapsed: false,
    now: 50_000,
  });
  assert.equal(switched.model, null);
  assert.equal(
    resolveMascot(
      { providerId: "codex", model: switched.model },
      [],
      { fallbackToAina: switched.allowAinaFallback },
    )?.id,
    "gpt",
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
