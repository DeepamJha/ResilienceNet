import { limit } from "./rate";
import { incidents } from "./incidents";
import { auth } from "./auth";
import { errors } from "./http";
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
  app.use((req, res, next) => {
    if (
      req.method === "POST" &&
      req.path !== "/incidents/batch-sync" &&
      req.get("X-Desk") !== "1"
    ) {
      res.status(403).json({
        error: "Missing browser header",
        requestId: res.locals.requestId,
      });
      return;
    }
    next();
  });
  app.use("/auth/login", limit(40));
  app.use("/incidents/batch-sync", limit(2000, 1000));
  app.use("/incidents", limit(2500, 1000));
  app.use(express.json({ limit: "1mb" }));
  app.use("/auth", auth);
  app.use("/incidents", incidents);
  app.use(errors);
  app.use(express.static("apps/web/dist"));
  app.get(["/login", "/dashboard"], (_req, res) =>
    res.sendFile("apps/web/dist/index.html", { root: process.cwd() }),
  );
  return app;
}
