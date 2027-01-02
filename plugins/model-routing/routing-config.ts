import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parse as parseYaml, parseDocument } from "yaml";
import {
  ROUTING_MODES,
  ROUTING_TIERS,
  type ActiveOverlay,
  type AgentRouteUpsert,
  type AvailableAgentView,
  type CandidateRouteSource,
  type CandidateView,
  type CooldownInfo,
  type RoutingMode,
  type RoutingSnapshot,
  type RoutingTier,
  type TierUpdate,
  type TierView,
} from "./contract.js";

const RECENT_WINDOW_SECONDS = 48 * 3600;
const BACKOFF_BASE_SECONDS = 15 * 60;
const QUOTA_BACKOFF_BASE_SECONDS = 60 * 60;
const BACKOFF_MAX_SECONDS = 6 * 3600;
const FAILED_OUTCOMES = new Set([
  "failed",
  "failed_quota",
  "failed_transient",
  "failed_other",
]);

export interface ParsedAgentRoute {
  model: string | null;
  reasoning: string | null;
}

export interface ParsedAgent {
  alias: string;
  provider: string | null;
  routes: Record<string, ParsedAgentRoute>;
}

export interface ParsedTierConfig {
  tier: RoutingTier;
  configured: boolean;
  mode: RoutingMode;
  candidates: Array<{ alias: string; weight: number }>;
}

export interface ParsedRoutingConfig {
  global: {
    permissionMode: string | null;
    fast: boolean;
    failover: boolean;
  };
  defaults: Record<RoutingTier, ParsedTierConfig>;
  agents: Record<string, ParsedAgent>;
}

export function expandHomePath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (trimmed === "~") return homedir();
  if (trimmed.startsWith("~/")) return join(homedir(), trimmed.slice(2));
  return resolve(trimmed);
}

export function hashConfigContent(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asNonNegativeNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

export function normalizeWeight(weight: number): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  const rounded = Math.round(weight * 100) / 100;
  return Number.isInteger(rounded) ? Math.trunc(rounded) : rounded;
}

function parseTierEntry(tier: RoutingTier, raw: unknown): ParsedTierConfig {
  if (raw === undefined || raw === null) {
    return {
      tier,
      configured: false,
      mode: tier === "advisor" ? "load-balance" : "weighted-load-balance",
      candidates: [],
    };
  }

  if (typeof raw === "string") {
    const alias = asNonEmptyString(raw);
    return {
      tier,
      configured: true,
      mode: "fallback",
      candidates: alias ? [{ alias, weight: 1 }] : [],
    };
  }

  if (Array.isArray(raw)) {
    const candidates = raw
      .map((item) => asNonEmptyString(item))
      .filter((alias): alias is string => alias !== null)
      .map((alias) => ({ alias, weight: 1 }));
    return {
      tier,
      configured: true,
      mode: "fallback",
      candidates,
    };
  }

  const record = asRecord(raw);
  if (!record) {
    throw new Error(`defaults.${tier} 配置格式无效`);
  }

  const rawMode = asNonEmptyString(record.mode);
  if (!rawMode || !(ROUTING_MODES as readonly string[]).includes(rawMode)) {
    throw new Error(
      `defaults.${tier}.mode 必须是 fallback、load-balance 或 weighted-load-balance`,
    );
  }
  const mode = rawMode as RoutingMode;

  if (mode === "weighted-load-balance") {
    const candMap = asRecord(record.candidates);
    if (!candMap) {
      throw new Error(`defaults.${tier}.candidates 必须是别名到权重的映射`);
    }
    const candidates: Array<{ alias: string; weight: number }> = [];
    for (const [alias, weightVal] of Object.entries(candMap)) {
      const weight = asNonNegativeNumber(weightVal);
      if (weight === null) {
        throw new Error(`defaults.${tier}.candidates.${alias} 的权重必须为非负数`);
      }
      candidates.push({ alias, weight: normalizeWeight(weight) });
    }
    return { tier, configured: true, mode, candidates };
  }

  if (!Array.isArray(record.candidates)) {
    throw new Error(`defaults.${tier}.candidates 必须是别名列表`);
  }
  const candidates = record.candidates
    .map((item) => asNonEmptyString(item))
    .filter((alias): alias is string => alias !== null)
    .map((alias) => ({ alias, weight: 1 }));
  return { tier, configured: true, mode, candidates };
}

export function parseRoutingConfig(rawYaml: string): ParsedRoutingConfig {
  const parsed = parseYaml(rawYaml);
  const root = asRecord(parsed);
  if (!root) {
    throw new Error("配置文件根节点必须是 YAML 映射对象");
  }

  const agentsRecord = asRecord(root.agents) ?? {};
  const agents: Record<string, ParsedAgent> = {};
  for (const [alias, rawAgent] of Object.entries(agentsRecord)) {
    const agentObj = asRecord(rawAgent);
    if (!agentObj) continue;
    const provider = asNonEmptyString(agentObj.provider);
    const routesObj = asRecord(agentObj.routes) ?? {};
    const routes: Record<string, ParsedAgentRoute> = {};
    for (const [routeName, rawRoute] of Object.entries(routesObj)) {
      const routeRec = asRecord(rawRoute);
      if (!routeRec) continue;
      routes[routeName] = {
        model: asNonEmptyString(routeRec.model),
        reasoning: asNonEmptyString(routeRec.reasoning),
      };
    }
    agents[alias] = { alias, provider, routes };
  }

  const defaultsRecord = asRecord(root.defaults) ?? {};
  const defaults = {} as Record<RoutingTier, ParsedTierConfig>;
  for (const tier of ROUTING_TIERS) {
    defaults[tier] = parseTierEntry(tier, defaultsRecord[tier]);
  }

  return {
    global: {
      permissionMode: asNonEmptyString(root.permission_mode),
      fast: root.fast === true,
      failover: root.failover === true,
    },
    defaults,
    agents,
  };
}

export function resolveAgentRoute(
  agent: ParsedAgent | undefined,
  tier: RoutingTier,
): { model: string | null; reasoning: string | null; routeSource: CandidateRouteSource } {
  if (!agent) {
    return { model: null, reasoning: null, routeSource: "missing" };
  }
  const direct = agent.routes[tier];
  if (direct?.model) {
    return { model: direct.model, reasoning: direct.reasoning, routeSource: "tier" };
  }
  const fallback = agent.routes.default;
  if (fallback?.model) {
    return { model: fallback.model, reasoning: fallback.reasoning, routeSource: "default" };
  }
  return { model: null, reasoning: null, routeSource: "missing" };
}

export function validateTierUpdate(
  update: TierUpdate,
  agents: Record<string, ParsedAgent>,
): string | null {
  if (update.candidates.length === 0) {
    return `${update.tier} 档位至少需要一个候选模型`;
  }

  const seen = new Set<string>();
  let positiveWeightCount = 0;

  for (const candidate of update.candidates) {
    if (seen.has(candidate.alias)) {
      return `${update.tier} 档位包含重复候选：${candidate.alias}`;
    }
    seen.add(candidate.alias);

    const agent = agents[candidate.alias];
    if (!agent) {
      return `${update.tier} 档位中的候选 ${candidate.alias} 未在 agents 中定义`;
    }

    const weight = normalizeWeight(candidate.weight);
    const active = update.mode !== "weighted-load-balance" || weight > 0;
    if (update.mode === "weighted-load-balance" && weight > 0) {
      positiveWeightCount += 1;
    }

    if (active) {
      const route = resolveAgentRoute(agent, update.tier);
      if (route.routeSource === "missing" || !route.model) {
        return `候选 ${candidate.alias} 没有配置 ${update.tier}（或 default）路由，不能处于启用状态`;
      }
    }
  }

  if (update.mode === "weighted-load-balance" && positiveWeightCount === 0) {
    return `${update.tier} 档位至少需要一个权重 > 0 的候选`;
  }

  return null;
}

export function mergeAgentUpserts(
  agents: Record<string, ParsedAgent>,
  upserts: readonly AgentRouteUpsert[] = [],
): Record<string, ParsedAgent> {
  if (upserts.length === 0) return agents;
  const merged: Record<string, ParsedAgent> = {};
  for (const [alias, agent] of Object.entries(agents)) {
    merged[alias] = {
      alias: agent.alias,
      provider: agent.provider,
      routes: { ...agent.routes },
    };
  }
  for (const upsert of upserts) {
    const existing = merged[upsert.alias];
    const reasoning =
      typeof upsert.reasoning === "string" && upsert.reasoning.trim().length > 0
        ? upsert.reasoning.trim()
        : null;
    if (existing) {
      existing.provider = upsert.provider;
      existing.routes[upsert.tier] = {
        model: upsert.model,
        reasoning,
      };
    } else {
      merged[upsert.alias] = {
        alias: upsert.alias,
        provider: upsert.provider,
        routes: {
          [upsert.tier]: {
            model: upsert.model,
            reasoning,
          },
        },
      };
    }
  }
  return merged;
}

export function applyTierUpdatesToYaml(
  rawYaml: string,
  updates: TierUpdate[],
  agentUpserts: readonly AgentRouteUpsert[] = [],
): string {
  const doc = parseDocument(rawYaml);
  if (doc.errors.length > 0) {
    throw new Error(`YAML 解析失败：${doc.errors[0]!.message}`);
  }

  for (const upsert of agentUpserts) {
    const reasoning =
      typeof upsert.reasoning === "string" && upsert.reasoning.trim().length > 0
        ? upsert.reasoning.trim()
        : null;
    const routeObj = reasoning
      ? { model: upsert.model, reasoning }
      : { model: upsert.model };

    const existingAgent = doc.getIn(["agents", upsert.alias]);
    if (existingAgent === undefined || existingAgent === null) {
      doc.setIn(
        ["agents", upsert.alias],
        doc.createNode({
          provider: upsert.provider,
          routes: {
            [upsert.tier]: routeObj,
          },
        }),
      );
    } else {
      doc.setIn(["agents", upsert.alias, "provider"], upsert.provider);
      doc.setIn(
        ["agents", upsert.alias, "routes", upsert.tier],
        doc.createNode(routeObj),
      );
    }
  }

  for (const update of updates) {
    let tierValue: unknown;
    if (update.mode === "weighted-load-balance") {
      const map: Record<string, number> = {};
      for (const candidate of update.candidates) {
        map[candidate.alias] = normalizeWeight(candidate.weight);
      }
      tierValue = {
        mode: "weighted-load-balance",
        candidates: map,
      };
    } else if (update.mode === "load-balance") {
      tierValue = {
        mode: "load-balance",
        candidates: update.candidates.map((candidate) => candidate.alias),
      };
    } else {
      tierValue = update.candidates.map((candidate) => candidate.alias);
    }

    doc.setIn(["defaults", update.tier], doc.createNode(tierValue));
  }

  const output = doc.toString({ lineWidth: 0 });
  return output.endsWith("\n") ? output : `${output}\n`;
}

export function healthKey(provider: string, model: string): string {
  return `${provider}|${model}`;
}

function backoffSeconds(level: number, quota: boolean): number {
  const base = quota ? QUOTA_BACKOFF_BASE_SECONDS : BACKOFF_BASE_SECONDS;
  return Math.min(BACKOFF_MAX_SECONDS, base * 2 ** Math.max(0, level - 1));
}

function entryOutcomeTime(entry: Record<string, unknown>): number {
  const outcomeTs = entry.outcome_ts;
  if (typeof outcomeTs === "number" && Number.isFinite(outcomeTs) && outcomeTs > 0) {
    return Math.trunc(outcomeTs);
  }
  const ts = entry.ts;
  if (typeof ts === "number" && Number.isFinite(ts) && ts > 0) {
    return Math.trunc(ts);
  }
  return 0;
}

function entryQuotaResetTime(entry: Record<string, unknown>): number {
  const outcome = typeof entry.outcome === "string" ? entry.outcome : "";
  const resetAt = entry.quota_reset_ts;
  if (
    FAILED_OUTCOMES.has(outcome) &&
    entry.quota === true &&
    typeof resetAt === "number" &&
    Number.isInteger(resetAt)
  ) {
    return resetAt;
  }
  return 0;
}

export function computeActiveCooldowns(
  ledgerRaw: unknown,
  nowSec = Math.floor(Date.now() / 1000),
): Map<string, CooldownInfo> {
  const ledger = asRecord(ledgerRaw);
  const result = new Map<string, CooldownInfo>();
  if (!ledger) return result;

  const entries = Array.isArray(ledger.entries) ? ledger.entries : [];
  const latestSuccess = new Map<string, number>();
  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry || entry.outcome !== "completed") continue;
    const provider = asNonEmptyString(entry.provider);
    const model = asNonEmptyString(entry.model);
    if (!provider || !model) continue;
    const key = healthKey(provider, model);
    const at = entryOutcomeTime(entry);
    if (at > (latestSuccess.get(key) ?? 0)) {
      latestSuccess.set(key, at);
    }
  }

  const horizon = nowSec - RECENT_WINDOW_SECONDS;
  interface HealthItem {
    at: number;
    id: string;
    outcome: string;
    isQuota: boolean;
    resetAt: number;
  }
  const grouped = new Map<string, HealthItem[]>();
  for (const rawEntry of entries) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;
    const provider = asNonEmptyString(entry.provider);
    const model = asNonEmptyString(entry.model);
    const outcome = asNonEmptyString(entry.outcome);
    if (!provider || !model || !outcome) continue;
    if (outcome !== "completed" && !FAILED_OUTCOMES.has(outcome)) continue;
    if (entry.quota_recovered && entry.handoff_request) continue;

    const key = healthKey(provider, model);
    const at = entryOutcomeTime(entry);
    const resetAt = entryQuotaResetTime(entry);
    if (at < horizon && (resetAt <= nowSec || (latestSuccess.get(key) ?? 0) > at)) {
      continue;
    }

    const list = grouped.get(key);
    const item: HealthItem = {
      at,
      id: typeof entry.id === "string" ? entry.id : "",
      outcome,
      isQuota: entry.quota === true,
      resetAt,
    };
    if (list) list.push(item);
    else grouped.set(key, [item]);
  }

  interface HealthState {
    until: number;
    level: number;
    reason: string;
    quota: boolean;
    lastSuccess: number;
  }
  const state = new Map<string, HealthState>();
  for (const [key, items] of grouped.entries()) {
    items.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    let level = 0;
    let until = 0;
    let lastSuccess = 0;
    let quotaUntil = 0;
    let resetUntil = 0;

    for (const item of items) {
      if (item.outcome === "completed") {
        level = 0;
        until = 0;
        quotaUntil = 0;
        resetUntil = 0;
        lastSuccess = item.at;
        continue;
      }
      if (item.at >= until) {
        level += 1;
      }
      let stepUntil: number;
      if (item.isQuota && item.resetAt > 0) {
        stepUntil = item.resetAt;
        resetUntil = Math.max(resetUntil, item.resetAt);
      } else {
        stepUntil = item.at + backoffSeconds(level, item.isQuota);
      }
      until = Math.max(until, stepUntil);
      if (item.isQuota) {
        quotaUntil = Math.max(quotaUntil, stepUntil);
      }
    }

    const quota = quotaUntil === until && quotaUntil > 0;
    const reason =
      until > 0 && until === resetUntil
        ? "额度窗口重置冷却"
        : quota
          ? `额度冷却（连续失败 ${level} 次）`
          : `连续失败 ${level} 次`;
    state.set(key, { until, level, reason, quota, lastSuccess });
  }

  const explicit = asRecord(ledger.cooldowns) ?? {};
  for (const [key, rawCd] of Object.entries(explicit)) {
    const cd = asRecord(rawCd);
    if (!cd || typeof cd.provider !== "string") continue;
    const existing = state.get(key) ?? {
      until: 0,
      level: 0,
      reason: "冷却中",
      quota: false,
      lastSuccess: 0,
    };
    const since = typeof cd.since === "number" && Number.isFinite(cd.since) ? cd.since : 0;
    if (Math.max(existing.lastSuccess, latestSuccess.get(key) ?? 0) > since) {
      continue;
    }
    const cdUntil = typeof cd.until === "number" && Number.isFinite(cd.until) ? Math.trunc(cd.until) : 0;
    if (cdUntil > existing.until) {
      state.set(key, {
        ...existing,
        until: cdUntil,
        reason: asNonEmptyString(cd.reason) ?? "冷却中",
        quota: cd.quota === true,
      });
    }
  }

  for (const [key, value] of state.entries()) {
    if (value.until > nowSec) {
      result.set(key, {
        untilMs: value.until * 1000,
        reason: value.reason,
        quota: value.quota,
      });
    }
  }

  return result;
}

export function countRecentDispatches(
  ledgerRaw: unknown,
  nowSec = Math.floor(Date.now() / 1000),
): Map<string, number> {
  const counts = new Map<string, number>();
  const ledger = asRecord(ledgerRaw);
  if (!ledger || !Array.isArray(ledger.entries)) return counts;
  const horizon = nowSec - 7 * 24 * 3600;
  for (const rawEntry of ledger.entries) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;
    const ts = typeof entry.ts === "number" ? entry.ts : 0;
    if (ts < horizon) continue;
    const difficulty = asNonEmptyString(entry.difficulty);
    const agent = asNonEmptyString(entry.agent);
    if (!difficulty || !agent) continue;
    const key = `${difficulty}|${agent}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export async function readActiveOverlays(
  overlaysDir: string,
  nowMs = Date.now(),
): Promise<ActiveOverlay[]> {
  let entries: string[];
  try {
    entries = await readdir(overlaysDir);
  } catch {
    return [];
  }

  const overlays: ActiveOverlay[] = [];
  for (const file of entries) {
    if (!file.endsWith(".yaml") && !file.endsWith(".yml")) continue;
    const fullPath = join(overlaysDir, file);
    let raw: string;
    try {
      raw = await readFile(fullPath, "utf8");
    } catch {
      continue;
    }
    let parsed: unknown;
    try {
      parsed = parseYaml(raw);
    } catch {
      continue;
    }
    const obj = asRecord(parsed);
    if (!obj) continue;
    const expiresAt = asNonEmptyString(obj.expires_at);
    if (expiresAt) {
      const parsedMs = Date.parse(expiresAt);
      if (Number.isFinite(parsedMs) && parsedMs <= nowMs) {
        continue;
      }
    }
    const defaultsObj = asRecord(obj.defaults);
    const tiers = defaultsObj ? Object.keys(defaultsObj) : [];
    const threadId =
      asNonEmptyString(obj.thread) ?? file.replace(/\.(yaml|yml)$/u, "");
    overlays.push({
      threadId,
      note: asNonEmptyString(obj.note),
      createdAt: asNonEmptyString(obj.created_at),
      expiresAt,
      tiers,
    });
  }

  overlays.sort((a, b) => (a.expiresAt ?? "").localeCompare(b.expiresAt ?? ""));
  return overlays;
}

export function buildRoutingSnapshot(params: {
  configPath: string;
  ledgerPath: string;
  overlaysDir: string;
  rawYaml: string | null;
  configError: string | null;
  updatedAtMs: number | null;
  canUndo: boolean;
  dryRunAvailable: boolean;
  validateOnSave: boolean;
  ledgerRaw: unknown;
  overlays: ActiveOverlay[];
  nowMs?: number;
}): RoutingSnapshot {
  const nowMs = params.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  if (params.rawYaml === null || params.configError !== null) {
    return {
      configPath: params.configPath,
      ledgerPath: params.ledgerPath,
      overlaysDir: params.overlaysDir,
      configExists: params.rawYaml !== null,
      configError: params.configError,
      configHash: params.rawYaml !== null ? hashConfigContent(params.rawYaml) : null,
      updatedAtMs: params.updatedAtMs,
      canUndo: params.canUndo,
      dryRunAvailable: params.dryRunAvailable,
      validateOnSave: params.validateOnSave,
      global: { permissionMode: null, fast: false, failover: false },
      tiers: ROUTING_TIERS.map((tier) => ({
        tier,
        configured: false,
        mode: tier === "advisor" ? "load-balance" : "weighted-load-balance",
        candidates: [],
        availableAgents: [],
      })),
      overlays: params.overlays,
    };
  }

  let parsed: ParsedRoutingConfig;
  try {
    parsed = parseRoutingConfig(params.rawYaml);
  } catch (err) {
    return {
      configPath: params.configPath,
      ledgerPath: params.ledgerPath,
      overlaysDir: params.overlaysDir,
      configExists: true,
      configError: err instanceof Error ? err.message : String(err),
      configHash: hashConfigContent(params.rawYaml),
      updatedAtMs: params.updatedAtMs,
      canUndo: params.canUndo,
      dryRunAvailable: params.dryRunAvailable,
      validateOnSave: params.validateOnSave,
      global: { permissionMode: null, fast: false, failover: false },
      tiers: ROUTING_TIERS.map((tier) => ({
        tier,
        configured: false,
        mode: tier === "advisor" ? "load-balance" : "weighted-load-balance",
        candidates: [],
        availableAgents: [],
      })),
      overlays: params.overlays,
    };
  }

  const cooldowns = computeActiveCooldowns(params.ledgerRaw, nowSec);
  const recentCounts = countRecentDispatches(params.ledgerRaw, nowSec);

  const tiers: TierView[] = ROUTING_TIERS.map((tier) => {
    const tierCfg = parsed.defaults[tier];
    const inTier = new Set(tierCfg.candidates.map((c) => c.alias));

    const candidates: CandidateView[] = tierCfg.candidates.map((candidate) => {
      const agent = parsed.agents[candidate.alias];
      const route = resolveAgentRoute(agent, tier);
      const cooldown =
        agent?.provider && route.model
          ? (cooldowns.get(healthKey(agent.provider, route.model)) ?? null)
          : null;
      const enabled =
        tierCfg.mode !== "weighted-load-balance" || candidate.weight > 0;
      return {
        alias: candidate.alias,
        weight: candidate.weight,
        enabled,
        provider: agent?.provider ?? null,
        model: route.model,
        reasoning: route.reasoning,
        routeSource: route.routeSource,
        cooldown,
        recentDispatches: recentCounts.get(`${tier}|${candidate.alias}`) ?? 0,
      };
    });

    const availableAgents: AvailableAgentView[] = Object.values(parsed.agents)
      .filter((agent) => !inTier.has(agent.alias))
      .map((agent) => {
        const route = resolveAgentRoute(agent, tier);
        const cooldown =
          agent.provider && route.model
            ? (cooldowns.get(healthKey(agent.provider, route.model)) ?? null)
            : null;
        return {
          alias: agent.alias,
          provider: agent.provider,
          model: route.model,
          reasoning: route.reasoning,
          routeSource: route.routeSource,
          cooldown,
        };
      })
      .sort((a, b) => {
        const rank = (source: CandidateRouteSource) =>
          source === "tier" ? 0 : source === "default" ? 1 : 2;
        return rank(a.routeSource) - rank(b.routeSource) || a.alias.localeCompare(b.alias);
      });

    return {
      tier,
      configured: tierCfg.configured,
      mode: tierCfg.mode,
      candidates,
      availableAgents,
    };
  });

  return {
    configPath: params.configPath,
    ledgerPath: params.ledgerPath,
    overlaysDir: params.overlaysDir,
    configExists: true,
    configError: null,
    configHash: hashConfigContent(params.rawYaml),
    updatedAtMs: params.updatedAtMs,
    canUndo: params.canUndo,
    dryRunAvailable: params.dryRunAvailable,
    validateOnSave: params.validateOnSave,
    global: parsed.global,
    tiers,
    overlays: params.overlays,
  };
}
