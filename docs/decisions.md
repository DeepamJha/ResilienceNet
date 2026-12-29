# Why PostgreSQL decides ownership

Follow a request from src/server.ts through src/app.ts to src/incidents.ts. Only server.ts opens a port. A test can construct the Express app and supply a failing readiness read. In TypeScript, `Promise<T>` means the work finishes later with a value of type T. The Zod schema checks untrusted input at runtime. A TypeScript type alone disappears at build time.

## Why can a lock still overwrite an owner?

If both responders read OPEN before taking the lock, both may believe they won. The transaction selects the tenant row FOR UPDATE, checks its current status **after** acquiring the lock and writes the new owner before releasing it. The second transaction waits, sees CLAIMED and returns 409. A transaction without that status check can still overwrite the first owner. Keep network calls outside the lock.

A conditional UPDATE with OPEN in its WHERE clause also works. Zero affected rows then need a scoped lookup to distinguish missing from contested. The explicit read makes the owner/admin checks and failure codes easy to trace. A lock can wait under load and consumes a pool connection. The race timer includes HTTP and database work.

## What if the response disappears?

The sender keeps the same service key, clientSideId, event time and content. The compound unique index arbitrates overlapping inserts. The transaction rereads every key and compares immutable fields, including reports repeated inside a single batch. A difference aborts every new row. Changing the retry ID defeats deduplication.

For claims and resolution the browser fetches current state before another decision. A 409 can mean a competing winner. A 429 supplies Retry-After. A 500 includes a request ID and leaves the client uncertain about the commit. Automatic retries are limited to two network failures on reads. Mutations require an explicit decision.

## How would a failed job recover?

The current request finishes synchronously. Before commit PostgreSQL rolls back interrupted work. After commit the stable retry ID lets the sender verify the outcome. The existing WorkerJob schema is unused. A later notification worker would need a durable job written with the incident, a stable delivery ID, bounded retries after transient failures and human review for exhausted attempts. A crash after sending but before recording success would require downstream deduplication. These are design considerations for future work.

## Interview practice

1. Why does rechecking status under the lock matter? Trace two concurrent requests through the SQL.
2. Which fields must stay identical on replay? Change the title in checks/ingest.mjs and inspect the rollback assertion.
3. How would you distinguish a retryable 429 from a 500 after commit? Explain what the sender knows in each case.
4. Why can a workspace-leading index still need a sort? Compare the two plans in docs/evidence/plans.txt.

## Shared-load comparison on 2026-12-29 UTC

Both variants used the same seeded PostgreSQL 16.13 database, ten fresh incidents per variant and twenty independent login cookies. The row lock ran first. A separate ingestion benchmark used a second database and shared CPU. Reproduce the code comparison in a disposable checkout with the server stopped between variants.

```powershell
git switch -c experiment/claim-local 57a76e9
npm ci
npx prisma generate
npm run build
npm start
# In a second terminal
node checks/race.mjs
# Stop the first server with Ctrl+C before continuing
git show feature/incident-desk-rn01:docs/evidence/conditional.patch | git apply --unidiff-zero -
npm run build
npm start
# Repeat in the second terminal
node checks/race.mjs
```

| Variant | Request p95 | Approx. attempts/s during bursts | Ownership violations | Unexpected |
|---|---:|---:|---:|---:|
| [Row lock](evidence/rn.json) | 324.14 ms | 87.0 | 0 | 0 |
| [Conditional update](evidence/rn-conditional.json) | 274.40 ms | 96.7 | 0 | 0 |

Burst throughput divides 200 by the sum of the maximum request time in seconds from each trial. This assumes a simultaneous start and excludes fixture setup. Each round returned one 200 and nineteen 409s with the correct persisted owner. The earlier 43.25 ms p95 came from a separate run. Scheduling, connection waits and changing CPU load affect these numbers. A speed claim would require repeated trials under controlled load.

SELECT FOR UPDATE serializes contenders for one row. A guarded UPDATE can also wait until the winner commits and then reevaluates OPEN. HTTP timings cannot isolate database lock waits. The explicit lock keeps the checks for claim and resolution easy to trace.

## Rebuild exercise

In an isolated checkout, write a two-responder test with the expected winner count and a final database read. Implement the transaction from memory, then run checks/ownership.mjs and checks/race.mjs. Explain where the second request waits and which line rejects it. Next, run checks/restart.mjs with the server stopped. Draw a timeline showing the commit, dropped response, restart and read. Explain why a browser must check the owner before deciding whether to retry.
