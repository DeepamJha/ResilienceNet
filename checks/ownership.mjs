import assert from "node:assert/strict";
import { login, request } from "./client.mjs";
import { db, fixture } from "./fixtures.mjs";
const f = await fixture();
try {
  const priya = await login("priya@example.test"),
    kai = await login("kai@example.test"),
    rohan = await login("oncall@acme.dev"),
    admin = await login("admin@acme.dev");
  await f.send([f.item(), f.item()]);
  const rows = await db.incident.findMany({
    where: { serviceId: f.service.id },
  });
  for (const [index, row] of rows.entries()) {
    const post = async (action, cookie) =>
      (await request("/incidents/" + row.id + "/" + action, cookie, {})).status;
    assert.equal(await post("claim", kai), 404);
    assert.equal(await post("resolve", priya), 409);
    assert.equal(await post("claim", priya), 200);
    assert.equal(await post("claim", rohan), 409);
    assert.equal(await post("resolve", kai), 404);
    assert.equal(await post("resolve", rohan), 403);
    assert.equal(await post("resolve", index ? admin : priya), 200);
    assert.equal(await post("claim", priya), 409);
    const final = await db.incident.findUniqueOrThrow({
      where: { id: row.id },
      include: { claimedBy: true },
    });
    assert.equal(final.status, "RESOLVED");
    assert.equal(final.claimedBy.email, "priya@example.test");
  }
  console.log(
    "Owner and admin resolution, tenant isolation and terminal state passed",
  );
} finally {
  await f.dispose();
  await db.$disconnect();
}
