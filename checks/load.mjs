import autocannon from "autocannon";
import { base } from "./client.mjs";
import { db, fixture } from "./fixtures.mjs";
import { setTimeout as delay } from "node:timers/promises";
const f = await fixture();
const replay = f.item();
const count = () => db.incident.count({ where: { serviceId: f.service.id } });
async function measure(mode, duration, trial) {
  const before = await count();
  const times = [];
  const totals = { created: 0, duplicates: 0, conflicts: 0, other: 0 };
  const result = await new Promise((resolve, reject) => {
    const run = autocannon(
      {
        url: base,
        connections: 4,
        duration,
        pipelining: 1,
        requests: [
          {
            method: "POST",
            path: "/incidents/batch-sync",
            headers: {
              "content-type": "application/json",
              authorization: "Bearer " + f.key,
            },
            setupRequest(req) {
              req.body = JSON.stringify({
                incidents: [mode === "write" ? f.item() : replay],
              });
              return req;
            },
            onResponse(status, body) {
              if (status === 409) totals.conflicts++;
              else if (status !== 200) totals.other++;
              else {
                const value = JSON.parse(body);
                totals.created += value.created;
                totals.duplicates += value.duplicates;
              }
            },
          },
        ],
      },
      (err, data) => (err ? reject(err) : resolve(data)),
    );
    run.on("response", (_client, status, _size, ms) => {
      if (status === 200) times.push(ms);
    });
  });
  await delay(500);
  const delta = (await count()) - before;
  times.sort((a, b) => a - b);
  const percentile = (p) => times[Math.ceil(times.length * p) - 1];
  const {
    start,
    finish,
    errors,
    timeouts,
    statusCodeStats,
    latency,
    requests,
  } = result;
  console.log(
    JSON.stringify({
      mode,
      trial,
      start,
      finish,
      seconds: result.duration,
      connections: 4,
      successRps: times.length / result.duration,
      p50: percentile(0.5),
      p95: percentile(0.95),
      ...totals,
      delta,
      unacknowledged: delta - totals.created,
      errors,
      timeouts,
      statusCodeStats,
      latency,
      requests,
    }),
  );
  if (
    !times.length ||
    delta < totals.created ||
    (mode === "replay" && delta !== 0)
  )
    throw Error("Reconciliation failed");
}
try {
  await f.send([replay]);
  for (const mode of ["write", "replay"]) {
    await measure(mode, 3, 0);
    for (let i = 1; i <= 3; i++) await measure(mode, 30, i);
  }
} finally {
  await f.dispose();
  await db.$disconnect();
}
