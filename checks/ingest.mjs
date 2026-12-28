import assert from "node:assert/strict";
import { db, fixture } from "./fixtures.mjs";
import { request } from "./client.mjs";
const a = await fixture(),
  b = await fixture();
try {
  const item = a.item();
  const count = () => db.incident.count({ where: { serviceId: a.service.id } });
  assert.equal((await request("/incidents/batch-sync", "", {})).status, 401);
  for (const invalid of [
    [],
    Array.from({ length: 101 }, a.item),
    [item, { ...item, title: "" }],
  ]) {
    assert.equal((await a.send(invalid)).status, 400);
  }
  assert.equal((await a.send([item, b.item()])).status, 403);
  assert.equal(await count(), 0);
  const results = await Promise.all(
    Array.from({ length: 10 }, async () => (await a.send([item])).json()),
  );
  assert.equal(
    results.filter((r) => r.created === 1 && r.duplicates === 0).length,
    1,
  );
  assert.equal(
    results.filter((r) => r.created === 0 && r.duplicates === 1).length,
    9,
  );
  assert.equal(
    (await a.send([a.item(), { ...item, title: "Changed" }])).status,
    409,
  );
  assert.equal(await count(), 1);
  const row = await db.incident.findFirstOrThrow({
    where: { serviceId: a.service.id },
  });
  assert.equal(row.occurredAt.toISOString(), item.occurredAt);
  assert.equal(
    (await (await b.send([{ ...item, serviceId: b.service.id }])).json())
      .created,
    1,
  );
  const batch = Array.from({ length: 100 }, a.item);
  await a.send(batch); // Discard acknowledgment before retry.
  assert.deepEqual(await (await a.send(batch)).json(), {
    created: 0,
    duplicates: 100,
  });
  assert.equal(await count(), 101);
  console.log(
    "10 concurrent sends, 1 insert, 9 repeats. Changed retry rolled back. 100-row replay preserved 101 rows.",
  );
} finally {
  await a.dispose();
  await b.dispose();
  await db.$disconnect();
}
