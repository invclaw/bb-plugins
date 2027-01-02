import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import plugin from "./server.js";
import {
  DEPTH_ART,
  FAST_MASCOTS,
  MASCOT_CATALOG,
  MASCOT_STATES,
  PORTRAIT_STYLES,
  depthEffect,
  mascotAssetFile,
  mascotImageFile,
  mascotPoses,
  readMascotStyle,
  mascotForTier,
  mascotWorkingSheetFile,
  parseBbReduceMotionChoice,
  parseCustomMappings,
  resolveMascot,
  resolveThreadPose,
  resolveShouldAnimateMascot,
  shouldTriggerPerchEasterEgg,
} from "./mascots.js";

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

test("catalog declares 9 distinct webp assets, accent colors, and all 4 state files exist", () => {
  assert.equal(MASCOT_CATALOG.length, 9);
  const assetsDir = join(dirname(fileURLToPath(import.meta.url)), "assets");
  const files = new Set(MASCOT_CATALOG.map((item) => item.assetId));
  assert.equal(files.size, 9);
  for (const item of MASCOT_CATALOG) {
    assert.match(item.accentColor, /^#[0-9A-Fa-f]{6}$/, item.id);
    assert.equal(item.hasSittingSprite, true, `${item.id} hasSittingSprite`);
    for (const state of MASCOT_STATES) {
      const file = mascotAssetFile(item.assetId, state);
      assert.equal(existsSync(join(assetsDir, file)), true, `missing ${file}`);
    }
    assert.equal(item.workingSpriteFrames, 4, `${item.id} workingSpriteFrames`);
    const sheet = mascotWorkingSheetFile(item.assetId);
    assert.equal(existsSync(join(assetsDir, sheet)), true, `missing ${sheet}`);
  }
  assert.equal(mascotAssetFile("gemini", "idle"), "gemini.webp");
  assert.equal(mascotAssetFile("gemini", "working"), "gemini-working.webp");
  assert.equal(mascotAssetFile("gemini", "error"), "gemini-error.webp");
  assert.equal(mascotAssetFile("gpt", "sitting"), "gpt-sitting.webp");
  assert.equal(mascotAssetFile("aina", "sitting"), "aina-sitting.webp");
});

test("only artwork with a seated pose can perch, including Fast variants", () => {
  for (const style of ["original", ...PORTRAIT_STYLES] as const) {
    const seated = style === "original";
    assert.equal(mascotPoses(style).includes("sitting"), seated, style);
    for (const mascot of [...MASCOT_CATALOG, ...FAST_MASCOTS]) {
      assert.equal(mascotPoses(style, mascot).includes("sitting"), seated, mascot.assetId);
      if (seated) {
        const file = mascotImageFile(mascot, style, "sitting", false);
        assert.equal(file, mascot.assetId + "-sitting.webp");
        assert.ok(existsSync(join(import.meta.dirname, "assets", file)), file);
      }
    }
  }
  const gpt = resolveMascot({ model: "gpt" });
  assert.ok(gpt);
  const standingOnly = { ...gpt, hasSittingSprite: false };
  assert.equal(mascotPoses("original", standingOnly).includes("sitting"), false);
  assert.equal(mascotImageFile(standingOnly, "original", "sitting", false), "gpt.webp");
});

test("thread poses prioritize ongoing work over stale errors", () => {
  assert.equal(resolveThreadPose(undefined, undefined, false), "idle");
  assert.equal(resolveThreadPose("idle", "idle", false), "idle");
  assert.equal(resolveThreadPose("error", "idle", false), "error");
  assert.equal(resolveThreadPose("idle", "error", false), "error");
  assert.equal(resolveThreadPose("error", "error", true), "working");
  assert.equal(resolveThreadPose("idle", "provisioning", false), "working");
  for (const busy of ["active", "starting"]) {
    assert.equal(resolveThreadPose(busy, "error", false), "working");
    assert.equal(resolveThreadPose("error", busy, false), "working");
  }
});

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

test("Fast and Ultrafast select complete artwork without changing mascot identity", () => {
  for (const id of ["gpt", "claude"] as const) {
    const base = resolveMascot({ model: id });
    for (const tier of ["fast", "ultrafast"]) {
      const active = mascotForTier(base, tier);
      assert.equal(active?.id, id);
      assert.equal(active?.assetId, `${id}-fast`);
      const files = [
        ...MASCOT_STATES.map((state) => mascotAssetFile(active.assetId, state)),
        mascotWorkingSheetFile(active.assetId),
      ];
      for (const file of files) {
        assert.ok(existsSync(join(import.meta.dirname, "assets", file)), file);
      }
    }
    for (const tier of [undefined, "default", "flex"]) {
      assert.equal(mascotForTier(base, tier)?.assetId, id);
    }
  }
  const grok = resolveMascot({ model: "grok-4.7-build-fast" });
  assert.equal(mascotForTier(grok, "fast")?.assetId, "grok");
  assert.equal(mascotForTier(null, "fast"), null);
});

test("GPT depth art follows the selected level independently of speed", () => {
  for (const tier of [undefined, "default", "fast", "ultrafast"]) {
    const mascot = mascotForTier(resolveMascot({ model: "gpt-6.3-astra" }), tier);
    for (const level of ["ultra", "persistent"] as const) {
      const effect = depthEffect(mascot, level);
      assert.equal(effect, level);
      assert.ok(existsSync(join(import.meta.dirname, "assets", DEPTH_ART[effect])));
    }
    for (const level of ["high", "ultracode", "max", null]) {
      assert.equal(depthEffect(mascot, level), null);
    }
  }
  assert.equal(depthEffect(resolveMascot({ model: "claude-opus" }), "ultra"), null);
  assert.equal(depthEffect(null, "persistent"), null);
});

test("unknown styles keep the original poses and motion preference", () => {
  const gpt = resolveMascot({ model: "gpt" });
  assert.ok(gpt);
  const fast = mascotForTier(gpt, "fast");
  assert.ok(fast);
  for (const value of [undefined, null, "unknown", 123, "original"]) {
    const style = readMascotStyle(value);
    assert.equal(mascotImageFile(gpt, style, "sitting", true), "gpt-sitting.webp");
    assert.equal(mascotImageFile(fast, style, "working", true), "gpt-fast-working-anim.webp");
    assert.equal(mascotImageFile(fast, style, "working", false), "gpt-fast-working.webp");
  }
});

test("portrait styles serve distinct artwork for every model and mood without mixing in full-body poses", async () => {
  const routes = new Map<string, () => Response>();
  plugin({
    settings: { define() {} },
    http: {
      route(method: string, path: string, handler: () => Response) {
        if (method === "GET") routes.set(path, handler);
      },
    },
  } as unknown as Parameters<typeof plugin>[0]);

  const images = new Set<string>();
  for (const style of ["manga", "chibi", "tarot", "neo-chinese", "retro-cel"] as const) {
    assert.equal(readMascotStyle(style), style);
    for (const mascot of MASCOT_CATALOG) {
      const fast = mascotForTier(mascot, "fast");
      assert.ok(fast);
      assert.equal(
        mascotImageFile(fast, style, "sitting", false),
        mascotImageFile(mascot, style, "idle", false),
      );
      for (const state of ["idle", "working", "error"] as const) {
        const file = mascotImageFile(mascot, style, state, false);
        assert.equal(mascotImageFile(fast, style, state, true), file);
        const get = routes.get("/assets/" + file);
        assert.ok(get, file);
        const response = get();
        assert.equal(response.status, 200, file);
        assert.equal(response.headers.get("content-type"), "image/webp");
        const bytes = Buffer.from(await response.arrayBuffer());
        assert.equal(bytes.toString("ascii", 8, 12), "WEBP", file);
        const digest = createHash("sha256").update(bytes).digest("hex");
        assert.ok(!images.has(digest), "duplicate artwork: " + file);
        images.add(digest);
      }
    }
  }
});
