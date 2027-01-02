import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  applyTierUpdatesToYaml,
  buildRoutingSnapshot,
  computeActiveCooldowns,
  parseRoutingConfig,
  readActiveOverlays,
  validateTierUpdate,
} from "./routing-config.js";

const SAMPLE_YAML = `# User routing config
version: 2
permission_mode: full
fast: false
defaults:
  simple:
    mode: weighted-load-balance
    candidates:
      pi-deepseek: 4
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
      medium:
        model: gpt-6.3-astra
        reasoning: medium
      complex:
        model: gpt-6.3-astra
        reasoning: high
  pi-deepseek:
    provider: pi
    routes:
      simple:
        model: ollama-cloud/deepseek-v4.1-flash
        reasoning: max
  pi:
    provider: pi
    routes:
      simple:
        model: magpie/grok/grok-4.7
        reasoning: xhigh
      medium:
        model: anthropic/claude-sonnet-5-6
        reasoning: medium
      complex:
        model: anthropic/claude-opus-5-6
        reasoning: medium
  agy:
    provider: acp-agy
    routes:
      medium:
        model: gemini-helium
        reasoning: high
      complex:
        model: gemini-4-neon
        reasoning: high
  cursor:
    provider: acp-cursor-sdk
    routes:
      default:
        model: grok-4.7
        reasoning: high
  fable:
    provider: claude-code
    routes:
      advisor:
        model: claude-fable-5-2
        reasoning: high
  carbon:
    provider: acp-agy
    routes:
      advisor:
        model: gemini-4-carbon
        reasoning: high
failover: true
`;

describe("parseRoutingConfig", () => {
  it("parses weighted, load-balance, and fallback defaults along with agents", () => {
    const parsed = parseRoutingConfig(SAMPLE_YAML);
    assert.equal(parsed.global.permissionMode, "full");
    assert.equal(parsed.global.fast, false);
    assert.equal(parsed.global.failover, true);
    assert.equal(parsed.defaults.medium.mode, "weighted-load-balance");
    assert.deepEqual(parsed.defaults.medium.candidates, [
      { alias: "codex", weight: 2 },
      { alias: "pi", weight: 6 },
      { alias: "agy", weight: 3 },
    ]);
    assert.equal(parsed.defaults.advisor.mode, "load-balance");
    assert.deepEqual(parsed.defaults.advisor.candidates, [
      { alias: "fable", weight: 1 },
      { alias: "carbon", weight: 1 },
    ]);
    assert.equal(parsed.agents.codex?.provider, "codex");
    assert.equal(parsed.agents.codex?.routes.medium?.model, "gpt-6.3-astra");
  });

  it("parses string and list fallback defaults", () => {
    const yaml = `version: 2
defaults:
  simple: pi
  medium:
    - codex
    - pi
agents:
  pi:
    provider: pi
    routes:
      default: { model: m1 }
  codex:
    provider: codex
    routes:
      default: { model: m2 }
`;
    const parsed = parseRoutingConfig(yaml);
    assert.equal(parsed.defaults.simple.mode, "fallback");
    assert.deepEqual(parsed.defaults.simple.candidates, [{ alias: "pi", weight: 1 }]);
    assert.equal(parsed.defaults.medium.mode, "fallback");
    assert.deepEqual(parsed.defaults.medium.candidates, [
      { alias: "codex", weight: 1 },
      { alias: "pi", weight: 1 },
    ]);
  });
});

describe("applyTierUpdatesToYaml", () => {
  it("updates only targeted tiers and preserves comments and unrelated keys", () => {
    const next = applyTierUpdatesToYaml(SAMPLE_YAML, [
      {
        tier: "medium",
        mode: "weighted-load-balance",
        candidates: [
          { alias: "codex", weight: 4 },
          { alias: "pi", weight: 8 },
          { alias: "agy", weight: 0 },
        ],
      },
      {
        tier: "advisor",
        mode: "fallback",
        candidates: [
          { alias: "carbon", weight: 1 },
          { alias: "fable", weight: 1 },
        ],
      },
    ]);

    assert.match(next, /^# User routing config/m);
    assert.match(next, /failover:\s*true/);
    assert.match(next, /permission_mode:\s*full/);

    const reparsed = parseRoutingConfig(next);
    assert.deepEqual(reparsed.defaults.medium.candidates, [
      { alias: "codex", weight: 4 },
      { alias: "pi", weight: 8 },
      { alias: "agy", weight: 0 },
    ]);
    assert.equal(reparsed.defaults.advisor.mode, "fallback");
    assert.deepEqual(reparsed.defaults.advisor.candidates, [
      { alias: "carbon", weight: 1 },
      { alias: "fable", weight: 1 },
    ]);
    // Untouched tier remains intact.
    assert.deepEqual(reparsed.defaults.complex.candidates, [
      { alias: "codex", weight: 2 },
      { alias: "pi", weight: 6 },
      { alias: "agy", weight: 3 },
    ]);
  });

  it("creates new agents and updates existing agent routes while preserving sibling routes", () => {
    const next = applyTierUpdatesToYaml(
      SAMPLE_YAML,
      [
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [
            { alias: "codex", weight: 2 },
            { alias: "codexd", weight: 3 },
            { alias: "pi", weight: 6 },
          ],
        },
      ],
      [
        {
          alias: "codexd",
          provider: "codex-d",
          tier: "medium",
          model: "gpt-6.3-astra",
          reasoning: "medium",
        },
        {
          alias: "pi",
          provider: "pi",
          tier: "medium",
          model: "anthropic/claude-opus-5-6",
          reasoning: "high",
        },
      ],
    );

    assert.match(next, /^# User routing config/m);
    const reparsed = parseRoutingConfig(next);
    assert.equal(reparsed.agents.codexd?.provider, "codex-d");
    assert.deepEqual(reparsed.agents.codexd?.routes.medium, {
      model: "gpt-6.3-astra",
      reasoning: "medium",
    });
    // Existing pi complex and simple routes stay intact while medium updated.
    assert.equal(reparsed.agents.pi?.routes.medium?.model, "anthropic/claude-opus-5-6");
    assert.equal(reparsed.agents.pi?.routes.medium?.reasoning, "high");
    assert.equal(reparsed.agents.pi?.routes.complex?.model, "anthropic/claude-opus-5-6");
    assert.equal(reparsed.agents.pi?.routes.simple?.model, "magpie/grok/grok-4.7");
  });
});

describe("validateTierUpdate", () => {
  const parsed = parseRoutingConfig(SAMPLE_YAML);

  it("rejects all-zero weights in weighted-load-balance", () => {
    const err = validateTierUpdate(
      {
        tier: "medium",
        mode: "weighted-load-balance",
        candidates: [
          { alias: "codex", weight: 0 },
          { alias: "pi", weight: 0 },
        ],
      },
      parsed.agents,
    );
    assert.ok(err && err.includes("权重 > 0"));
  });

  it("allows paused candidate without route for that tier, rejects active candidate without route", () => {
    assert.equal(
      validateTierUpdate(
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [
            { alias: "pi", weight: 2 },
            { alias: "fable", weight: 0 },
          ],
        },
        parsed.agents,
      ),
      null,
    );

    const activeMissing = validateTierUpdate(
      {
        tier: "medium",
        mode: "weighted-load-balance",
        candidates: [
          { alias: "pi", weight: 2 },
          { alias: "fable", weight: 1 },
        ],
      },
      parsed.agents,
    );
    assert.ok(activeMissing && activeMissing.includes("fable"));
  });

  it("accepts agent with routes.default", () => {
    assert.equal(
      validateTierUpdate(
        {
          tier: "medium",
          mode: "weighted-load-balance",
          candidates: [{ alias: "cursor", weight: 2 }],
        },
        parsed.agents,
      ),
      null,
    );
  });
});

describe("computeActiveCooldowns", () => {
  it("computes quota and failure cooldowns and clears them after completion", () => {
    const nowSec = 1_800_000_000;
    const ledger = {
      entries: [
        {
          id: "thr_1",
          provider: "codex",
          model: "gpt-6.3-astra",
          outcome: "failed",
          quota: true,
          outcome_ts: nowSec - 600,
          quota_reset_ts: nowSec + 1800,
        },
        {
          id: "thr_2",
          provider: "pi",
          model: "anthropic/claude-sonnet-5-6",
          outcome: "failed",
          outcome_ts: nowSec - 600,
        },
        {
          id: "thr_3",
          provider: "pi",
          model: "anthropic/claude-sonnet-5-6",
          outcome: "completed",
          outcome_ts: nowSec - 120,
        },
      ],
      cooldowns: {
        "acp-agy|gemini-helium": {
          provider: "acp-agy",
          model: "gemini-helium",
          reason: "spawn failed",
          since: nowSec - 100,
          until: nowSec + 800,
        },
      },
    };

    const active = computeActiveCooldowns(ledger, nowSec);
    assert.equal(active.has("pi|anthropic/claude-sonnet-5-6"), false);
    const codexCd = active.get("codex|gpt-6.3-astra");
    assert.ok(codexCd);
    assert.equal(codexCd.quota, true);
    assert.equal(codexCd.untilMs, (nowSec + 1800) * 1000);
    const agyCd = active.get("acp-agy|gemini-helium");
    assert.ok(agyCd);
    assert.equal(agyCd.reason, "spawn failed");
  });
});

describe("readActiveOverlays", () => {
  it("returns only non-expired overlays", async () => {
    const dir = await mkdtemp(join(tmpdir(), "bb-routing-overlays-"));
    try {
      const nowMs = Date.parse("2027-01-03T00:00:00Z");
      await writeFile(
        join(dir, "thr_active.yaml"),
        `thread: thr_active
note: test override
created_at: '2027-01-02T22:00:00Z'
expires_at: '2027-01-03T12:00:00Z'
defaults:
  medium:
    mode: weighted-load-balance
    candidates:
      pi: 5
`,
      );
      await writeFile(
        join(dir, "thr_expired.yaml"),
        `thread: thr_expired
note: expired override
expires_at: '2027-01-02T23:00:00Z'
defaults:
  medium: [pi]
`,
      );
      const active = await readActiveOverlays(dir, nowMs);
      assert.equal(active.length, 1);
      assert.equal(active[0]?.threadId, "thr_active");
      assert.deepEqual(active[0]?.tiers, ["medium"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("buildRoutingSnapshot", () => {
  it("attaches cooldowns and sorts available agents with valid routes first", () => {
    const nowMs = 1_800_000_000_000;
    const nowSec = Math.floor(nowMs / 1000);
    const snapshot = buildRoutingSnapshot({
      configPath: "/tmp/config.yaml",
      ledgerPath: "/tmp/ledger.json",
      overlaysDir: "/tmp/overlays",
      rawYaml: SAMPLE_YAML,
      configError: null,
      updatedAtMs: nowMs - 1000,
      canUndo: false,
      dryRunAvailable: true,
      validateOnSave: true,
      ledgerRaw: {
        entries: [
          {
            id: "thr_1",
            ts: nowSec - 300,
            outcome_ts: nowSec - 200,
            difficulty: "medium",
            agent: "codex",
            provider: "codex",
            model: "gpt-6.3-astra",
            outcome: "failed",
            quota: true,
            quota_reset_ts: nowSec + 1200,
          },
        ],
      },
      overlays: [],
      nowMs,
    });

    const medium = snapshot.tiers.find((t) => t.tier === "medium");
    assert.ok(medium);
    const codex = medium.candidates.find((c) => c.alias === "codex");
    assert.ok(codex?.cooldown);
    assert.equal(codex.recentDispatches, 1);
    // cursor has routes.default so it appears before fable/carbon/pi-deepseek (missing medium route).
    assert.equal(medium.availableAgents[0]?.alias, "cursor");
    assert.equal(medium.availableAgents[0]?.routeSource, "default");
  });
});
