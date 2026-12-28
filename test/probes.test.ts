import { test, expect } from "vitest";
import { once } from "node:events";
import { AddressInfo } from "node:net";
import { createApp } from "../src/app";

test("liveness survives database failure and readiness recovers", async () => {
  let offline = true;
  const server = createApp(async () => {
    if (offline) throw Error("private connection detail");
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  try {
    expect((await fetch(url + "/health")).status).toBe(200);
    const down = await fetch(url + "/ready");
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ ready: false });
    offline = false;
    expect((await fetch(url + "/ready")).status).toBe(200);
  } finally {
    server.close();
  }
});
