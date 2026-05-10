import { prisma } from "@sm/db/client";

export const emailVerificationTokenRepo = {
  create: async (input: { userId: string; tokenHash: string; expiresAt: Date }) => {
    return prisma.emailVerificationToken.create({ data: input });
  },
  findByHash: async (tokenHash: string) => {
    return prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
  },
  markUsed: async (id: string) => {
    return prisma.emailVerificationToken.update({
      where: { id },
      data: { usedAt: new Date() }
    });
  }
};

export const passwordResetTokenRepo = {
  create: async (input: { userId: string; tokenHash: string; expiresAt: Date }) => {
    return prisma.passwordResetToken.create({ data: input });
  },
  findByHash: async (tokenHash: string) => {
    return prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  },
  markUsed: async (id: string) => {
    return prisma.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
  }
};

