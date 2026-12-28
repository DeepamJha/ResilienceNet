import { ingest } from "./ingest";
import { Router } from "express";
import { z } from "zod";
import { viewer } from "./auth";
import { route, Problem } from "./http";
import { prisma } from "./lib/prisma";
import { IncidentStatusSchema, SeveritySchema } from "./types/contracts";

const filters = z
  .object({
    status: IncidentStatusSchema.optional(),
    severity: SeveritySchema.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().uuid().optional(),
  })
  .strict();
const select = {
  id: true,
  title: true,
  severity: true,
  status: true,
  occurredAt: true,
  claimedBy: { select: { id: true, name: true } },
} as const;
export const incidents = Router();
incidents.post("/batch-sync", ingest);
incidents.get(
  "/",
  route(async (req, res) => {
    const { workspaceId } = await viewer(req);
    const { status, severity, limit, cursor } = filters.parse(req.query);
    const anchor = cursor
      ? await prisma.incident.findFirst({
          where: { id: cursor, workspaceId },
          select: { occurredAt: true },
        })
      : null;
    if (cursor && !anchor) throw new Problem(400, "Invalid cursor");
    const items = await prisma.incident.findMany({
      where: {
        workspaceId,
        status,
        severity,
        ...(anchor && {
          OR: [
            { occurredAt: { lt: anchor.occurredAt } },
            { occurredAt: anchor.occurredAt, id: { lt: cursor } },
          ],
        }),
      },
      select,
      take: limit + 1,
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    });
    res.json({
      items: items.slice(0, limit),
      nextCursor: items.length > limit ? items[limit - 1]?.id : null,
    });
  }),
);
incidents.get(
  "/:id",
  route(async (req, res) => {
    const { workspaceId } = await viewer(req);
    const id = z.string().uuid().parse(req.params.id);
    const item = await prisma.incident.findFirst({
      where: { id, workspaceId },
      select,
    });
    if (!item) throw new Problem(404, "Incident unavailable");
    res.json(item);
  }),
);

for (const action of ["claim", "resolve"] as const) {
  incidents.post(
    "/:id/" + action,
    route(async (req, res) => {
      const user = await viewer(req);
      const id = z.string().uuid().parse(req.params.id);
      const updated = await prisma.$transaction(async (tx) => {
        const [row] = await tx.$queryRaw<
          { status: string; claimedById: string | null }[]
        >`
 SELECT status,"claimedById" FROM "Incident"
 WHERE id=${id} AND "workspaceId"=${user.workspaceId} FOR UPDATE`;
        if (!row) throw new Problem(404, "Incident unavailable");
        if (row.status !== (action === "claim" ? "OPEN" : "CLAIMED"))
          throw new Problem(
            409,
            "Incident changed. Refresh to see the current owner.",
          );
        if (
          action === "resolve" &&
          row.claimedById !== user.id &&
          user.role !== "ADMIN"
        )
          throw new Problem(403, "Only the owner or an admin can resolve");
        return tx.incident.update({
          where: { id, workspaceId: user.workspaceId },
          data:
            action === "claim"
              ? { status: "CLAIMED", claimedById: user.id }
              : { status: "RESOLVED" },
          select,
        });
      });
      res.json(updated);
    }),
  );
}
