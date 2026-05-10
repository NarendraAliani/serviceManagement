import { prisma } from "@sm/db/client";

export const userRepo = {
  findByEmail: async (email: string) => {
    return prisma.user.findUnique({ where: { email } });
  },
  findById: async (id: string) => {
    return prisma.user.findUnique({ where: { id } });
  },
  create: async (input: {
    email: string;
    passwordHash: string;
    displayName?: string;
  }) => {
    return prisma.user.create({ data: input });
  },
  markEmailVerified: async (userId: string) => {
    return prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() }
    });
  },
  updatePasswordHash: async (userId: string, passwordHash: string) => {
    return prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }
};

