import { prisma } from "@sm/db/client";

export const notificationService = {
  enqueueTelegram: async (input: {
    tenantId: string;
    destinationChatId: string;
    text: string;
    idempotencyKey: string;
    userId?: string;
  }) => {
    return prisma.$transaction(async (tx) => {
      const delivery = await tx.notificationDelivery.create({
        data: {
          tenantId: input.tenantId,
          userId: input.userId,
          channel: "telegram",
          destination: input.destinationChatId,
          templateKey: "ad_hoc",
          idempotencyKey: input.idempotencyKey,
          status: "pending"
        }
      });

      await tx.outboxEvent.create({
        data: {
          tenantId: input.tenantId,
          topic: "notification.telegram.send",
          payload: {
            deliveryId: delivery.id,
            destinationChatId: input.destinationChatId,
            text: input.text
          }
        }
      });

      return delivery;
    });
  },

  listDeliveries: async (input: { tenantId: string; limit: number }) => {
    return prisma.notificationDelivery.findMany({
      where: { tenantId: input.tenantId },
      orderBy: { createdAt: "desc" },
      take: input.limit
    });
  }
};

