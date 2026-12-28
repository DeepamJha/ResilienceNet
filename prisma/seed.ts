import "dotenv/config";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { generateServiceApiKey } from "../src/lib/apiKey";
import { DEFAULT_PLAYBOOK_NODES, DEFAULT_PLAYBOOK_EDGES } from "./defaultPlaybook";

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function main() {
  console.log("Seeding ResilienceNet v1...");

  const rawPassword =
    process.env.SEED_USER_PASSWORD ?? crypto.randomBytes(12).toString("base64url");
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  // 1. Upsert Single Default Workspace
  const workspace = await prisma.workspace.upsert({
    where: { name: "Acme FinTech Startup" },
    update: {},
    create: { name: "Acme FinTech Startup" },
  });

  // 2. Upsert ADMIN and ON_CALL Users (update: {} preserves existing passwords)
  await prisma.user.upsert({
    where: { email: "admin@acme.dev" },
    update: {},
    create: {
      email: "admin@acme.dev",
      name: "Deepam (Admin)",
      passwordHash,
      role: "ADMIN",
      workspaceId: workspace.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "oncall@acme.dev" },
    update: {},
    create: {
      email: "oncall@acme.dev",
      name: "Rohan (On-Call)",
      passwordHash,
      role: "ON_CALL",
      workspaceId: workspace.id,
    },
  });

  const other = await prisma.workspace.upsert({
    where: { name: "Harbour Labs" },
    create: { name: "Harbour Labs" }, update: {},
  })
  for (const [name,email,workspaceId] of [
    ["Priya","priya@example.test",workspace.id],
    ["Kai","kai@example.test",other.id],
  ] as const) {
    await prisma.user.upsert({
      where: {email}, update: {}, create: { name,email,workspaceId,passwordHash },
    })
  }

  // 3. Upsert 3 Monitored Services with Generated Keys on First Run Only
  const serviceSpecs = [
    {
      name: "Stripe Payment Webhook Gateway",
      slug: "payment-gateway",
      endpointUrl: "http://127.0.0.1:4000/api/v1/mock-target/payments",
      criticality: 10,
    },
    {
      name: "Order Checkout API",
      slug: "checkout-api",
      endpointUrl: "http://127.0.0.1:4000/api/v1/mock-target/checkout",
      criticality: 8,
    },
    {
      name: "Auth & OTP Dispatcher",
      slug: "auth-service",
      endpointUrl: "http://127.0.0.1:4000/api/v1/mock-target/auth",
      criticality: 7,
    },
  ];

  const services = [];
  for (const spec of serviceSpecs) {
    const existing = await prisma.monitoredService.findUnique({
      where: { workspaceId_slug: { workspaceId: workspace.id, slug: spec.slug } },
    });

    if (existing) {
      services.push(existing);
    } else {
      const generatedKey = generateServiceApiKey();
      const webhookSecret = `whsec_${crypto.randomBytes(16).toString("hex")}`;
      const created = await prisma.monitoredService.create({
        data: {
          name: spec.name,
          slug: spec.slug,
          endpointUrl: spec.endpointUrl,
          apiKeyPrefix: generatedKey.prefix,
          apiKeyHash: generatedKey.hash,
          webhookSecret,
          criticality: spec.criticality,
          workspaceId: workspace.id,
        },
      });
      services.push(created);
    }
  }

  // 4. Upsert Sample Incident with Preserved occurredAt
  const primaryService = services[0];
  if (!primaryService) {
    throw new Error("Expected at least one MonitoredService to exist after seeding");
  }
  await prisma.incident.upsert({
    where: { serviceId_clientSideId: {serviceId: primaryService.id, clientSideId: "00000000-0000-4000-8000-000000000001"} },
    update: {},
    create: {
      clientSideId: "00000000-0000-4000-8000-000000000001",
      title: "502 Bad Gateway Spike on Stripe Webhook Receiver",
      summary: "38 failed webhook deliveries queued in DLQ over 60s window.",
      severity: "P0_CRITICAL",
      status: "OPEN",
      occurredAt: new Date(Date.now() - 5 * 60 * 1000),
      serviceId: primaryService.id,
      workspaceId: workspace.id,

    },
  });

  // 5. Upsert Default 5-Node Playbook (update: {} preserves user edits)
  await prisma.playbookWorkflow.upsert({
    where: {
      workspaceId_name: {
        workspaceId: workspace.id,
        name: "Production 500-Spike & DLQ Recovery Runbook",
      },
    },
    update: {},
    create: {
      name: "Production 500-Spike & DLQ Recovery Runbook",
      triggerType: "NOGINX_500_SPIKE",
      nodesJson: toJsonValue(DEFAULT_PLAYBOOK_NODES),
      edgesJson: toJsonValue(DEFAULT_PLAYBOOK_EDGES),
      workspaceId: workspace.id,
    },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
