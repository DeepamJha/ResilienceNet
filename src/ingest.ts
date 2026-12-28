import { route, Problem } from "./http";
import { BatchSyncRequestSchema } from "./types/contracts";
import { prisma } from "./lib/prisma";
import { hashApiKey } from "./lib/apiKey";

export const ingest = route(async (req, res) => {
  const raw = req
    .get("Authorization")
    ?.match(/^Bearer (rn_live_[a-f0-9]{40})$/)?.[1];
  if (!raw) throw new Problem(401, "Service key required");
  const service = await prisma.monitoredService.findUnique({
    where: { apiKeyHash: hashApiKey(raw) },
    select: { id: true, workspaceId: true },
  });
  if (!service) throw new Problem(401, "Unknown service");
  const { incidents } = BatchSyncRequestSchema.parse(req.body);
  if (incidents.some((item) => item.serviceId !== service.id))
    throw new Problem(403, "Service mismatch");
  // Acquire overlapping unique keys in a consistent order across batches.
  const data = incidents
    .map((item) => ({
      ...item,
      clientSideId: item.clientSideId.toLowerCase(),
      workspaceId: service.workspaceId,
      occurredAt: new Date(item.occurredAt),
    }))
    .sort((a, b) => a.clientSideId.localeCompare(b.clientSideId));
  const result = await prisma.$transaction(async (tx) => {
    const { count } = await tx.incident.createMany({
      data,
      skipDuplicates: true,
    });
    // At READ COMMITTED the next statement sees the winner of a concurrent insert.
    const rows = await tx.incident.findMany({
      where: {
        serviceId: service.id,
        clientSideId: { in: data.map((row) => row.clientSideId) },
      },
    });
    const byId = new Map(rows.map((row) => [row.clientSideId, row]));
    for (const item of data) {
      const row = byId.get(item.clientSideId);
      if (
        !row ||
        row.title !== item.title ||
        row.summary !== item.summary ||
        row.severity !== item.severity ||
        row.occurredAt.getTime() !== item.occurredAt.getTime()
      )
        throw new Problem(409, "Retry content changed");
    }
    return { created: count, duplicates: data.length - count };
  });
  res.json(result);
});
