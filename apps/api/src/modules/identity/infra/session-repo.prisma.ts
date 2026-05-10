import { prisma } from "@sm/db/client";

export const sessionRepo = {
  create: async (input: {
    tenantId?: string;
    userId: string;
    deviceName?: string;
    userAgent?: string;
    ip?: string;
  }) => {
    return prisma.session.create({ data: input });
  },
  touch: async (sessionId: string) => {
    return prisma.session.update({
      where: { id: sessionId },
      data: { lastSeenAt: new Date() }
    });
  },
  revoke: async (sessionId: string) => {
    return prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() }
    });
  },
  listForUser: async (userId: string) => {
    return prisma.session.findMany({
      where: { userId },
      orderBy: { lastSeenAt: "desc" }
    });
  }
};

