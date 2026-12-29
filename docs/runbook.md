# Local incident desk runbook

Follow the root README in an isolated checkout. Use PowerShell with Python available as python on Windows and python3 on Linux. Set CHROME_BIN only to override Playwright's installed browser. The browser test opens independent profiles, ingests a fixture twice and removes its temporary service at exit. Run one copy at a time against a disposable seeded database.

## Configuration

Use NODE_ENV=development for the loopback demo. PORT defaults to 4000. POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB and POSTGRES_PORT must match DATABASE_URL. Host port 5433 maps to container port 5432. REDIS_PORT and REDIS_URL default to 6379. The inherited validator requires JWT_SECRET of at least 32 characters even though browser sessions use opaque random cookies. WAL_FILE_PATH is reserved. SEED_USER_PASSWORD applies only on first creation. Production cookies require HTTPS. Never expose the sample database or use its credentials for real data.

## Recovery drills

- Run `docker compose stop postgres` in the disposable project. Request `curl.exe -i http://127.0.0.1:4000/health` and repeat for /ready. Expect 200 and 503 respectively. Run `docker compose up -d --wait postgres`, then repeat /ready for 200. Refresh the desk before trying a mutation again.
- A Redis outage has no effect on current incident transactions. There is no background runner to restart. A failed batch rolls back in PostgreSQL. If the sender lost its acknowledgment, resend the exact payload with the same key. A changed payload requires investigation. See checks/ingest.mjs.
- For 429, wait for Retry-After. For 500, correlate X-Request-Id with server logs and inspect current state. Logs contain route templates, latency and outcome. Avoid copying cookies or service credentials into tickets.
- Restart the API with Ctrl+C and `npm start`. Refresh an existing profile within 30 minutes to check session and ownership persistence. If a legacy seed shows an OPEN row with an owner, use a new disposable database for the demo.

## Protect state

Before a migration, take a PostgreSQL custom-format backup using pg_dump -Fc against the intended database. Restore to a separate empty database using pg_restore --exit-on-error and compare workspace, incident and session counts before cutover. Keep backups private. Test migrations there with npx prisma migrate deploy. Revert the application to a compatible build in a separate checkout if smoke tests fail. Earlier clients that assume a global retry ID are incompatible once two services share an ID. Keep the compound constraint and roll forward with a compatible client.

For a fresh demo use a separate Compose project name with free host ports after stopping the previous disposable containers. Fixed container names in Compose must be free. A fresh database and a new seed are the reset path. Keep the previous volume for rollback. Never reset a shared database. The transactional rollback checks in checks/plans.mjs are independent from backup restoration.
