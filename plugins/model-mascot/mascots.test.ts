import assert from "node:assert/strict";
import test from "node:test";
import { MASCOT_CATALOG, parseCustomMappings, resolveMascot } from "./mascots.js";

test("resolves all 8 built-in mascots from model names", () => {
  const cases: [string, string][] = [
    ["claude-sonnet-4-5", "claude"],
    ["anthropic/claude-opus-4", "claude"],
    ["gpt-5.3-codex", "gpt"],
    ["gpt4o", "gpt"],
    ["o3-mini", "gpt"],
    ["gemini-2.5-pro", "gemini"],
    ["Gemini Neon (High)", "gemini"],
    ["Gemini Carbon (Medium)", "gemini"],
    ["deepseek-reasoner", "deepseek"],
    ["qwen3-coder-plus", "qwen"],
    ["kimi-k2-thinking", "kimi"],
    ["glm-4.7", "glm"],
    ["glm4.5", "glm"],
    ["z.ai/glm-4.5", "glm"],
    ["grok-4", "grok"],
    ["grok3", "grok"],
  ];
  for (const [model, expected] of cases) {
    const resolved = resolveMascot({ model });
    assert.equal(resolved?.id, expected, `model=${model}`);
  }
});

test("model name takes precedence over multi-model provider fallback", () => {
  // Antigravity (acp-agy) defaults to Gemini, but choosing Claude inside it should show Claude
  assert.equal(
    resolveMascot({ providerId: "acp-agy", model: "claude-sonnet-4-5" })?.id,
    "claude",
  );
  // Cursor SDK choosing DeepSeek should show DeepSeek
  assert.equal(
    resolveMascot({ providerId: "acp-cursor-sdk", model: "deepseek-r1" })?.id,
    "deepseek",
  );
  // No model selected on acp-agy falls back to Gemini
  assert.equal(resolveMascot({ providerId: "acp-agy" })?.id, "gemini");
  // No model selected on codex-l falls back to ChatGPT
  assert.equal(resolveMascot({ providerId: "codex-l" })?.id, "gpt");
  // No model selected on acp-grok falls back to Grok
  assert.equal(resolveMascot({ providerId: "acp-grok" })?.id, "grok");
});

test("returns null for unknown model by default and falls back to Aina when enabled", () => {
  assert.equal(
    resolveMascot({ providerId: "acp-copilot", model: "unknown-local-llm" }),
    null,
  );
  assert.equal(
    resolveMascot(
      { providerId: "acp-copilot", model: "unknown-local-llm" },
      [],
      { fallbackToAina: true },
    )?.id,
    "aina",
  );
  assert.equal(resolveMascot({}, [], { fallbackToAina: true }), null);
  assert.equal(resolveMascot({ model: "aina-preview" })?.id, "aina");
});

test("parses and prioritizes user custom mappings", () => {
  const parsed = parseCustomMappings(`
    # Map CodeBuddy to GLM and custom alias to Kimi
    acp-codebuddy = glm
    my-internal-agent: kimi
  `);
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.rules.length, 2);

  assert.equal(
    resolveMascot({ providerId: "acp-codebuddy" }, parsed.rules)?.id,
    "glm",
  );
  // Custom rule overrides built-in fallback
  const override = parseCustomMappings("acp-agy = claude").rules;
  assert.equal(
    resolveMascot({ providerId: "acp-agy", model: "Gemini Neon" }, override)?.id,
    "claude",
  );
});

test("reports clear validation errors for invalid custom mappings", () => {
  const badSyntax = parseCustomMappings("not-a-mapping");
  assert.equal(badSyntax.errors.length, 1);
  assert.match(badSyntax.errors[0]!, /Line 1/);

  const badMascot = parseCustomMappings("foo = unknown-mascot");
  assert.equal(badMascot.errors.length, 1);
  assert.match(badMascot.errors[0]!, /unknown mascot/i);
});

test("custom rules accept only known character names", () => {
  const invalid = parseCustomMappings("alias = constructor\nsecond = __proto__");
  assert.equal(invalid.errors.length, 2);
  assert.deepEqual(invalid.rules, []);
});

test("the gallery has distinct character IDs and valid accent colors", () => {
  const ids = new Set(MASCOT_CATALOG.map((item) => item.id));
  assert.equal(ids.size, MASCOT_CATALOG.length);
  for (const item of MASCOT_CATALOG) {
    assert.match(item.accentColor, /^#[0-9A-Fa-f]{6}$/, item.id);
  }
});
