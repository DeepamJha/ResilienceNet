import { PrismaClient } from "@prisma/client";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { base } from "./client.mjs";
export const db = new PrismaClient();
export async function fixture() {
  const user = await db.user.findUniqueOrThrow({
    where: { email: "priya@example.test" },
  });
  const key = "rn_live_" + randomBytes(20).toString("hex");
  const service = await db.monitoredService.create({
    data: {
      workspaceId: user.workspaceId,
      name: "Synthetic checkout",
      slug: randomUUID(),
      apiKeyHash: createHash("sha256").update(key).digest("hex"),
      apiKeyPrefix: key.slice(0, 12),
      webhookSecret: randomUUID(),
      endpointUrl: base,
      criticality: 10,
    },
  });
  const item = () => ({
    serviceId: service.id,
    clientSideId: randomUUID(),
    title: "Checkout latency high",
    severity: "P0_CRITICAL",
    occurredAt: "2026-12-28T04:34:00.000Z",
  });
  const send = (incidents) =>
    fetch(base + "/incidents/batch-sync", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ incidents }),
    });
  return {
    service,
    key,
    item,
    send,
    dispose: () => db.monitoredService.delete({ where: { id: service.id } }),
  };
}
