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
