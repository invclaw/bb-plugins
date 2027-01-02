import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";

export const ROUTING_TIERS = ["simple", "medium", "complex", "advisor"] as const;
export type RoutingTier = (typeof ROUTING_TIERS)[number];

export const ROUTING_MODES = [
  "weighted-load-balance",
  "load-balance",
  "fallback",
] as const;
export type RoutingMode = (typeof ROUTING_MODES)[number];

export const routingTierSchema = z.enum(ROUTING_TIERS);
export const routingModeSchema = z.enum(ROUTING_MODES);

export const cooldownInfoSchema = z.object({
  untilMs: z.number(),
  reason: z.string(),
  quota: z.boolean(),
});
export type CooldownInfo = z.infer<typeof cooldownInfoSchema>;

export const candidateRouteSourceSchema = z.enum(["tier", "default", "missing"]);
export type CandidateRouteSource = z.infer<typeof candidateRouteSourceSchema>;

export const candidateViewSchema = z.object({
  alias: z.string(),
  weight: z.number(),
  enabled: z.boolean(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  reasoning: z.string().nullable(),
  routeSource: candidateRouteSourceSchema,
  cooldown: cooldownInfoSchema.nullable(),
  recentDispatches: z.number().int().nonnegative(),
});
export type CandidateView = z.infer<typeof candidateViewSchema>;

export const availableAgentViewSchema = z.object({
  alias: z.string(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  reasoning: z.string().nullable(),
  routeSource: candidateRouteSourceSchema,
  cooldown: cooldownInfoSchema.nullable(),
});
export type AvailableAgentView = z.infer<typeof availableAgentViewSchema>;

export const tierViewSchema = z.object({
  tier: routingTierSchema,
  configured: z.boolean(),
  mode: routingModeSchema,
  candidates: z.array(candidateViewSchema),
  availableAgents: z.array(availableAgentViewSchema),
});
export type TierView = z.infer<typeof tierViewSchema>;

export const activeOverlaySchema = z.object({
  threadId: z.string(),
  note: z.string().nullable(),
  createdAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  tiers: z.array(z.string()),
});
export type ActiveOverlay = z.infer<typeof activeOverlaySchema>;

export const routingSnapshotSchema = z.object({
  configPath: z.string(),
  ledgerPath: z.string(),
  overlaysDir: z.string(),
  configExists: z.boolean(),
  configError: z.string().nullable(),
  configHash: z.string().nullable(),
  updatedAtMs: z.number().nullable(),
  canUndo: z.boolean(),
  dryRunAvailable: z.boolean(),
  validateOnSave: z.boolean(),
  global: z.object({
    permissionMode: z.string().nullable(),
    fast: z.boolean(),
    failover: z.boolean(),
  }),
  tiers: z.array(tierViewSchema),
  overlays: z.array(activeOverlaySchema),
});
export type RoutingSnapshot = z.infer<typeof routingSnapshotSchema>;

export const tierCandidateUpdateSchema = z
  .object({
    alias: z.string().min(1),
    weight: z.number().finite().min(0),
  })
  .strict();

export const tierUpdateSchema = z
  .object({
    tier: routingTierSchema,
    mode: routingModeSchema,
    candidates: z.array(tierCandidateUpdateSchema),
  })
  .strict();
export type TierUpdate = z.infer<typeof tierUpdateSchema>;

export const agentRouteUpsertSchema = z
  .object({
    alias: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-zA-Z0-9._-]+$/u, "别名只能包含字母、数字、点、下划线和连字符"),
    provider: z.string().min(1),
    tier: routingTierSchema,
    model: z.string().min(1),
    reasoning: z.string().nullable().optional(),
  })
  .strict();
export type AgentRouteUpsert = z.infer<typeof agentRouteUpsertSchema>;

export const dryRunTierResultSchema = z.object({
  tier: routingTierSchema,
  status: z.enum(["passed", "failed", "skipped"]),
  message: z.string().nullable(),
  selectedAgent: z.string().nullable(),
  selectedModel: z.string().nullable(),
});
export type DryRunTierResult = z.infer<typeof dryRunTierResultSchema>;

export const saveTiersResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable(),
  conflict: z.boolean(),
  dryRunResults: z.array(dryRunTierResultSchema),
  snapshot: routingSnapshotSchema,
});
export type SaveTiersResult = z.infer<typeof saveTiersResultSchema>;

export const undoResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable(),
  snapshot: routingSnapshotSchema,
});
export type UndoResult = z.infer<typeof undoResultSchema>;

export const clearOverlayResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable(),
  snapshot: routingSnapshotSchema,
});
export type ClearOverlayResult = z.infer<typeof clearOverlayResultSchema>;

export const routingRpcContract = defineRpcContract({
  getSnapshot: {
    input: z.null(),
    output: routingSnapshotSchema,
  },
  saveTiers: {
    input: z
      .object({
        expectedHash: z.string().nullable(),
        tiers: z.array(tierUpdateSchema).min(1),
        agentUpserts: z.array(agentRouteUpsertSchema).optional(),
        validateDryRun: z.boolean().optional(),
      })
      .strict(),
    output: saveTiersResultSchema,
  },
  undoLastSave: {
    input: z.null(),
    output: undoResultSchema,
  },
  clearOverlay: {
    input: z
      .object({
        threadId: z.string().min(1).max(128),
      })
      .strict(),
    output: clearOverlayResultSchema,
  },
});
