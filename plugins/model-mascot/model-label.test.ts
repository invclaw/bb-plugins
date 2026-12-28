import assert from "node:assert/strict";
import test from "node:test";
import { modelLabel } from "./model-label.js";
import { resolveMascot } from "./mascots.js";

test("formats composer selections without routing prefixes or duplicate branding", () => {
  const cases = [
    ["GPT-6.3-aStRa", "MEDIUM", "6.3 Astra · Medium"],
    ["gpt4o-mini", "xhigh", "4o Mini · Extra High"],
    ["o3-mini", "low", "o3 Mini · Low"],
    ["anthropic/claude-opus-5-6", "max", "Opus 5.6 · Max"],
    ["gemini-4-neon", "high", "4 Neon · High"],
    ["Gemini Neon (High)", "HIGH", "Neon · High"],
    ["ollama-cloud/deepseek-v4.1-flash", "", "DeepSeek V4.1 Flash"],
    ["ollama-cloud/glm-5.3-flash:cloud", "  ", "GLM-5.3 Flash"],
    ["qwen3-coder-plus", "", "Qwen3 Coder Plus"],
    ["kimi-k2-thinking", "", "Kimi K2 Thinking"],
    ["magpie/grok/grok-4.7-build-fast", "", "Grok 4.7 Fast"],
  ];
  for (const [model, level, expected] of cases) {
    assert.equal(modelLabel(model, level), expected);
  }
});

test("keeps custom model spelling and never invents a selection", () => {
  assert.equal(modelLabel("proxy/MyCustom-ABC"), "MyCustom-ABC");
  assert.equal(modelLabel(" ", "high"), null);
  assert.equal(modelLabel(null), null);
});

test("shows the model name when Aina stands in for a missing icon", () => {
  for (const [model, expected] of [
    ["hy4std", "Hy4"],
    ["auto-smart", "Auto"],
    ["composer-2.5", "Composer 2.5"],
    ["minimax-m3.1-flash", "MiniMax M3.1 Flash"],
    ["mimo-v2.6-pro", "Xiaomi MiMo V2.6 Pro"],
    ["proxy/MyCustom-ABC", "MyCustom-ABC"],
  ]) {
    const mascot = resolveMascot({ model }, [], { fallbackToAina: true });
    assert.equal(mascot?.id, "aina");
    assert.equal(modelLabel(model, "high", mascot?.id), expected + " · High");
  }
});

test("keeps the family when a custom mapping uses Aina", () => {
  assert.equal(
    modelLabel("gpt-6.3-astra", "medium", "aina"),
    "GPT-6.3 Astra · Medium",
  );
  assert.equal(modelLabel("claude-opus-5-6", null, "aina"), "Claude Opus 5.6");
  assert.equal(
    modelLabel("gemini-4-neon", "high", "aina"),
    "Gemini 4 Neon · High",
  );
  assert.equal(
    modelLabel("gpt-6.3-astra", "medium", "gpt"),
    "6.3 Astra · Medium",
  );
});

test("formats unfamiliar model IDs independently of the reasoning setting", () => {
  assert.equal(
    modelLabel("swe-2-1-medium", "low", "aina"),
    "SWE 2.1 Medium · Low",
  );
  for (const [id, expected] of [
    ["gateway/SWE_2_1_MEDIUM", "SWE 2.1 Medium"],
    ["muse-ember-1.1[context=1m]", "Muse Ember 1.1 (1M)"],
    ["new-v2-5-instruct-32b", "New V2.5 Instruct 32B"],
    ["llama-3-1-70b-instruct", "Llama 3.1 70B Instruct"],
    ["foo-bar-2026-12-01", "Foo Bar 2026-12-01"],
    ["foo-2-1-20261201", "Foo 2.1 20261201"],
    ["vendor/MyBrand-v2-pro", "MyBrand V2 Pro"],
    ["claude-opus-5-6[1m]", "Opus 5.6 (1M)"],
    ["magpie/grok/grok-4.7-build-fast@500k", "Grok 4.7 Fast (500K)"],
    ["deepseek-v41-flash-1017", "DeepSeek V4.1 Flash 1017"],
    ["glm-5p3-flash", "GLM-5.3 Flash"],
    ["claude-sonnet-4-5-20250929", "Sonnet 4.5 20250929"],
    ["gemini-3-1-pro", "3.1 Pro"],
    ["qwen3-32b", "Qwen3 32B"],
  ])
    assert.equal(modelLabel(id), expected, id);
});
