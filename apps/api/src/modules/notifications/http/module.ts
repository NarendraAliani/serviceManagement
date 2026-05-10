import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { notificationService } from "../app/notification-service.js";

export const notificationsHttpModule: FastifyPluginAsync = async (app) => {
  app.get("/notifications/deliveries", async (req) => {
    const tenantId = req.tenantId!;
    await app.requirePermissions(["notification.read"])(req);
    const q = z.object({ limit: z.coerce.number().min(1).max(100).default(25) }).parse(req.query);
    const rows = await notificationService.listDeliveries({ tenantId, limit: q.limit });
    return { deliveries: rows };
  });

  app.post("/notifications/telegram/test", async (req, reply) => {
    const tenantId = req.tenantId!;
    await app.requirePermissions(["notification.send"])(req);
    const body = z
      .object({
        chatId: z.string().min(1),
        text: z.string().min(1).max(4096),
        idempotencyKey: z.string().min(8).max(120)
      })
      .parse(req.body);

    const delivery = await notificationService.enqueueTelegram({
      tenantId,
      destinationChatId: body.chatId,
      text: body.text,
      idempotencyKey: body.idempotencyKey,
      userId: req.authUser?.userId
    });

    return reply.code(202).send({ deliveryId: delivery.id });
  });
};
