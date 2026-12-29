import { fixture, db } from "./fixtures.mjs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const f = await fixture();
try {
  const item = f.item();
  assert.deepEqual(await (await f.send([item])).json(), {
    created: 1,
    duplicates: 0,
  });
  assert.deepEqual(await (await f.send([item])).json(), {
    created: 0,
    duplicates: 1,
  });
  const result = spawnSync(process.platform === "win32" ? "python" : "python3", ["checks/browser.py"], {
    stdio: "inherit",
    env: process.env,
  });
  assert.equal(result.status, 0);
  const row = await db.incident.findFirstOrThrow({
    where: { serviceId: f.service.id },
    include: { claimedBy: true },
  });
  assert.equal(row.status, "RESOLVED");
  assert.equal(row.claimedBy.email, "priya@example.test");
  console.log("Database confirmed Priya and RESOLVED");
} finally {
  await f.dispose();
  await db.$disconnect();
}
