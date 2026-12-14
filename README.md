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

---

## Local Setup & Verification Commands

### Prerequisites
- Node.js 20+ and npm
- Docker Desktop (PostgreSQL 16 + Redis 7)

### Setup Steps

1. **Copy environment template and adjust ports if needed:**
   ```bash
   cp .env.example .env
   ```
   > **Note:** If a local PostgreSQL instance is already listening on port `5432`, set `POSTGRES_PORT="5433"` and update `DATABASE_URL` in `.env` to use `127.0.0.1:5433`.

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start PostgreSQL 16 and Redis 7 containers:**
   ```bash
   docker compose up -d --wait
   docker compose ps
   ```

4. **Generate Prisma client, run migrations, and seed initial data:**
   ```bash
   npx prisma generate
   npm run db:migrate
   npm run db:seed
   ```

5. **Verify TypeScript compilation and tests:**
   ```bash
   npm run typecheck
   npm test
   ```

---

## Problems Encountered & Fixes

| Symptom / Error | Root Cause | Fix Applied |
| :--- | :--- | :--- |
| `TCP 0.0.0.0:5432 LISTENING` (host `postgresql-x64-19` service occupying port 5432) | Local Windows PostgreSQL service was already bound to `5432`, which collides with Docker Postgres default port mapping. | Set `POSTGRES_PORT="5433"` and updated `DATABASE_URL` in `.env` to `127.0.0.1:5433` so Docker Compose maps `127.0.0.1:5433:5432`. |
| `Error: P1000: Authentication failed against database server at 127.0.0.1, the provided database credentials for resilience_user are not valid.` | A pre-existing `resiliencenet_pgdata` Docker volume retained an older password, causing `postgres:16-alpine` to ignore the updated `POSTGRES_PASSWORD` in `.env`. | Recreated the Docker volumes cleanly with `docker compose down -v && docker compose up -d --wait` before running `npm run db:migrate`. |
| `prisma/seed.ts(130,7): error TS2322: Type '{ ... }[]' is not assignable to type 'JsonNull \| InputJsonValue'.` | Under `strict: true`, `Prisma.InputJsonValue` rejects `PlaybookNode[]` / `PlaybookEdge[]` because `Record<string, unknown>` and TS object types lack a strict JSON index signature. | Added a `toJsonValue` helper in `prisma/seed.ts` serializing via `JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue`. |
| `tsx prisma/seed.ts` does not auto-load `.env` unlike the `prisma` CLI | Running `npm run db:seed` directly via `tsx` skips Prisma CLI's automatic `.env` loading, leaving `DATABASE_URL` and `SEED_USER_PASSWORD` unset if not loaded explicitly. | Added `import "dotenv/config";` at the top of `prisma/seed.ts`. |
