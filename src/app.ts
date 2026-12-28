import express from "express";
import { randomUUID } from "node:crypto";
import { prisma } from "./lib/prisma";

async function readDatabase() {
  await prisma.$queryRaw`SELECT 1`;
}

export function createApp(probe = readDatabase) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const start = performance.now();
    const requestId = randomUUID();
    res.locals.requestId = requestId;
    res.set("X-Request-Id", requestId).set("Cache-Control", "no-store");
    res.on("finish", () =>
      console.info(
        JSON.stringify({
          requestId,
          method: req.method,
          route: req.route?.path,
          status: res.statusCode,
          ms: Math.round(performance.now() - start),
        }),
      ),
    );
    next();
  });
  app.get("/health", (_req, res) => res.json({ alive: true }));
  app.get("/ready", async (_req, res) => {
    try {
      await probe();
      res.json({ ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });
  app.use(express.static("apps/web/dist"));
  return app;
}
