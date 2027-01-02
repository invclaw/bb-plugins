import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  createFakePluginHost,
  experimental_scanPublicSdkOnly,
} from "@get-bb/plugin-sdk/testing";
import type {
  ClearOverlayResult,
  RoutingSnapshot,
  SaveTiersResult,
  UndoResult,
} from "./contract.js";
import plugin from "./server.js";

const pluginDir = dirname(fileURLToPath(import.meta.url));

const TEST_CONFIG = `# Keep this comment
version: 2
permission_mode: full
fast: false
defaults:
  simple:
    mode: weighted-load-balance
    candidates:
      pi: 4
      cursor: 0
  medium:
    mode: weighted-load-balance
    candidates:
      codex: 2
      pi: 6
      agy: 3
  complex:
    mode: weighted-load-balance
    candidates:
      codex: 2
      pi: 6
      agy: 3
  advisor:
    mode: load-balance
    candidates:
      - fable
      - carbon
agents:
  codex:
    provider: codex
    routes:
      medium: { model: gpt-6.3-astra, reasoning: medium }
      complex: { model: gpt-6.3-astra, reasoning: high }
  pi:
    provider: pi
    routes:
      simple: { model: grok-4.7, reasoning: xhigh }
      medium: { model: claude-sonnet-5-6, reasoning: medium }
      complex: { model: claude-opus-5-6, reasoning: medium }
  agy:
    provider: acp-agy
    routes:
      medium: { model: gemini-helium, reasoning: high }
      complex: { model: gemini-4-neon, reasoning: high }
  cursor:
    provider: acp-cursor-sdk
    routes:
      default: { model: grok-4.7, reasoning: high }
  fable:
    provider: claude-code
    routes:
      advisor: { model: claude-fable-5-2, reasoning: high }
  carbon:
    provider: acp-agy
    routes:
      advisor: { model: gemini-4-carbon, reasoning: high }
failover: true
`;

async function createTempFixture(options?: { fakeDryRunExit?: number }) {
  const dir = await mkdtemp(join(tmpdir(), "bb-model-routing-test-"));
  const configPath = join(dir, "config.yaml");
  const ledgerPath = join(dir, "ledger.json");
  const overlaysDir = join(dir, "overlays");
  await mkdir(overlaysDir, { recursive: true });
  await writeFile(configPath, TEST_CONFIG, "utf8");
  await writeFile(ledgerPath, JSON.stringify({ entries: [], cooldowns: {} }), "utf8");

  let dispatchCommand = join(dir, "missing-bb-dispatch");
  if (options?.fakeDryRunExit !== undefined) {
    dispatchCommand = join(dir, "fake-bb-dispatch");
    const script =
      options.fakeDryRunExit === 0
        ? `#!/bin/sh\necho '{"dry_run":true,"selection":{"agent":"pi","model":"claude-sonnet-5-6"}}'\nexit 0\n`
        : `#!/bin/sh\necho 'catalog check failed: bad model' >&2\nexit 2\n`;
    await writeFile(dispatchCommand, script, "utf8");
    await chmod(dispatchCommand, 0o755);
  }

  return {
    dir,
    configPath,
    ledgerPath,
    overlaysDir,
    dispatchCommand,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}

test("plugin only imports public SDK surfaces", async () => {
  const result = await experimental_scanPublicSdkOnly(pluginDir, {
    allow: [/^react$/, /^zod$/, /^yaml$/, /^sonner$/],
  });
  assert.deepEqual(result.violations, []);
  assert.deepEqual(result.privateDependencies, []);
});

test("RPC getSnapshot, saveTiers with dry-run, conflict detection, and undo work end to end", async () => {
  const fixture = await createTempFixture({ fakeDryRunExit: 0 });
  const { bb, harness } = createFakePluginHost({
    pluginId: "model-routing",
    settings: {
      configPath: fixture.configPath,
      ledgerPath: fixture.ledgerPath,
      overlaysDir: fixture.overlaysDir,
      dispatchCommand: fixture.dispatchCommand,
      validateOnSave: true,
    },
    sdk: {
      environments: {
        list: async () => [{ id: "env_test", status: "ready" }] as never,
      },
    },
  });
  try {
    plugin(bb);

    const initial = (await harness.behavior.callRpc("getSnapshot", null)) as RoutingSnapshot;
    assert.equal(initial.configExists, true);
    assert.equal(initial.configError, null);
    assert.equal(initial.canUndo, false);
    assert.equal(initial.dryRunAvailable, true);
    const medium = initial.tiers.find((t) => t.tier === "medium");
    assert.ok(medium);
    assert.equal(medium.candidates.find((c) => c.alias === "pi")?.weight, 6);

    // Save updated weights with dry-run validation.
    const saved = (await harness.behavior.callRpc("saveTiers", {
      expectedHash: initial.configHash,
      tiers: [
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [
            { alias: "codex", weight: 3 },
            { alias: "pi", weight: 9 },
            { alias: "agy", weight: 0 },
          ],
        },
      ],
    })) as SaveTiersResult;

    assert.equal(saved.ok, true, saved.error ?? undefined);
    assert.equal(saved.dryRunResults[0]?.status, "passed");
    assert.equal(saved.snapshot.canUndo, true);
    const updatedYaml = await readFile(fixture.configPath, "utf8");
    assert.match(updatedYaml, /^# Keep this comment/m);
    assert.match(updatedYaml, /pi:\s*9/);
    assert.match(updatedYaml, /agy:\s*0/);

    // Stale hash is rejected as a conflict.
    const conflict = (await harness.behavior.callRpc("saveTiers", {
      expectedHash: initial.configHash,
      tiers: [
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [{ alias: "pi", weight: 1 }],
        },
      ],
    })) as SaveTiersResult;
    assert.equal(conflict.ok, false);
    assert.equal(conflict.conflict, true);

    // Undo restores the original YAML.
    const undone = (await harness.behavior.callRpc("undoLastSave", null)) as UndoResult;
    assert.equal(undone.ok, true);
    const restoredYaml = await readFile(fixture.configPath, "utf8");
    assert.equal(restoredYaml, TEST_CONFIG);
  } finally {
    await harness.lifecycle.dispose();
    await fixture.cleanup();
  }
});

test("failed dry-run blocks writing to live config.yaml", async () => {
  const fixture = await createTempFixture({ fakeDryRunExit: 2 });
  const { bb, harness } = createFakePluginHost({
    pluginId: "model-routing",
    settings: {
      configPath: fixture.configPath,
      ledgerPath: fixture.ledgerPath,
      overlaysDir: fixture.overlaysDir,
      dispatchCommand: fixture.dispatchCommand,
      validateOnSave: true,
    },
    sdk: {
      environments: {
        list: async () => [{ id: "env_test", status: "ready" }] as never,
      },
    },
  });
  try {
    plugin(bb);

    const initial = (await harness.behavior.callRpc("getSnapshot", null)) as RoutingSnapshot;
    const result = (await harness.behavior.callRpc("saveTiers", {
      expectedHash: initial.configHash,
      tiers: [
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [{ alias: "pi", weight: 10 }],
        },
      ],
    })) as SaveTiersResult;

    assert.equal(result.ok, false);
    assert.equal(result.dryRunResults[0]?.status, "failed");
    assert.match(result.error ?? "", /catalog check failed/);
    assert.equal(await readFile(fixture.configPath, "utf8"), TEST_CONFIG);
  } finally {
    await harness.lifecycle.dispose();
    await fixture.cleanup();
  }
});

test("clearOverlay validates threadId and deletes matching overlay", async () => {
  const fixture = await createTempFixture();
  await writeFile(
    join(fixture.overlaysDir, "thr_demo123.yaml"),
    `thread: thr_demo123\nnote: temporary test\nexpires_at: '2099-01-01T00:00:00Z'\ndefaults:\n  medium: [pi]\n`,
    "utf8",
  );
  const { bb, harness } = createFakePluginHost({
    pluginId: "model-routing",
    settings: {
      configPath: fixture.configPath,
      ledgerPath: fixture.ledgerPath,
      overlaysDir: fixture.overlaysDir,
      dispatchCommand: fixture.dispatchCommand,
      validateOnSave: false,
    },
  });
  try {
    plugin(bb);

    const bad = (await harness.behavior.callRpc("clearOverlay", {
      threadId: "../config",
    })) as ClearOverlayResult;
    assert.equal(bad.ok, false);

    const cleared = (await harness.behavior.callRpc("clearOverlay", {
      threadId: "thr_demo123",
    })) as ClearOverlayResult;
    assert.equal(cleared.ok, true);
    assert.equal(cleared.snapshot.overlays.length, 0);
  } finally {
    await harness.lifecycle.dispose();
    await fixture.cleanup();
  }
});

test("CLI status, set-weight, pause, sync, and undo operate on config.yaml", async () => {
  const fixture = await createTempFixture();
  const { bb, harness } = createFakePluginHost({
    pluginId: "model-routing",
    settings: {
      configPath: fixture.configPath,
      ledgerPath: fixture.ledgerPath,
      overlaysDir: fixture.overlaysDir,
      dispatchCommand: fixture.dispatchCommand,
      validateOnSave: false,
    },
  });
  try {
    plugin(bb);

    const statusRes = await harness.behavior.runCli(["status", "--json"]);
    assert.equal(statusRes.exitCode, 0, statusRes.stderr);
    const snap = JSON.parse(statusRes.stdout ?? "{}") as RoutingSnapshot;
    assert.equal(snap.configExists, true);

    const setRes = await harness.behavior.runCli([
      "set-weight",
      "medium",
      "pi",
      "8",
      "--sync-tier",
      "complex",
      "--no-validate",
    ]);
    assert.equal(setRes.exitCode, 0, setRes.stderr);

    const pauseRes = await harness.behavior.runCli([
      "pause",
      "medium",
      "agy",
      "--no-validate",
    ]);
    assert.equal(pauseRes.exitCode, 0, pauseRes.stderr);

    const syncRes = await harness.behavior.runCli([
      "sync",
      "medium",
      "complex",
      "--no-validate",
    ]);
    assert.equal(syncRes.exitCode, 0, syncRes.stderr);

    const after = (await harness.behavior.callRpc("getSnapshot", null)) as RoutingSnapshot;
    const complex = after.tiers.find((t) => t.tier === "complex");
    assert.equal(complex?.candidates.find((c) => c.alias === "pi")?.weight, 8);
    assert.equal(complex?.candidates.find((c) => c.alias === "agy")?.weight, 0);

    const undoRes = await harness.behavior.runCli(["undo"]);
    assert.equal(undoRes.exitCode, 0, undoRes.stderr);

    // Add a brand-new provider/model candidate via CLI add command.
    const addRes = await harness.behavior.runCli([
      "add",
      "medium",
      "codexd",
      "--provider",
      "codex-d",
      "--model",
      "gpt-6.3-astra",
      "--reasoning",
      "medium",
      "--weight",
      "3",
      "--sync-tier",
      "complex",
      "--no-validate",
    ]);
    assert.equal(addRes.exitCode, 0, addRes.stderr);

    const withNew = (await harness.behavior.callRpc("getSnapshot", null)) as RoutingSnapshot;
    const mediumNew = withNew.tiers.find((t) => t.tier === "medium");
    const complexNew = withNew.tiers.find((t) => t.tier === "complex");
    const addedMedium = mediumNew?.candidates.find((c) => c.alias === "codexd");
    const addedComplex = complexNew?.candidates.find((c) => c.alias === "codexd");
    assert.equal(addedMedium?.provider, "codex-d");
    assert.equal(addedMedium?.model, "gpt-6.3-astra");
    assert.equal(addedMedium?.weight, 3);
    assert.equal(addedComplex?.weight, 3);
  } finally {
    await harness.lifecycle.dispose();
    await fixture.cleanup();
  }
});
