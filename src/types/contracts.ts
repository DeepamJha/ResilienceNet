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
