import { db, fixture } from "./fixtures.mjs";
import { login, request } from "./client.mjs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const f = await fixture();
const run = randomUUID();
const trials = [];
const durations = [];
try {
  const template = await db.user.findUniqueOrThrow({
    where: { email: "priya@example.test" },
  });
  const people = Array.from({ length: 20 }, (_, i) => ({
    id: randomUUID(),
    name: "Responder " + (i + 1),
    email: run + "-" + i + "@example.test",
    passwordHash: template.passwordHash,
    workspaceId: template.workspaceId,
  }));
  await db.user.createMany({ data: people });
  const cookies = await Promise.all(
    people.map((person) => login(person.email)),
  );
  assert.equal(new Set(cookies).size, 20);
  for (let trial = 1; trial <= 10; trial++) {
    const item = f.item();
    assert.equal((await f.send([item])).status, 200);
    const where = {
      serviceId_clientSideId: {
        serviceId: item.serviceId,
        clientSideId: item.clientSideId,
      },
    };
    const { id } = await db.incident.findUniqueOrThrow({ where });
    const results = await Promise.all(
      cookies.map(async (cookie, index) => {
        const start = performance.now();
        let status = 0;
        try {
          const response = await request(
            "/incidents/" + id + "/claim",
            cookie,
            {},
          );
          await response.text();
          status = response.status;
        } catch {
          status = 0;
        }
        const ms = Math.round((performance.now() - start) * 100) / 100;
        durations.push(ms);
        return { index, status, ms };
      }),
    );
    const row = await db.incident.findUniqueOrThrow({ where });
    const winners = results.filter((r) => r.status === 200);
    const conflicts = results.filter((r) => r.status === 409).length;
    const owner = people.findIndex((p) => p.id === row.claimedById);
    const valid =
      winners.length === 1 &&
      owner === winners[0].index &&
      row.status === "CLAIMED";
    trials.push({
      trial,
      results,
      owner,
      valid,
      conflicts,
      unexpected: 20 - conflicts - winners.length,
    });
  }
  durations.sort((a, b) => a - b);
  const summary = {
    date: new Date(),
    requests: durations.length,
    p95ms: durations[Math.ceil(0.95 * durations.length) - 1],
    violations: trials.filter((t) => !t.valid).length,
    unexpected: trials.reduce((total, t) => total + t.unexpected, 0),
  };
  console.log(JSON.stringify({ summary, trials }));
  assert.ok(trials.every((t) => t.valid && t.conflicts === 19));
} finally {
  await f.dispose();
  await db.user.deleteMany({ where: { email: { startsWith: run + "-" } } });
  await db.$disconnect();
}
