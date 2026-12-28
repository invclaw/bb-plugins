import assert from "node:assert/strict";
import test from "node:test";
import { modelLabel } from "./model-label.js";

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
