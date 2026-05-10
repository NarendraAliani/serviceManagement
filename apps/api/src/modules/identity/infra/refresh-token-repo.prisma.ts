import { prisma } from "@sm/db/client";

export const refreshTokenRepo = {
  create: async (input: {
    sessionId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }) => {
    return prisma.refreshToken.create({ data: input });
  },
  findByHash: async (tokenHash: string) => {
    return prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { session: true }
    });
  },
  rotate: async (tokenId: string, replacedById: string) => {
    return prisma.refreshToken.update({
      where: { id: tokenId },
      data: { rotatedAt: new Date(), replacedById }
    });
  },
  revokeFamily: async (familyId: string) => {
    return prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  },
  revoke: async (tokenId: string) => {
    return prisma.refreshToken.update({
      where: { id: tokenId },
      data: { revokedAt: new Date() }
    });
  }
};

