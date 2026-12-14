import { describe, it, expect } from "vitest";
import {
  BatchSyncRequestSchema,
  WsEventEnvelopeSchema,
  JOB_STATE_TRANSITIONS,
  PLAYBOOK_RUN_TRANSITIONS,
  PlaybookNodeSchema,
  PlaybookEdgeSchema,
  assertValidTransition,
} from "../src/types/contracts";
import { DEFAULT_PLAYBOOK_NODES, DEFAULT_PLAYBOOK_EDGES } from "../prisma/defaultPlaybook";
import {
  generateServiceApiKey,
  hashApiKey,
  signWebhookPayload,
  verifyWebhookSignature,
} from "../src/lib/apiKey";
import { parseEnv } from "../src/lib/env";

describe("P1 · M1 Unified Verification Suite", () => {
  it("validates BatchSyncRequestSchema with mandatory client-side occurredAt", () => {
    const valid = BatchSyncRequestSchema.safeParse({
      incidents: [
        {
          clientSideId: "123e4567-e89b-12d3-a456-426614174000",
          serviceId: "123e4567-e89b-12d3-a456-426614174001",
          title: "Payment webhook timeout",
          severity: "P0_CRITICAL",
          occurredAt: "2026-11-10T18:30:00.000Z",
        },
      ],
    });
    expect(valid.success).toBe(true);

    const missingOccurredAt = BatchSyncRequestSchema.safeParse({
      incidents: [
        {
          clientSideId: "123e4567-e89b-12d3-a456-426614174000",
          serviceId: "123e4567-e89b-12d3-a456-426614174001",
          title: "Payment webhook timeout",
          severity: "P0_CRITICAL",
        },
      ],
    });
    expect(missingOccurredAt.success).toBe(false);
  });

  it("requires workspaceId on all WebSocket event envelopes for tenant isolation", () => {
    const validEvent = WsEventEnvelopeSchema.safeParse({
      type: "PLAYBOOK_NODE_STATUS",
      workspaceId: "123e4567-e89b-12d3-a456-426614174000",
      timestamp: "2026-11-10T18:35:00.000Z",
      payload: {
        runId: "123e4567-e89b-12d3-a456-426614174002",
        nodeId: "node-5-action",
        status: "AWAITING_APPROVAL",
      },
    });
    expect(validEvent.success).toBe(true);

    const missingWorkspace = WsEventEnvelopeSchema.safeParse({
      type: "PLAYBOOK_NODE_STATUS",
      timestamp: "2026-11-10T18:35:00.000Z",
      payload: {
        runId: "123e4567-e89b-12d3-a456-426614174002",
        nodeId: "node-5-action",
        status: "AWAITING_APPROVAL",
      },
    });
    expect(missingWorkspace.success).toBe(false);
  });

  it("enforces legal and illegal state machine transitions", () => {
    expect(() =>
      assertValidTransition("JobStatus", JOB_STATE_TRANSITIONS, "QUEUED", "RUNNING")
    ).not.toThrow();

    expect(() =>
      assertValidTransition("JobStatus", JOB_STATE_TRANSITIONS, "SUCCESS", "RUNNING")
    ).toThrow(/Illegal JobStatus transition/);

    expect(() =>
      assertValidTransition(
        "PlaybookRun",
        PLAYBOOK_RUN_TRANSITIONS,
        "RUNNING",
        "AWAITING_APPROVAL"
      )
    ).not.toThrow();
  });

  it("validates the seeded 5-node Playbook DAG against Zod contracts", () => {
    expect(DEFAULT_PLAYBOOK_NODES).toHaveLength(5);
    expect(DEFAULT_PLAYBOOK_EDGES).toHaveLength(4);
    DEFAULT_PLAYBOOK_NODES.forEach((node) => {
      expect(PlaybookNodeSchema.safeParse(node).success).toBe(true);
    });
    DEFAULT_PLAYBOOK_EDGES.forEach((edge) => {
      expect(PlaybookEdgeSchema.safeParse(edge).success).toBe(true);
    });
    const actionNode = DEFAULT_PLAYBOOK_NODES.find((n) => n.type === "ACTION");
    expect(actionNode?.data.requiresApproval).toBe(true);
  });

  it("hashes API keys deterministically and verifies HMAC signatures in constant time", () => {
    const generated = generateServiceApiKey();
    expect(generated.rawKey.startsWith("rn_live_")).toBe(true);
    expect(hashApiKey(generated.rawKey)).toBe(generated.hash);

    const payload = JSON.stringify({ event: "payment.failed", amount: 5000 });
    const secret = "whsec_test_secret";
    const sig = signWebhookPayload(payload, secret);
    expect(verifyWebhookSignature(payload, sig, secret)).toBe(true);
    expect(verifyWebhookSignature(payload, "tampered_sig", secret)).toBe(false);
  });

  it("parses valid environment variables and rejects JWT secrets under 32 chars", () => {
    const parsed = parseEnv({
      DATABASE_URL: "postgresql://user:pass@127.0.0.1:5432/db",
      REDIS_URL: "redis://127.0.0.1:6379",
      JWT_SECRET: "a-very-long-valid-jwt-secret-key-2026",
    });
    expect(parsed.PORT).toBe(4000);

    expect(() =>
      parseEnv({
        DATABASE_URL: "postgresql://user:pass@127.0.0.1:5432/db",
        REDIS_URL: "redis://127.0.0.1:6379",
        JWT_SECRET: "too-short-secret",
      })
    ).toThrow();
  });
});
