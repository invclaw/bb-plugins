import { watch, type FSWatcher } from "node:fs";
import { readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  cliCommand,
  defineCli,
  PluginCliError,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import {
  ROUTING_TIERS,
  routingRpcContract,
  type AgentRouteUpsert,
  type DryRunTierResult,
  type RoutingSnapshot,
  type RoutingTier,
  type SaveTiersResult,
  type TierUpdate,
} from "./contract.js";
import { resolveDispatchCommand, runDispatchDryRun } from "./dry-run.js";
import {
  applyTierUpdatesToYaml,
  buildRoutingSnapshot,
  expandHomePath,
  hashConfigContent,
  mergeAgentUpserts,
  normalizeWeight,
  parseRoutingConfig,
  readActiveOverlays,
  validateTierUpdate,
} from "./routing-config.js";

const DEFAULT_CONFIG_PATH = "~/.config/bb-dispatch/config.yaml";
const DEFAULT_LEDGER_PATH = "~/.cache/bb-dispatch/ledger.json";
const DEFAULT_OVERLAYS_DIR = "~/.config/bb-dispatch/overlays";
const DEFAULT_DISPATCH_COMMAND = "bb-dispatch";
const BACKUP_KV_KEY = "last-saved-backup";
const SAFE_THREAD_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/u;

interface SavedBackup {
  configPath: string;
  previousYaml: string;
  savedAtMs: number;
}

export interface PluginPaths {
  configPath: string;
  ledgerPath: string;
  overlaysDir: string;
  dispatchCommand: string;
  validateOnSave: boolean;
}

export async function atomicWriteFile(targetPath: string, content: string): Promise<void> {
  const dir = dirname(targetPath);
  const tmpName = `.model-routing-tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const tmpPath = join(dir, tmpName);
  await writeFile(tmpPath, content, "utf8");
  try {
    await rename(tmpPath, targetPath);
  } catch (err) {
    await unlink(tmpPath).catch(() => {});
    throw err;
  }
}

async function readOptionalJson(filePath: string): Promise<unknown> {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatStatusText(snapshot: RoutingSnapshot, filterTier?: RoutingTier): string {
  const lines: string[] = [];
  if (!snapshot.configExists) {
    return `Config not found: ${snapshot.configPath}`;
  }
  if (snapshot.configError) {
    return `Config error (${snapshot.configPath}): ${snapshot.configError}`;
  }

  lines.push(`Config: ${snapshot.configPath}`);
  if (snapshot.overlays.length > 0) {
    lines.push(
      `Active overlays: ${snapshot.overlays.map((o) => `${o.threadId} (${o.tiers.join(",")})`).join("; ")}`,
    );
  }

  const tiers = filterTier
    ? snapshot.tiers.filter((t) => t.tier === filterTier)
    : snapshot.tiers;
  for (const tier of tiers) {
    const totalWeight = tier.candidates.reduce(
      (sum, c) => sum + (c.enabled ? c.weight : 0),
      0,
    );
    lines.push(`\n[${tier.tier}] mode=${tier.mode}`);
    if (tier.candidates.length === 0) {
      lines.push("  (no candidates)");
      continue;
    }
    for (const c of tier.candidates) {
      const share =
        tier.mode === "weighted-load-balance"
          ? totalWeight > 0 && c.weight > 0
            ? `${Math.round((c.weight / totalWeight) * 100)}%`
            : "0% (paused)"
          : tier.mode === "load-balance"
            ? `${Math.round(100 / tier.candidates.length)}%`
            : "fallback";
      const model = c.model ? `${c.provider ?? "?"}/${c.model}${c.reasoning ? ` (${c.reasoning})` : ""}` : "no route";
      const cd = c.cooldown ? ` [COOLDOWN: ${c.cooldown.reason}]` : "";
      lines.push(
        `  - ${c.alias}: weight=${c.weight} (${share}) · ${model}${cd}`,
      );
    }
  }
  return lines.join("\n");
}

export default function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    configPath: {
      type: "string",
      label: "bb-dispatch 配置文件路径",
      default: DEFAULT_CONFIG_PATH,
    },
    ledgerPath: {
      type: "string",
      label: "bb-dispatch 账本路径 (ledger.json)",
      default: DEFAULT_LEDGER_PATH,
    },
    overlaysDir: {
      type: "string",
      label: "临时路由覆盖目录 (overlays)",
      default: DEFAULT_OVERLAYS_DIR,
    },
    dispatchCommand: {
      type: "string",
      label: "bb-dispatch 可执行文件",
      default: DEFAULT_DISPATCH_COMMAND,
    },
    validateOnSave: {
      type: "boolean",
      label: "保存前执行 bb-dispatch --dry-run 校验",
      default: true,
    },
  });

  async function resolvePaths(): Promise<PluginPaths> {
    const values = await settings.get();
    return {
      configPath: expandHomePath(values.configPath || DEFAULT_CONFIG_PATH),
      ledgerPath: expandHomePath(values.ledgerPath || DEFAULT_LEDGER_PATH),
      overlaysDir: expandHomePath(values.overlaysDir || DEFAULT_OVERLAYS_DIR),
      dispatchCommand: (values.dispatchCommand || DEFAULT_DISPATCH_COMMAND).trim(),
      validateOnSave: values.validateOnSave,
    };
  }

  async function findValidationEnvironmentId(): Promise<string | null> {
    try {
      const list = await bb.sdk.environments.list({ status: "ready", limit: 10 });
      if (!Array.isArray(list) || list.length === 0) return null;
      const picked = list[0];
      return typeof picked?.id === "string" ? picked.id : null;
    } catch {
      return null;
    }
  }

  async function loadSnapshot(paths?: PluginPaths): Promise<RoutingSnapshot> {
    const resolved = paths ?? (await resolvePaths());
    let rawYaml: string | null = null;
    let configError: string | null = null;
    let updatedAtMs: number | null = null;

    try {
      const [content, fileStat] = await Promise.all([
        readFile(resolved.configPath, "utf8"),
        stat(resolved.configPath),
      ]);
      rawYaml = content;
      updatedAtMs = Math.trunc(fileStat.mtimeMs);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== "ENOENT") {
        configError = `无法读取配置文件：${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const [ledgerRaw, overlays, dryRunBinary, backup] = await Promise.all([
      readOptionalJson(resolved.ledgerPath),
      readActiveOverlays(resolved.overlaysDir),
      resolveDispatchCommand(resolved.dispatchCommand),
      bb.storage.kv.get<SavedBackup>(BACKUP_KV_KEY),
    ]);

    return buildRoutingSnapshot({
      configPath: resolved.configPath,
      ledgerPath: resolved.ledgerPath,
      overlaysDir: resolved.overlaysDir,
      rawYaml,
      configError,
      updatedAtMs,
      canUndo: Boolean(backup && backup.configPath === resolved.configPath),
      dryRunAvailable: dryRunBinary !== null,
      validateOnSave: resolved.validateOnSave,
      ledgerRaw,
      overlays,
    });
  }

  async function saveTiersImpl(params: {
    expectedHash: string | null;
    tiers: TierUpdate[];
    agentUpserts?: AgentRouteUpsert[];
    validateDryRun?: boolean;
    signal?: AbortSignal;
  }): Promise<SaveTiersResult> {
    const paths = await resolvePaths();
    let currentYaml: string;
    try {
      currentYaml = await readFile(paths.configPath, "utf8");
    } catch (err) {
      const snapshot = await loadSnapshot(paths);
      return {
        ok: false,
        error: `无法读取配置文件 ${paths.configPath}：${err instanceof Error ? err.message : String(err)}`,
        conflict: false,
        dryRunResults: [],
        snapshot,
      };
    }

    const currentHash = hashConfigContent(currentYaml);
    if (params.expectedHash !== null && params.expectedHash !== currentHash) {
      const snapshot = await loadSnapshot(paths);
      return {
        ok: false,
        error: "配置文件已被外部修改，请先刷新后再保存。",
        conflict: true,
        dryRunResults: [],
        snapshot,
      };
    }

    let parsed;
    try {
      parsed = parseRoutingConfig(currentYaml);
    } catch (err) {
      const snapshot = await loadSnapshot(paths);
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        conflict: false,
        dryRunResults: [],
        snapshot,
      };
    }

    const agentUpserts = params.agentUpserts ?? [];
    const effectiveAgents = mergeAgentUpserts(parsed.agents, agentUpserts);

    for (const update of params.tiers) {
      const validationError = validateTierUpdate(update, effectiveAgents);
      if (validationError) {
        const snapshot = await loadSnapshot(paths);
        return {
          ok: false,
          error: validationError,
          conflict: false,
          dryRunResults: [],
          snapshot,
        };
      }
    }

    let nextYaml: string;
    try {
      nextYaml = applyTierUpdatesToYaml(currentYaml, params.tiers, agentUpserts);
    } catch (err) {
      const snapshot = await loadSnapshot(paths);
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        conflict: false,
        dryRunResults: [],
        snapshot,
      };
    }

    const shouldValidate = params.validateDryRun ?? paths.validateOnSave;
    let dryRunResults: DryRunTierResult[] = [];
    if (shouldValidate) {
      const envId = await findValidationEnvironmentId();
      dryRunResults = await runDispatchDryRun({
        dispatchCommand: paths.dispatchCommand,
        ledgerPath: paths.ledgerPath,
        yamlContent: nextYaml,
        tiers: params.tiers.map((t) => t.tier),
        environmentId: envId,
        signal: params.signal,
      });

      const failed = dryRunResults.find((item) => item.status === "failed");
      if (failed) {
        const snapshot = await loadSnapshot(paths);
        return {
          ok: false,
          error: `${failed.tier} 档位 dry-run 校验失败：${failed.message ?? "未知错误"}`,
          conflict: false,
          dryRunResults,
          snapshot,
        };
      }
    }

    // Re-check hash right before atomic write in case the file changed during dry-run.
    const latestYaml = await readFile(paths.configPath, "utf8");
    if (hashConfigContent(latestYaml) !== currentHash) {
      const snapshot = await loadSnapshot(paths);
      return {
        ok: false,
        error: "校验期间配置文件被外部修改，请刷新后重试。",
        conflict: true,
        dryRunResults,
        snapshot,
      };
    }

    await bb.storage.kv.set(BACKUP_KV_KEY, {
      configPath: paths.configPath,
      previousYaml: currentYaml,
      savedAtMs: Date.now(),
    } satisfies SavedBackup);

    await atomicWriteFile(paths.configPath, nextYaml);
    bb.realtime.publish("routing:updated", { reason: "saved", atMs: Date.now() });

    const snapshot = await loadSnapshot(paths);
    return {
      ok: true,
      error: null,
      conflict: false,
      dryRunResults,
      snapshot,
    };
  }

  async function undoLastSaveImpl() {
    const paths = await resolvePaths();
    const backup = await bb.storage.kv.get<SavedBackup>(BACKUP_KV_KEY);
    if (!backup || backup.configPath !== paths.configPath) {
      return {
        ok: false,
        error: "没有可撤销的历史保存记录。",
        snapshot: await loadSnapshot(paths),
      };
    }

    let currentYaml: string | null = null;
    try {
      currentYaml = await readFile(paths.configPath, "utf8");
    } catch {
      currentYaml = null;
    }

    await atomicWriteFile(paths.configPath, backup.previousYaml);
    if (currentYaml !== null) {
      await bb.storage.kv.set(BACKUP_KV_KEY, {
        configPath: paths.configPath,
        previousYaml: currentYaml,
        savedAtMs: Date.now(),
      } satisfies SavedBackup);
    } else {
      await bb.storage.kv.delete(BACKUP_KV_KEY);
    }

    bb.realtime.publish("routing:updated", { reason: "undo", atMs: Date.now() });
    return {
      ok: true,
      error: null,
      snapshot: await loadSnapshot(paths),
    };
  }

  async function clearOverlayImpl(threadId: string) {
    const paths = await resolvePaths();
    if (!SAFE_THREAD_ID_RE.test(threadId)) {
      return {
        ok: false,
        error: "无效的 threadId 格式。",
        snapshot: await loadSnapshot(paths),
      };
    }

    let removed = false;
    for (const ext of [".yaml", ".yml"]) {
      const target = join(paths.overlaysDir, `${threadId}${ext}`);
      try {
        await unlink(target);
        removed = true;
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
          return {
            ok: false,
            error: `删除临时覆盖失败：${err instanceof Error ? err.message : String(err)}`,
            snapshot: await loadSnapshot(paths),
          };
        }
      }
    }

    if (removed) {
      bb.realtime.publish("routing:updated", { reason: "overlay-cleared", atMs: Date.now() });
    }
    return {
      ok: removed,
      error: removed ? null : `未找到线程 ${threadId} 对应的临时覆盖文件。`,
      snapshot: await loadSnapshot(paths),
    };
  }

  bb.rpc.register(routingRpcContract, {
    async getSnapshot() {
      return loadSnapshot();
    },
    async saveTiers(input) {
      return saveTiersImpl(input);
    },
    async undoLastSave() {
      return undoLastSaveImpl();
    },
    async clearOverlay({ threadId }) {
      return clearOverlayImpl(threadId);
    },
  });

  bb.cli.register(
    defineCli({
      name: "model-routing",
      summary: "Inspect and adjust bb-dispatch model routing weights and tiers",
      commands: {
        status: cliCommand({
          summary: "Show current routing weights, cooldowns, and overlays",
          options: {
            tier: {
              type: "enum",
              values: [...ROUTING_TIERS],
              description: "Filter to a single tier",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run({ options }) {
            const snapshot = await loadSnapshot();
            if (options.json) {
              return {
                exitCode: 0,
                stdout: `${JSON.stringify(snapshot, null, 2)}\n`,
              };
            }
            return {
              exitCode: 0,
              stdout: `${formatStatusText(snapshot, options.tier as RoutingTier | undefined)}\n`,
            };
          },
        }),
        "set-weight": cliCommand({
          summary: "Set or add a candidate weight in a weighted-load-balance tier",
          positionals: [
            { name: "tier", description: "Target tier (simple|medium|complex|advisor)", required: true },
            { name: "alias", description: "Agent alias from config.yaml", required: true },
            { name: "weight", description: "Non-negative weight (0 pauses)", required: true },
          ],
          options: {
            "sync-tier": {
              type: "enum",
              values: [...ROUTING_TIERS],
              description: "Also apply the same weight change to another tier",
            },
            "no-validate": {
              type: "boolean",
              description: "Skip bb-dispatch --dry-run validation before writing",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run({ positionals, options }, ctx) {
            const tier = positionals.tier as RoutingTier;
            if (!(ROUTING_TIERS as readonly string[]).includes(tier)) {
              throw new PluginCliError(`Unknown tier: ${positionals.tier}`, {
                code: "invalid_tier",
                hint: `Use one of: ${ROUTING_TIERS.join(", ")}`,
              });
            }
            const rawWeight = Number(positionals.weight);
            if (!Number.isFinite(rawWeight) || rawWeight < 0) {
              throw new PluginCliError(`Invalid weight: ${positionals.weight}`, {
                code: "invalid_weight",
                hint: "Weight must be a finite number >= 0 (0 pauses the candidate).",
              });
            }
            const weight = normalizeWeight(rawWeight);
            const snapshot = await loadSnapshot();
            if (!snapshot.configExists || snapshot.configError) {
              throw new PluginCliError(
                snapshot.configError ?? `Config not found: ${snapshot.configPath}`,
                { code: "config_unavailable" },
              );
            }

            const targetTiers: RoutingTier[] = [tier];
            const syncTier = options["sync-tier"] as RoutingTier | undefined;
            if (syncTier && syncTier !== tier) targetTiers.push(syncTier);

            const updates: TierUpdate[] = targetTiers.map((target) => {
              const current = snapshot.tiers.find((t) => t.tier === target);
              const existing = current?.candidates.map((c) => ({
                alias: c.alias,
                weight: c.weight,
              })) ?? [];
              const idx = existing.findIndex((c) => c.alias === positionals.alias);
              if (idx >= 0) {
                existing[idx] = { alias: positionals.alias, weight };
              } else {
                existing.push({ alias: positionals.alias, weight });
              }
              return {
                tier: target,
                mode: "weighted-load-balance",
                candidates: existing,
              };
            });

            const result = await saveTiersImpl({
              expectedHash: snapshot.configHash,
              tiers: updates,
              validateDryRun: options["no-validate"] ? false : undefined,
              signal: ctx.signal,
            });

            if (!result.ok) {
              throw new PluginCliError(result.error ?? "Failed to update routing weights", {
                code: result.conflict ? "config_conflict" : "save_failed",
              });
            }

            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
            }
            return {
              exitCode: 0,
              stdout: `Updated ${positionals.alias}=${weight} on ${targetTiers.join(", ")}.\n`,
            };
          },
        }),
        pause: cliCommand({
          summary: "Pause a candidate by setting its weight to 0",
          positionals: [
            { name: "tier", description: "Target tier (simple|medium|complex|advisor)", required: true },
            { name: "alias", description: "Agent alias to pause", required: true },
          ],
          options: {
            "sync-tier": {
              type: "enum",
              values: [...ROUTING_TIERS],
              description: "Also pause on another tier",
            },
            "no-validate": {
              type: "boolean",
              description: "Skip bb-dispatch --dry-run validation",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run({ positionals, options }, ctx) {
            const tier = positionals.tier as RoutingTier;
            if (!(ROUTING_TIERS as readonly string[]).includes(tier)) {
              throw new PluginCliError(`Unknown tier: ${positionals.tier}`, {
                code: "invalid_tier",
              });
            }
            const snapshot = await loadSnapshot();
            if (!snapshot.configExists || snapshot.configError) {
              throw new PluginCliError(
                snapshot.configError ?? `Config not found: ${snapshot.configPath}`,
                { code: "config_unavailable" },
              );
            }
            const targetTiers: RoutingTier[] = [tier];
            const syncTier = options["sync-tier"] as RoutingTier | undefined;
            if (syncTier && syncTier !== tier) targetTiers.push(syncTier);

            const updates: TierUpdate[] = targetTiers.map((target) => {
              const current = snapshot.tiers.find((t) => t.tier === target);
              if (!current || !current.configured) {
                throw new PluginCliError(`Tier ${target} is not configured.`, {
                  code: "tier_not_configured",
                });
              }
              if (current.mode !== "weighted-load-balance") {
                throw new PluginCliError(
                  `Tier ${target} uses ${current.mode}; pause requires weighted-load-balance.`,
                  { code: "unsupported_mode" },
                );
              }
              if (!current.candidates.some((c) => c.alias === positionals.alias)) {
                throw new PluginCliError(
                  `Candidate ${positionals.alias} is not in tier ${target}.`,
                  { code: "candidate_not_found" },
                );
              }
              const existing = current.candidates.map((c) => ({
                alias: c.alias,
                weight: c.alias === positionals.alias ? 0 : c.weight,
              }));
              return {
                tier: target,
                mode: "weighted-load-balance",
                candidates: existing,
              };
            });

            const result = await saveTiersImpl({
              expectedHash: snapshot.configHash,
              tiers: updates,
              validateDryRun: options["no-validate"] ? false : undefined,
              signal: ctx.signal,
            });
            if (!result.ok) {
              throw new PluginCliError(result.error ?? "Failed to pause candidate", {
                code: "save_failed",
              });
            }
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
            }
            return {
              exitCode: 0,
              stdout: `Paused ${positionals.alias} on ${targetTiers.join(", ")}.\n`,
            };
          },
        }),
        sync: cliCommand({
          summary: "Copy one tier's routing mode and weights to another tier",
          positionals: [
            { name: "from", description: "Source tier", required: true },
            { name: "to", description: "Destination tier", required: true },
          ],
          options: {
            "no-validate": {
              type: "boolean",
              description: "Skip bb-dispatch --dry-run validation",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run({ positionals, options }, ctx) {
            const from = positionals.from as RoutingTier;
            const to = positionals.to as RoutingTier;
            if (
              !(ROUTING_TIERS as readonly string[]).includes(from) ||
              !(ROUTING_TIERS as readonly string[]).includes(to)
            ) {
              throw new PluginCliError("Invalid tier name.", {
                code: "invalid_tier",
                hint: `Use one of: ${ROUTING_TIERS.join(", ")}`,
              });
            }
            const snapshot = await loadSnapshot();
            const source = snapshot.tiers.find((t) => t.tier === from);
            if (!source || !source.configured) {
              throw new PluginCliError(`Source tier ${from} is not configured.`, {
                code: "tier_not_configured",
              });
            }
            const result = await saveTiersImpl({
              expectedHash: snapshot.configHash,
              tiers: [
                {
                  tier: to,
                  mode: source.mode,
                  candidates: source.candidates.map((c) => ({
                    alias: c.alias,
                    weight: c.weight,
                  })),
                },
              ],
              validateDryRun: options["no-validate"] ? false : undefined,
              signal: ctx.signal,
            });
            if (!result.ok) {
              throw new PluginCliError(result.error ?? "Failed to sync tiers", {
                code: "save_failed",
              });
            }
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
            }
            return { exitCode: 0, stdout: `Synced ${from} -> ${to}.\n` };
          },
        }),
        add: cliCommand({
          summary: "Add or update an agent route and include it in a tier",
          positionals: [
            { name: "tier", description: "Target tier (simple|medium|complex|advisor)", required: true },
            { name: "alias", description: "Agent alias to create or update", required: true },
          ],
          options: {
            provider: {
              type: "string",
              required: true,
              description: "BB provider ID (for example codex-c, pi, acp-agy)",
            },
            model: {
              type: "string",
              required: true,
              description: "Model ID from the provider catalog",
            },
            reasoning: {
              type: "string",
              description: "Optional reasoning level",
            },
            weight: {
              type: "string",
              default: "1",
              description: "Initial weight for weighted-load-balance tiers (default 1)",
            },
            "sync-tier": {
              type: "enum",
              values: [...ROUTING_TIERS],
              description: "Also add the candidate and route to another tier",
            },
            "no-validate": {
              type: "boolean",
              description: "Skip bb-dispatch --dry-run validation",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run({ positionals, options }, ctx) {
            const tier = positionals.tier as RoutingTier;
            if (!(ROUTING_TIERS as readonly string[]).includes(tier)) {
              throw new PluginCliError(`Unknown tier: ${positionals.tier}`, {
                code: "invalid_tier",
                hint: `Use one of: ${ROUTING_TIERS.join(", ")}`,
              });
            }
            const alias = positionals.alias.trim();
            if (!/^[a-zA-Z0-9._-]{1,64}$/u.test(alias)) {
              throw new PluginCliError(`Invalid alias: ${alias}`, {
                code: "invalid_alias",
                hint: "Alias must use letters, digits, dots, underscores, or hyphens.",
              });
            }
            const rawWeight = Number(options.weight);
            if (!Number.isFinite(rawWeight) || rawWeight < 0) {
              throw new PluginCliError(`Invalid weight: ${options.weight}`, {
                code: "invalid_weight",
              });
            }
            const weight = normalizeWeight(rawWeight);
            const snapshot = await loadSnapshot();
            if (!snapshot.configExists || snapshot.configError) {
              throw new PluginCliError(
                snapshot.configError ?? `Config not found: ${snapshot.configPath}`,
                { code: "config_unavailable" },
              );
            }

            const targetTiers: RoutingTier[] = [tier];
            const syncTier = options["sync-tier"] as RoutingTier | undefined;
            if (syncTier && syncTier !== tier) targetTiers.push(syncTier);

            const agentUpserts: AgentRouteUpsert[] = targetTiers.map((target) => ({
              alias,
              provider: options.provider,
              tier: target,
              model: options.model,
              reasoning: options.reasoning ?? null,
            }));

            const updates: TierUpdate[] = targetTiers.map((target) => {
              const current = snapshot.tiers.find((t) => t.tier === target);
              const mode = current?.mode ?? "weighted-load-balance";
              const existing = current?.candidates.map((c) => ({
                alias: c.alias,
                weight: c.weight,
              })) ?? [];
              const idx = existing.findIndex((c) => c.alias === alias);
              if (idx >= 0) {
                existing[idx] = {
                  alias,
                  weight: mode === "weighted-load-balance" ? weight : 1,
                };
              } else {
                existing.push({
                  alias,
                  weight: mode === "weighted-load-balance" ? weight : 1,
                });
              }
              return { tier: target, mode, candidates: existing };
            });

            const result = await saveTiersImpl({
              expectedHash: snapshot.configHash,
              tiers: updates,
              agentUpserts,
              validateDryRun: options["no-validate"] ? false : undefined,
              signal: ctx.signal,
            });
            if (!result.ok) {
              throw new PluginCliError(result.error ?? "Failed to add candidate", {
                code: result.conflict ? "config_conflict" : "save_failed",
              });
            }
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
            }
            return {
              exitCode: 0,
              stdout: `Added ${alias} (${options.provider}/${options.model}) to ${targetTiers.join(", ")}.\n`,
            };
          },
        }),
        undo: cliCommand({
          summary: "Restore the previous config.yaml saved by this plugin",
          options: {
            json: { type: "boolean", description: "Emit machine-readable JSON" },
          },
          async run({ options }) {
            const result = await undoLastSaveImpl();
            if (!result.ok) {
              throw new PluginCliError(result.error ?? "Nothing to undo", {
                code: "undo_unavailable",
              });
            }
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(result, null, 2)}\n` };
            }
            return { exitCode: 0, stdout: "Restored previous config.yaml.\n" };
          },
        }),
      },
    }),
  );

  // Watch config and ledger directories so external edits reflect live in the popover.
  const watchers: FSWatcher[] = [];
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  function scheduleNotify(reason: string) {
    if (disposed) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (!disposed) {
        bb.realtime.publish("routing:updated", { reason, atMs: Date.now() });
      }
    }, 300);
  }

  function closeWatchers() {
    while (watchers.length > 0) {
      const watcher = watchers.pop();
      try {
        watcher?.close();
      } catch {
        // Ignore close errors during reload/teardown.
      }
    }
  }

  async function setupWatchers() {
    closeWatchers();
    if (disposed) return;
    const paths = await resolvePaths();
    if (disposed) return;
    const dirs = new Set([
      dirname(paths.configPath),
      dirname(paths.ledgerPath),
      paths.overlaysDir,
    ]);
    for (const dir of dirs) {
      if (disposed) return;
      try {
        const watcher = watch(dir, () => scheduleNotify("fs-change"));
        watcher.unref();
        watcher.on("error", () => {
          // Directory may be replaced or inaccessible; ignore non-fatal watcher errors.
        });
        watchers.push(watcher);
      } catch {
        // Directory might not exist yet.
      }
    }
  }

  void setupWatchers();
  settings.onChange(() => {
    void setupWatchers();
    scheduleNotify("settings-changed");
  });

  bb.onDispose(() => {
    disposed = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    closeWatchers();
  });
}
