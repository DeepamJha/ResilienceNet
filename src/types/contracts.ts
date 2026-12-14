import { z } from "zod";

// 1. Core String-Union Schemas
export const UserRoleSchema = z.enum(["ADMIN", "ON_CALL"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const SeveritySchema = z.enum(["P0_CRITICAL", "P1_HIGH", "P2_NORMAL"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const IncidentStatusSchema = z.enum(["OPEN", "CLAIMED", "RESOLVED"]);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;

export const JobPrioritySchema = z.enum(["P0_CRITICAL", "P1_HIGH", "P2_NORMAL"]);
export type JobPriority = z.infer<typeof JobPrioritySchema>;

export const JobStatusSchema = z.enum(["QUEUED", "RUNNING", "SUCCESS", "FAILED", "DLQ"]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const PlaybookRunStatusSchema = z.enum([
  "RUNNING",
  "AWAITING_APPROVAL",
  "SUCCESS",
  "REJECTED",
  "FAILED",
]);
export type PlaybookRunStatus = z.infer<typeof PlaybookRunStatusSchema>;

// 2. State Machine Transition Tables & Guard
export const JOB_STATE_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  QUEUED: ["RUNNING"],
  RUNNING: ["SUCCESS", "FAILED", "DLQ"],
  FAILED: ["QUEUED", "DLQ"],
  DLQ: ["QUEUED"],
  SUCCESS: [],
};

export const PLAYBOOK_RUN_TRANSITIONS: Record<PlaybookRunStatus, readonly PlaybookRunStatus[]> = {
  RUNNING: ["AWAITING_APPROVAL", "SUCCESS", "FAILED"],
  AWAITING_APPROVAL: ["RUNNING", "REJECTED"],
  SUCCESS: [],
  REJECTED: [],
  FAILED: [],
};

export function assertValidTransition<T extends string>(
  machineName: string,
  transitions: Record<T, readonly T[]>,
  from: T,
  to: T
): void {
  const allowed = transitions[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Illegal ${machineName} transition: ${from} -> ${to}`);
  }
}

// 3. Offline Batch Sync Contracts (Preserves client-side occurredAt)
export const IncidentSyncItemSchema = z.object({
  clientSideId: z.string().uuid(),
  serviceId: z.string().uuid(),
  title: z.string().min(3).max(200),
  summary: z.string().max(2000).default(""),
  severity: SeveritySchema,
  occurredAt: z.string().datetime(),
});
export type IncidentSyncItem = z.infer<typeof IncidentSyncItemSchema>;

export const BatchSyncRequestSchema = z.object({
  incidents: z.array(IncidentSyncItemSchema).min(1).max(100),
});
export type BatchSyncRequest = z.infer<typeof BatchSyncRequestSchema>;

// 4. Playbook Graph Contracts
export const PlaybookNodeTypeSchema = z.enum([
  "TRIGGER",
  "LOG_QUERY",
  "TRIAGE",
  "CONDITION",
  "ACTION",
]);
export type PlaybookNodeType = z.infer<typeof PlaybookNodeTypeSchema>;

export const PlaybookNodeSchema = z.object({
  id: z.string().min(1),
  type: PlaybookNodeTypeSchema,
  position: z.object({ x: z.number(), y: z.number() }),
  data: z.object({
    label: z.string(),
    requiresApproval: z.boolean().default(false),
    config: z.record(z.unknown()).default({}),
  }),
});
export type PlaybookNode = z.infer<typeof PlaybookNodeSchema>;

export const PlaybookEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  conditionBranch: z.enum(["TRUE", "FALSE", "ALWAYS"]).default("ALWAYS"),
});
export type PlaybookEdge = z.infer<typeof PlaybookEdgeSchema>;

// 5. The v2 AI Seam: TriageStrategy & Evidence Tags
export const EvidenceTagSchema = z.enum(["SEEN", "INFERRED", "UNKNOWN"]);
export type EvidenceTag = z.infer<typeof EvidenceTagSchema>;

export const TriageFindingSchema = z.object({
  tag: EvidenceTagSchema,
  statement: z.string(),
});

export const TriageResultSchema = z.object({
  severityScore: z.number().min(1).max(10),
  recommendedSeverity: SeveritySchema,
  rootCauseSummary: z.string(),
  findings: z.array(TriageFindingSchema).min(1),
});
export type TriageResult = z.infer<typeof TriageResultSchema>;

export interface TriageInput {
  serviceName: string;
  serviceCriticality: number;
  error500CountLastWindow: number;
  failedWebhookCount: number;
  recentEndpoints: string[];
}

export interface TriageStrategy {
  evaluate(input: TriageInput): Promise<TriageResult>;
}

// 6. Tenant-Scoped WebSocket Event Envelopes
const BaseWsEnvelope = z.object({
  workspaceId: z.string().uuid(),
  timestamp: z.string().datetime(),
});

export const WsEventEnvelopeSchema = z.discriminatedUnion("type", [
  BaseWsEnvelope.extend({
    type: z.literal("INCIDENT_UPDATED"),
    payload: z.object({
      incidentId: z.string().uuid(),
      status: IncidentStatusSchema,
      severity: SeveritySchema,
      claimedById: z.string().uuid().nullable(),
      occurredAt: z.string().datetime(),
    }),
  }),
  BaseWsEnvelope.extend({
    type: z.literal("PLAYBOOK_NODE_STATUS"),
    payload: z.object({
      runId: z.string().uuid(),
      nodeId: z.string(),
      status: z.enum(["RUNNING", "AWAITING_APPROVAL", "SUCCESS", "FAILED"]),
    }),
  }),
  BaseWsEnvelope.extend({
    type: z.literal("ANOMALY_LOG_STREAM"),
    payload: z.object({
      serviceId: z.string().uuid(),
      statusCode: z.number().int(),
      endpoint: z.string(),
      latencyMs: z.number().int(),
    }),
  }),
]);
export type WsEventEnvelope = z.infer<typeof WsEventEnvelopeSchema>;
