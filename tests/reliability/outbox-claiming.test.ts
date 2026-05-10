import { afterAll, beforeAll, expect, test } from "vitest";

let prisma: typeof import("@sm/db/client").prisma;

// This suite validates the SKIP LOCKED claiming strategy by running concurrent claim loops.
// Requires infra stack + migrated schema.

beforeAll(async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/servicemanagement_test";
  const db = await import("@sm/db/client");
  prisma = db.prisma;
  // Clean slate
  await prisma.outboxEvent.deleteMany({});
  await prisma.notificationDelivery.deleteMany({});
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function claimBatch(limit: number): Promise<string[]> {
  const claimed = await prisma.$transaction(async (tx) => {
    const rows = (await tx.$queryRaw`
      SELECT "id"
      FROM "OutboxEvent"
      WHERE "status" = 'pending'
      ORDER BY "createdAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${limit}
    `) as Array<{ id: string }>;

    if (!rows.length) return [];
    await tx.outboxEvent.updateMany({
      where: { id: { in: rows.map((r) => r.id) }, status: "pending" },
      data: { status: "processing" }
    });
    return rows.map((r) => r.id);
  });
  return claimed;
}

test("concurrent claimers do not double-claim (best-effort exactly-once)", async () => {
  const total = 50;
  await prisma.outboxEvent.createMany({
    data: Array.from({ length: total }).map((_, i) => ({
      tenantId: "00000000-0000-0000-0000-000000000000",
      topic: "notification.telegram.send",
      payload: { deliveryId: "00000000-0000-0000-0000-000000000000", destinationChatId: "x", text: `t${i}` },
      status: "pending",
      attempts: 0
    }))
  });

  const worker = async () => {
    const claimedIds: string[] = [];
    for (;;) {
      const batch = await claimBatch(7);
      if (!batch.length) break;
      claimedIds.push(...batch);
    }
    return claimedIds;
  };

  const [a, b, c] = await Promise.all([worker(), worker(), worker()]);
  const all = [...a, ...b, ...c];
  expect(new Set(all).size).toBe(all.length);
  expect(all.length).toBe(total);
});
