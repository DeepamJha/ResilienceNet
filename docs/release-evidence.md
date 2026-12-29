# Release evidence · local only

[Branch](https://github.com/DeepamJha/ResilienceNet/tree/feature/incident-desk-rn01) · [Verified code bd1a3da15c3d7fd68cdc02137000dbfa49197acd](https://github.com/DeepamJha/ResilienceNet/commit/bd1a3da15c3d7fd68cdc02137000dbfa49197acd) · [Green CI](https://github.com/DeepamJha/ResilienceNet/actions/runs/52356501230)

On 2026-12-29 a separate cloud checkout installed both locks, generated Prisma, applied three migrations to a fresh PostgreSQL 16.13 instance, seeded, passed typecheck, eight Vitest tests and both builds. The compiled server passed checks/api.mjs, ingest.mjs, ownership.mjs and browser.mjs with Chromium. The first [CI run](https://github.com/DeepamJha/ResilienceNet/actions/runs/52356187877) failed during Chromium installation on Ubuntu 26.04. Pinning Ubuntu 24.04 fixed that failure.

## Evidence from 2026-12-28

- The compiled start script served /health 200 during a real PostgreSQL stop. /ready changed from 200 to 503 and back to 200 after restart.
- [Fixture](../checks/fixtures.mjs) sends Checkout latency high, P0_CRITICAL, 2026-12-28T04:34:00.000Z with generated service and retry UUIDs. Ten parallel sends yielded one insert and nine repeats. A changed retry returned 409 with no partial insert. Ignoring the response to 100 reports and repeating them returned zero new rows and 100 duplicates.
- [Raw race](evidence/race.json) against 2895a5d. Run node checks/race.mjs. Twenty distinct users per run shared ten fresh incidents, with a separate login cookie per identity. Each round had one winner matching the durable owner and 19 conflicts. Nearest-rank p95 over 200 request durations was 43.25 ms. This includes local HTTP, authentication and database time.
- [Raw plans](evidence/plans.txt) from node checks/plans.mjs. At 100k synthetic rows the broad query used a parallel scan and sort in 26.009 ms. A trial index ordered by workspace, event time and ID returned the first 25 in 0.058 ms. The selective query used the existing status and severity index in both cases. The trial rolled back both the data and trial index, with zero fixture rows remaining at both sizes. These are single observations with cache effects.

## Limits

Docker Compose verification is BLOCKED in the cloud runner because Docker is absent. Standalone PostgreSQL and the CI service container exercised persistence. Redis is outside this request path. Windows execution, a full backup restore and an HTTPS deployment remain unverified. The demo is restricted to loopback. Rate limits apply per process and IP.

## Lost response and restart · 2026-12-29

[Source and walkthrough commit](https://github.com/DeepamJha/ResilienceNet/commit/57a76e9c35076fd60cc3aca0e12545b499b63594) · [Green CI](https://github.com/DeepamJha/ResilienceNet/actions/runs/52574903813)

Stop the local server first. Run `node checks/restart.mjs` on a free PORT with the compiled build and seeded database. A loopback proxy consumed a successful claim response and closed the downstream socket. The client received a network failure. After restarting the process, the original cookie retrieved CLAIMED with Priya as owner. Resolution persisted as RESOLVED. [Raw trace](evidence/recovery.json).

The [90-second walkthrough](evidence/walkthrough.mp4) covers signed-out replay, two competing browser sessions, resolution, reload and tenant isolation. Set WALKTHROUGH=1 and CAPTURE_DESK=1 with ffmpeg available and run node checks/browser.mjs to regenerate both artifacts. The normal smoke uses a 390px second session. Recording uses matching desktop widths for playback.
