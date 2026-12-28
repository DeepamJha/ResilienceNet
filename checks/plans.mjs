import { db, fixture } from "./fixtures.mjs";
const f = await fixture();
try {
  const workspace = f.service.workspaceId;
  for (const size of [10000, 100000]) {
    await db
      .$transaction(
        async (tx) => {
          await tx.$executeRaw`INSERT INTO "Incident" (id,"clientSideId",title,"workspaceId","serviceId",severity,"occurredAt","updatedAt")
 SELECT gen_random_uuid()::text,gen_random_uuid()::text,'Synthetic checkout',${workspace},${f.service.id},
 (CASE WHEN n%100=0 THEN 'P0_CRITICAL' ELSE 'P2_NORMAL' END)::"Severity",
 timestamp '2026-12-28 10:04' - n * interval '1 second', now()
 FROM generate_series(1,${size}::integer) n`;
          await tx.$executeRaw`ANALYZE "Incident"`;
          for (const stage of ["before", "after"]) {
            if (stage === "after")
              await tx.$executeRaw`CREATE INDEX desk_trial_time ON "Incident" ("workspaceId","occurredAt" DESC,id DESC)`;
            for (const filter of ["selective", "broad"]) {
              const plan =
                filter === "selective"
                  ? await tx.$queryRaw`EXPLAIN (ANALYZE,BUFFERS) SELECT id,title,"occurredAt" FROM "Incident" WHERE "workspaceId"=${workspace} AND status='OPEN' AND severity='P0_CRITICAL' ORDER BY "occurredAt" DESC,id DESC LIMIT 25`
                  : await tx.$queryRaw`EXPLAIN (ANALYZE,BUFFERS) SELECT id,title,"occurredAt" FROM "Incident" WHERE "workspaceId"=${workspace} ORDER BY "occurredAt" DESC,id DESC LIMIT 25`;
              console.log(size, stage, filter);
              console.log(plan.map((row) => row["QUERY PLAN"]).join("\n"));
            }
          }
          throw new Error("discard trial");
        },
        { timeout: 90000 },
      )
      .catch((error) => {
        if (error.message !== "discard trial") throw error;
      });
    const remaining = await db.incident.count({
      where: { serviceId: f.service.id },
    });
    if (remaining) throw Error("Rollback failed");
    console.log("Rollback verified, fixture rows remaining", remaining);
  }
} finally {
  await f.dispose();
  await db.$disconnect();
}
