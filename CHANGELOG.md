# ResilienceNet checkpoints

## RN-00 · 0ea8027 · 2026-12-28

Started at 45e105f. npm ci, Prisma generation, initial migration, seed and six baseline tests passed with Node 24 and disposable PostgreSQL 16.13. Port 5433 is consistent across Compose and .env.example. The seed no longer prints raw service keys. Node loads tsx directly because this runner prohibits Unix sockets. Docker Compose remains unverified here.

## RN-01 · Process and database probes

The HTTP test first failed because src/app.ts was absent. The factory accepts a database probe for deterministic failure testing. Only server.ts opens the process listener. Check the compiled entry with npm start and request /health and /ready.

## Verified branch history

| Ticket | GitHub commit | Change and acceptance evidence |
|---|---|---|
| RN-01 | f53513c, 3d17382 | Seven tests passed. Real database restart restored readiness. Chromium showed the live result. |
| RN-02 | 9f20a72, fdff744, fe60055 | Four seeded users, two tenants. Logout invalidated the session. Foreign ID returned 404. |
| RN-03/04 | fd2fc0b, f836bca | Scoped unique key, batch validation and atomic conflict handling passed on PostgreSQL. |
| RN-05/06 | 2895a5d, 089bfcd | Owner/admin transitions and ten concurrent trials passed. |
| RN-07/08 | a6e10e9, 41d3af3 | Three browser sessions, mobile overflow, stale claim refresh and durable resolution passed. |
| RN-09 | 11ce52e | Eight tests passed including retry guidance and redacted server errors. |
| RN-10 | f1104b3, bd1a3da | CI installer failed on Ubuntu 26.04, then passed on 24.04. |
| RN-11 | a0b4f52 | 10k and 100k broad/selective plans, transactional rollback verified. |
| RN-13 | 57a76e9 | 90-second recording and verified Chromium flow. The restricted demo runs on loopback. |
| RN-14 | c3a0b70 | Proxy dropped a successful claim reply, restart restored the original session and database owner. |
| RN-06 comparison | 5298089 | Under shared CPU load both transaction variants passed 10 × 20 attempts each. See docs/decisions.md. |
| RN-12 | 1695a91 | Autocannon workload uses four connections, two warm-ups and six timed trials. See docs/release-evidence.md for the observed counts. |

RN-14 release check · Run node checks/evidence.mjs for stored results. Run node checks/restart.mjs with the compiled server stopped, then start the app and follow the README for the live checks. Windows and Docker Compose remain the next environment checks.
