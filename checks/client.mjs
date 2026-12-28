import "dotenv/config";
import assert from "node:assert/strict";
export const base = "http://127.0.0.1:" + (process.env.PORT || 4000);
export function request(path, cookie = "", body) {
  return fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: { cookie, "Content-Type": "application/json", "X-Desk": "1" },
    body: JSON.stringify(body),
  });
}
export async function login(email) {
  const response = await request("/auth/login", "", {
    email,
    password: process.env.SEED_USER_PASSWORD,
  });
  assert.equal(response.status, 200);
  const header = response.headers.get("set-cookie");
  assert.match(header, /HttpOnly/);
  assert.match(header, /SameSite=Strict/);
  assert.equal("passwordHash" in (await response.json()), false);
  return header.split(";")[0];
}
