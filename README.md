# Can two engineers claim one incident?

Open the signed-out page and select **Replay race** to inspect one synthetic checkout incident. The 20 cells show recorded HTTP responses. The highlighted responder matches the owner read back from PostgreSQL. Run `node checks/race.mjs` against a disposable seeded server to repeat it.

| API revision | Concurrent logins | Trials | Ownership violations | Unexpected outcomes | Claim p95 |
|---|---:|---:|---:|---:|---:|
| 2895a5d | 20 | 10 | 0 | 0 | 43.25 ms |

Each trial produced one 200 and nineteen 409s. This was a loopback test on PostgreSQL 16.13. [Raw results](docs/evidence/race.json) · [Decision and interview guide](docs/decisions.md) · [Release evidence](docs/release-evidence.md) · [Ticket history](CHANGELOG.md)

[Watch the 90-second local walkthrough](docs/evidence/walkthrough.mp4)

![Priya owns the checkout incident](docs/evidence/desk.png)

## Run from zero

Use Node 24, npm, PowerShell and Docker Desktop with Compose v2. In a new checkout use only disposable data. The API binds to 127.0.0.1. The sample values in .env.example are public local fixtures.

```powershell
git clone -b feature/incident-desk-rn01 https://github.com/DeepamJha/ResilienceNet.git
Set-Location ResilienceNet
Copy-Item .env.example .env
npm ci
npm ci --prefix apps/web
docker compose up -d --wait
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run typecheck
npm test
npm run build
npm run build --prefix apps/web
npm start
```

Open [the desk](http://127.0.0.1:4000/login). Use priya@example.test and oncall@acme.dev in separate browser profiles with the local SEED_USER_PASSWORD. Both should see the open sample. Claim as Priya, click the stale Claim in the other profile and inspect the winner. Resolve as Priya and reload. Kai at kai@example.test sees a separate empty workspace.

For the complete intake demo, run these checks in a second terminal. Browser automation uses Python 3.12 and Playwright as test tools. Each script creates temporary synthetic fixtures as needed.

```powershell
node checks/api.mjs
node checks/ingest.mjs
node checks/ownership.mjs
node checks/race.mjs
python -m pip install playwright==1.51.0
python -m playwright install chromium
node checks/browser.mjs
```

On Windows set the Python executable as described in the [runbook](docs/runbook.md). Development uses `npm run dev` and `npm run dev --prefix apps/web` in separate terminals.

## The path of one report

```mermaid
flowchart LR
  A[Service key] --> B[Express and Zod]
  B --> C[PostgreSQL batch transaction]
  C --> D[One incident per service and retry ID]
  E[React desk] --> F[Session and workspace]
  F --> G[Scoped list and locked transitions]
  G --> D
```

A checkout failure at 04:34 UTC displays as 10:04 IST even when the sender retries later. A changed retry returns 409 and rolls back the batch. The owner or a workspace admin can resolve a claimed incident. The desk rereads state after a contested change.

This release covers synchronous intake and responder actions. Redis 7 is available in Compose for future work. There is no notification worker or escalation service in this release. The interface uses original CSS, system fonts and synthetic fixtures. No third-party design assets were used.

**Release checkpoint** · The [recording](docs/evidence/walkthrough.mp4), [restart trace](docs/evidence/recovery.json), [comparison](docs/decisions.md) and [load results](docs/release-evidence.md) cover RN-12 through RN-14. Run `node checks/evidence.mjs` to verify saved counts and p95 values. Run `node checks/restart.mjs` with the compiled server stopped to reproduce a dropped claim response.
