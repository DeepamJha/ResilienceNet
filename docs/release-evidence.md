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

## RN-12 · Controlled intake measurements, 2026-12-29 UTC

[Raw Autocannon output and reconciliation](evidence/load.ndjson) · [Workload at 1695a91](https://github.com/DeepamJha/ResilienceNet/commit/1695a91f978b4123ccc39b98be7c58d53e5bf6f0) · [Restart and browser CI](https://github.com/DeepamJha/ResilienceNet/actions/runs/52610235579)

Use a disposable PostgreSQL 16 database, seed and start the compiled server per README. Run `node checks/load.mjs` in a second terminal. Each line is one trial. Trial zero is a three-second warm-up for each mode. Each measured trial targets 30 seconds, four loopback connections, one in-flight request per connection and one incident per request. Fresh writes vary the UUID. Replays reuse one previously inserted report. The script removes its synthetic service afterward.

| Trial | Success/s | p50 ms | p95 ms | Created replies | Duplicate replies | Row delta |
|---|---:|---:|---:|---:|---:|---:|
| Write 1 | 80.3 | 36.52 | 133.36 | 2415 | 0 | 2419 |
| Write 2 | 113.5 | 25.97 | 89.00 | 3420 | 0 | 3424 |
| Write 3 | 117.0 | 21.16 | 98.32 | 3519 | 0 | 3523 |
| Replay 1 | 135.5 | 20.53 | 79.44 | 0 | 4080 | 0 |
| Replay 2 | 158.2 | 16.49 | 69.06 | 0 | 4764 | 0 |
| Replay 3 | 119.7 | 24.70 | 84.63 | 0 | 3606 | 0 |

All six measured trials recorded zero HTTP conflicts, other non-200s, transport errors and timeouts. Each write trial had **four more commits than counted successful responses** at the 500 ms reconciliation read. This is consistent with requests still in flight at cutoff. Only responses counted before cutoff contribute to success/s. All 12,450 acknowledged replays added zero rows.

These are synthetic loopback observations on shared cloud CPU with Node 24 and PostgreSQL 16.13. The comparison experiment overlapped part of the writes. Do not extrapolate these numbers to production capacity. Run `node checks/evidence.mjs` to verify the saved counts and recompute the race percentiles. The raw load file retains histogram summaries and per-trial nearest-rank latency results.
