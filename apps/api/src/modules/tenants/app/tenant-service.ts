import { prisma } from "@sm/db/client";
import { hashPassword } from "../../identity/domain/password.js";

export const tenantService = {
  onboard: async (input: {
    tenant: { name: string; slug: string };
    owner: { email: string; password: string; displayName?: string };
  }) => {
    const existing = await prisma.tenant.findUnique({ where: { slug: input.tenant.slug } });
    if (existing) throw new Error("Tenant slug already exists.");

    const userExisting = await prisma.user.findUnique({ where: { email: input.owner.email } });
    if (userExisting) throw new Error("Owner email already exists.");

    const passwordHash = await hashPassword(input.owner.password);

    return prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: { name: input.tenant.name, slug: input.tenant.slug }
      });
      const user = await tx.user.create({
        data: {
          email: input.owner.email,
          passwordHash,
          displayName: input.owner.displayName
        }
      });
      await tx.tenantMember.create({
        data: { tenantId: tenant.id, userId: user.id, roleKey: "tenant_admin" }
      });
      await tx.garage.create({
        data: { tenantId: tenant.id, name: `${tenant.name} Main Garage` }
      });
      return { tenant, ownerUserId: user.id };
    });
  }
};

