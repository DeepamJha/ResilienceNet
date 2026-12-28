# ResilienceNet checkpoints

## RN-00 · 0ea8027 · 2026-12-28

Started at 45e105f. npm ci, Prisma generation, initial migration, seed and six baseline tests passed with Node 24 and disposable PostgreSQL 16.13. Port 5433 is consistent across Compose and .env.example. The seed no longer prints raw service keys. Node loads tsx directly because this runner prohibits Unix sockets. Docker Compose remains unverified here.

## RN-01 · Process and database probes

The HTTP test first failed because src/app.ts was absent. The factory accepts a database probe for deterministic failure testing. Only server.ts opens the process listener. Check the compiled entry with npm start and request /health and /ready.
