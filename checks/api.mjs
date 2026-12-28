import assert from "node:assert/strict";
import { base, login, request } from "./client.mjs";
assert.equal((await request("/auth/me")).status, 401);
assert.equal(
  (await fetch(base + "/auth/login", { method: "POST" })).status,
  403,
);
assert.equal(
  (
    await request("/auth/login", "", {
      email: "priya@example.test",
      password: "wrong",
    })
  ).status,
  401,
);
const session = await login("priya@example.test");
assert.equal((await (await request("/auth/me", session)).json()).name, "Priya");
assert.equal((await request("/auth/logout", session, {})).status, 204);
assert.equal((await request("/auth/me", session)).status, 401);
console.log("Session restore, CSRF and revocation passed");
const a = await login("priya@example.test");
const b = await login("kai@example.test");
assert.equal((await request("/incidents")).status, 401);
const list = await (
  await request("/incidents?limit=1&severity=P0_CRITICAL", a)
).json();
assert.equal(list.items.length, 1);
const id = list.items[0].id;
assert.equal((await request("/incidents/" + id, a)).status, 200);
assert.equal((await request("/incidents/" + id, b)).status, 404);
assert.deepEqual((await (await request("/incidents", b)).json()).items, []);
for (const query of [
  "limit=0",
  "status=unknown",
  "workspaceId=spoof",
  "cursor=nope",
]) {
  assert.equal((await request("/incidents?" + query, b)).status, 400);
}
console.log("Tenant list and direct lookup passed");
