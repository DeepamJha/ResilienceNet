# ResilienceNet

ResilienceNet is a multi-tenant, developer-first incident response and reliability platform inspired by:

- **PagerDuty**: Priority-tiered job queuing (`P0_CRITICAL`, `P1_HIGH`, `P2_NORMAL`), concurrency-safe incident claiming via row locks, SHA-256 hashed `rn_live_` service API keys, and constant-time HMAC-SHA256 webhook verification.
- **Incident.io**: A pluggable `TriageStrategy` contract with explicit evidence tags (`SEEN`, `INFERRED`, `UNKNOWN`) and DAG-based automated remediation playbooks (`TRIGGER -> LOG_QUERY -> TRIAGE -> CONDITION -> ACTION`) with human-in-the-loop approval gates.
- **Better Stack**: Tenant-scoped WebSocket event envelopes (`workspaceId` required on every frame) and offline-resilient incident batch synchronization preserving original client-side `occurredAt` timestamps.

---

## Architecture & Code Flow (Foundation Layer)

### 1. Multi-Tenant Data Model (`prisma/schema.prisma`)

Every operational table is scoped to a `Workspace` and indexed leading with `workspaceId` so tenant-scoped queries never scan across workspaces:

```text
Workspace (tenant root)
 ├── User (ADMIN | ON_CALL) ──[claimedItems]──▶ Incident
 ├── MonitoredService (apiKeyHash SHA-256, webhookSecret)
 │    ├── Incident (clientSideId unique, occurredAt preserved)
 │    ├── WebhookEvent ((serviceId, idempotencyKey) unique)
 │    └── AnomalyLog (statusCode, latencyMs, endpoint)
 ├── WorkerJob (priority, status, enqueuedAt sweeper flag)
 └── PlaybookWorkflow (nodesJson, edgesJson)
      └── PlaybookRun (status, currentNodeId, approvedById)
```

### 2. Contracts & State-Machine Guards (`src/types/contracts.ts`)

All runtime boundaries and state transitions are guarded by Zod schemas and explicit transition tables (`assertValidTransition`):

```text
WorkerJob States:
  QUEUED ──▶ RUNNING ──▶ SUCCESS
                │
                ├──▶ FAILED ──▶ QUEUED (retry)
                │      │
                │      └──▶ DLQ ──▶ QUEUED (manual replay)
                └──▶ DLQ

PlaybookRun States:
  RUNNING ──▶ AWAITING_APPROVAL ──▶ RUNNING (admin approved)
     │               │
     ├──▶ SUCCESS    └──▶ REJECTED (admin rejected)
     └──▶ FAILED
```

### 3. Crypto & Verification Flow (`src/lib/apiKey.ts`)

```text
Service API Key Provisioning / Lookup:
  generateServiceApiKey() ─▶ "rn_live_<40 hex chars>"
     ├── prefix (first 12 chars) ──▶ stored in MonitoredService.apiKeyPrefix
     └── hashApiKey(rawKey)      ──▶ SHA-256 hex stored in MonitoredService.apiKeyHash

Webhook Signature Verification:
  rawBody + secret ─▶ HMAC-SHA256 hex ─▶ crypto.timingSafeEqual(expected, actual)
```
