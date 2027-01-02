import assert from "node:assert/strict";
import test from "node:test";
import {
  parseBbReduceMotionChoice,
  resolveShouldAnimateMascot,
  shouldTriggerPerchEasterEgg,
} from "./settings.js";

test("evaluates perched easter egg probability boundaries", () => {
  assert.equal(shouldTriggerPerchEasterEgg(0, 0), false);
  assert.equal(shouldTriggerPerchEasterEgg(100, 0.999), true);
  assert.equal(shouldTriggerPerchEasterEgg(15, 0.14), true);
  assert.equal(shouldTriggerPerchEasterEgg(15, 0.15), false);
});

test("prioritizes OS reduced-motion and BB thread-list Reduce Motion contract", () => {
  assert.equal(parseBbReduceMotionChoice("true"), true);
  assert.equal(parseBbReduceMotionChoice("false"), false);
  assert.equal(parseBbReduceMotionChoice(null), null);
  assert.equal(parseBbReduceMotionChoice("other"), null);

  // Desktop unset follows OS preference
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: null,
      isCoarsePointer: false,
    }),
    true,
  );
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: true,
      bbReduceMotionChoice: false,
      isCoarsePointer: false,
    }),
    false,
  );
  // Explicit BB Reduce Motion = true disables motion on desktop
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: true,
      isCoarsePointer: false,
    }),
    false,
  );
  // Touch device unset mirrors BB thread-list default (reduced motion ON)
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: null,
      isCoarsePointer: true,
    }),
    false,
  );
  // Touch device explicitly opting out of BB Reduce Motion enables animation
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: false,
      isCoarsePointer: true,
    }),
    true,
  );
  // Hidden document or plugin switch off stops motion
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: true,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: false,
      isCoarsePointer: false,
      documentHidden: true,
    }),
    false,
  );
  assert.equal(
    resolveShouldAnimateMascot({
      pluginAnimateEnabled: false,
      systemPrefersReducedMotion: false,
      bbReduceMotionChoice: false,
      isCoarsePointer: false,
    }),
    false,
  );
});
