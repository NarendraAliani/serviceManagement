import { prisma } from "../src/client.js";
import { permissionKeys, rolePermissionMatrix } from "@sm/shared/rbac";

async function seedPermissions() {
  for (const key of permissionKeys) {
    await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key }
    });
  }
}

async function seedSystemRoles() {
  const systemRoles = Object.keys(rolePermissionMatrix) as Array<
    keyof typeof rolePermissionMatrix
  >;
  for (const key of systemRoles) {
    const existing = await prisma.role.findFirst({
      where: { tenantId: null, key }
    });

    if (existing) {
      await prisma.role.update({
        where: { id: existing.id },
        data: { name: key }
      });
    } else {
      await prisma.role.create({
        data: { tenantId: null, key, name: key }
      });
    }
  }

  for (const roleKey of systemRoles) {
    const role = await prisma.role.findFirst({
      where: { tenantId: null, key: roleKey }
    });
    if (!role) continue;
    const desired = new Set(rolePermissionMatrix[roleKey]);
    const perms = await prisma.permission.findMany({
      where: { key: { in: Array.from(desired) } }
    });
    for (const perm of perms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id }
      });
    }
  }
}

async function main() {
  await seedPermissions();
  await seedSystemRoles();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
