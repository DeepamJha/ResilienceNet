import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { base, login, request } from "./client.mjs";
import { db, fixture } from "./fixtures.mjs";

async function start() {
  const server = spawn(process.execPath, ["dist/src/server.js"], {
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 60; i++) {
    await delay(150);
    if (server.exitCode !== null) throw Error("Start failed. Use a free PORT.");
    try {
      if ((await fetch(base + "/ready")).ok) return server;
    } catch {}
  }
  server.kill();
  throw Error("Readiness timed out");
}
async function stop(server) {
  const done = once(server, "exit");
  server.kill();
  await done;
}
let server = await start();
const f = await fixture();
try {
  const cookie = await login("priya@example.test");
  const item = f.item();
  assert.equal((await f.send([item])).status, 200);
  const row = await db.incident.findFirstOrThrow({
    where: { serviceId: f.service.id },
  });
  const path = "/incidents/" + row.id;
  let upstream;
  const proxy = createServer(async (_req, res) => {
    try {
      const response = await request(path + "/claim", cookie, {});
      upstream = response.status;
      await response.text();
    } finally {
      res.destroy();
    }
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  try {
    await assert.rejects(
      fetch("http://127.0.0.1:" + proxy.address().port, { method: "POST" }),
      TypeError,
    );
    assert.equal(upstream, 200);
  } finally {
    proxy.close();
  }
  await stop(server);
  server = await start();
  const after = await (await request(path, cookie)).json();
  assert.equal(after.status, "CLAIMED");
  assert.equal(after.claimedBy.name, "Priya");
  assert.equal((await request(path + "/resolve", cookie, {})).status, 200);
  const final = await db.incident.findUniqueOrThrow({ where: { id: row.id } });
  assert.equal(final.status, "RESOLVED");
  console.log(
    JSON.stringify({
      date: new Date(),
      upstream,
      client: "connection dropped",
      afterRestart: after.status,
      owner: after.claimedBy.name,
      durable: final.status,
    }),
  );
} finally {
  if (server.exitCode === null && server.signalCode === null)
    await stop(server);
  await f.dispose();
  await db.$disconnect();
}
