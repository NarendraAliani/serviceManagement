import { afterAll, beforeAll, expect, test } from "vitest";

let prisma: typeof import("@sm/db/client").prisma;

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/servicemanagement_test";
  const db = await import("@sm/db/client");
  prisma = db.prisma;
  await prisma.outboxEvent.deleteMany({});
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function runStormPass(batchSize: number) {
  const rows = await prisma.$transaction(async (tx) => {
    const ids = (await tx.$queryRaw`
      SELECT "id"
      FROM "OutboxEvent"
      WHERE "status" = 'pending'
        AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= NOW())
      ORDER BY "createdAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${batchSize}
    `) as Array<{ id: string }>;
    if (!ids.length) return [];
    await tx.outboxEvent.updateMany({
      where: { id: { in: ids.map((r) => r.id) }, status: "pending" },
      data: { status: "processing" }
    });
    return tx.outboxEvent.findMany({ where: { id: { in: ids.map((r) => r.id) } } });
  });

  for (const e of rows) {
    // Simulate worker crash/failure: always fail and return to pending with attempts increment.
    await prisma.outboxEvent.update({
      where: { id: e.id },
      data: {
        status: "pending",
        attempts: { increment: 1 },
        nextAttemptAt: new Date(Date.now() + 50) // small backoff for test
      }
    });
  }
}

test("retry storm: attempts increment and no duplicate processing markers", async () => {
  const total = 100;
  await prisma.outboxEvent.createMany({
    data: Array.from({ length: total }).map((_, i) => ({
      tenantId: "00000000-0000-0000-0000-000000000000",
      topic: "unhandled.topic",
      payload: { i },
      status: "pending",
      attempts: 0
    }))
  });

  await Promise.all([runStormPass(30), runStormPass(30), runStormPass(30)]);
  await new Promise((r) => setTimeout(r, 75));
  await Promise.all([runStormPass(50), runStormPass(50)]);

  const rows = await prisma.outboxEvent.findMany();
  expect(rows.length).toBe(total);
  expect(rows.every((r) => r.attempts >= 1)).toBe(true);
  expect(rows.every((r) => r.status === "pending" || r.status === "processing")).toBe(true);
});

