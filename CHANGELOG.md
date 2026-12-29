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

Next verification covers controlled load, recorded replay and restart. See docs/release-evidence.md.
