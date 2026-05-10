import "dotenv/config";
import { z } from "zod";
import { prisma } from "@sm/db/client";
import { telegramSendMessage } from "../modules/notifications/infra/telegram-provider.js";

const env = z
  .object({
    TELEGRAM_BOT_TOKEN: z.string().min(1),
    OUTBOX_BATCH_SIZE: z.coerce.number().min(1).max(200).default(50)
  })
  .parse(process.env);

function nextAttempt(attempts: number): Date {
  const backoffSeconds = Math.min(60 * 30, Math.pow(2, attempts) * 5);
  return new Date(Date.now() + backoffSeconds * 1000);
}

async function processOne(event: {
  id: string;
  tenantId: string;
  topic: string;
  payload: any;
  attempts: number;
}) {
  if (event.topic === "notification.telegram.send") {
    const p = z
      .object({
        deliveryId: z.string().uuid(),
        destinationChatId: z.string().min(1),
        text: z.string().min(1)
      })
      .parse(event.payload);

    await telegramSendMessage({
      botToken: env.TELEGRAM_BOT_TOKEN,
      chatId: p.destinationChatId,
      text: p.text
    });

    await prisma.notificationDelivery.update({
      where: { id: p.deliveryId },
      data: { status: "sent", sentAt: new Date(), attempts: { increment: 1 } }
    });
    return;
  }

  throw new Error(`Unhandled outbox topic: ${event.topic}`);
}

async function main() {
  const claimed = await prisma.$transaction(async (tx) => {
    const rows = (await tx.$queryRaw`
      SELECT "id"
      FROM "OutboxEvent"
      WHERE "status" = 'pending'
        AND ("nextAttemptAt" IS NULL OR "nextAttemptAt" <= NOW())
      ORDER BY "createdAt" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${env.OUTBOX_BATCH_SIZE}
    `) as Array<{ id: string }>;

    if (!rows.length) return [];

    await tx.outboxEvent.updateMany({
      where: { id: { in: rows.map((r) => r.id) }, status: "pending" },
      data: { status: "processing" }
    });

    return tx.outboxEvent.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      orderBy: { createdAt: "asc" }
    });
  });

  for (const e of claimed) {
    try {
      await processOne({
        id: e.id,
        tenantId: e.tenantId,
        topic: e.topic,
        payload: e.payload,
        attempts: e.attempts
      });

      await prisma.outboxEvent.update({
        where: { id: e.id },
        data: { status: "processed", processedAt: new Date() }
      });
    } catch (err: any) {
      const msg = err?.message ? String(err.message) : "unknown error";
      await prisma.outboxEvent.update({
        where: { id: e.id },
        data: {
          status: "pending",
          attempts: { increment: 1 },
          nextAttemptAt: nextAttempt(e.attempts + 1),
          payload: e.payload
        }
      });
      if (e.topic === "notification.telegram.send") {
        const parsed = z
          .object({ deliveryId: z.string().uuid() })
          .safeParse(e.payload);
        if (parsed.success) {
          await prisma.notificationDelivery.update({
            where: { id: parsed.data.deliveryId },
            data: {
              status: "failed",
              lastError: msg,
              attempts: { increment: 1 }
            }
          });
        }
      }
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
