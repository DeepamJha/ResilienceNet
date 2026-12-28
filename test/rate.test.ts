import { expect, test } from "vitest";
import { once } from "node:events";
import { AddressInfo } from "node:net";
import express from "express";
import { limit } from "../src/rate";
import { errors, route } from "../src/http";
test("throttle reports delay and unexpected errors stay private", async () => {
  const app = express();
  app.use((_req, res, next) => {
    res.locals.requestId = "fixture";
    next();
  });
  app.use(limit(1));
  app.get(
    "/",
    route(async () => {
      throw Error("private");
    }),
  );
  app.use(errors);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    const failed = await fetch(url);
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({
      error: "Request failed",
      requestId: "fixture",
    });
    const limited = await fetch(url);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
  } finally {
    server.close();
  }
});
