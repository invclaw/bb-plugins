import { execFile } from "node:child_process";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { DryRunTierResult, RoutingTier } from "./contract.js";

const execFileAsync = promisify(execFile);

export interface DryRunRunnerOptions {
  dispatchCommand: string;
  ledgerPath: string;
  yamlContent: string;
  tiers: RoutingTier[];
  environmentId: string | null;
  signal?: AbortSignal;
}

export async function resolveDispatchCommand(configured: string): Promise<string | null> {
  const trimmed = configured.trim() || "bb-dispatch";
  const candidates =
    trimmed.includes("/")
      ? [trimmed]
      : [
          join(homedir(), ".local", "bin", trimmed),
          ...(process.env.PATH ?? "")
            .split(":")
            .filter(Boolean)
            .map((dir) => join(dir, trimmed)),
        ];
  for (const candidate of candidates) {
    try {
      await access(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try next path candidate.
    }
  }
  return null;
}

function buildDryRunArgs(
  configPath: string,
  ledgerPath: string,
  tier: RoutingTier,
  environmentId: string,
): string[] {
  const base = [
    "--config",
    configPath,
    "--ledger",
    ledgerPath,
    "--environment",
    environmentId,
    "--task",
    "bb-plugin-model-routing dry-run validation",
    "--dry-run",
  ];
  if (tier === "advisor") {
    return [...base, "--purpose", "advise"];
  }
  return [...base, "--difficulty", tier];
}

function extractErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const record = err as { stderr?: unknown; stdout?: unknown; message?: unknown };
    const stderr = typeof record.stderr === "string" ? record.stderr.trim() : "";
    if (stderr) return stderr;
    const stdout = typeof record.stdout === "string" ? record.stdout.trim() : "";
    if (stdout) return stdout;
    if (typeof record.message === "string" && record.message.trim()) {
      return record.message.trim();
    }
  }
  return String(err);
}

export async function runDispatchDryRun(
  options: DryRunRunnerOptions,
): Promise<DryRunTierResult[]> {
  const binary = await resolveDispatchCommand(options.dispatchCommand);
  if (!binary) {
    return options.tiers.map((tier) => ({
      tier,
      status: "skipped",
      message: `未找到 ${options.dispatchCommand || "bb-dispatch"}，已跳过 dry-run 校验`,
      selectedAgent: null,
      selectedModel: null,
    }));
  }

  if (!options.environmentId) {
    return options.tiers.map((tier) => ({
      tier,
      status: "skipped",
      message: "当前没有可用的 BB 环境用于目录校验，已跳过 dry-run",
      selectedAgent: null,
      selectedModel: null,
    }));
  }

  const tempDir = await mkdtemp(join(tmpdir(), "bb-model-routing-dryrun-"));
  const tempConfig = join(tempDir, "config.yaml");
  const localBin = join(homedir(), ".local", "bin");
  const pathEnv = process.env.PATH ? `${localBin}:${process.env.PATH}` : localBin;

  try {
    await writeFile(tempConfig, options.yamlContent, "utf8");
    const results: DryRunTierResult[] = [];

    for (const tier of options.tiers) {
      const args = buildDryRunArgs(
        tempConfig,
        options.ledgerPath,
        tier,
        options.environmentId,
      );
      try {
        const { stdout } = await execFileAsync(binary, args, {
          timeout: 30_000,
          signal: options.signal,
          env: {
            ...process.env,
            PATH: pathEnv,
          },
          maxBuffer: 2 * 1024 * 1024,
        });
        let selectedAgent: string | null = null;
        let selectedModel: string | null = null;
        try {
          const parsed = JSON.parse(stdout) as {
            selection?: { agent?: unknown; model?: unknown };
          };
          if (typeof parsed.selection?.agent === "string") {
            selectedAgent = parsed.selection.agent;
          }
          if (typeof parsed.selection?.model === "string") {
            selectedModel = parsed.selection.model;
          }
        } catch {
          // Non-JSON stdout still succeeded with exit code 0.
        }
        results.push({
          tier,
          status: "passed",
          message: null,
          selectedAgent,
          selectedModel,
        });
      } catch (err) {
        results.push({
          tier,
          status: "failed",
          message: extractErrorMessage(err),
          selectedAgent: null,
          selectedModel: null,
        });
      }
    }

    return results;
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
