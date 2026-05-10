import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { permissions } from "../modules/rbac/domain/permissions.js";
import type { PermissionKey } from "../modules/rbac/domain/permissions.js";
import { rolePermissionMatrix } from "../modules/rbac/domain/permissions.js";
import { prisma } from "@sm/db/client";

declare module "fastify" {
  interface FastifyRequest {
    permissions?: Set<PermissionKey>;
  }
}

const rbacPluginInner: FastifyPluginAsync = async (app) => {
  app.decorateRequest("permissions", null);

  app.decorate("loadPermissions", async function loadPermissions(req: any) {
    if (!req.authUser) throw app.httpErrors.unauthorized("Not authenticated.");
    const tenantId = req.tenantId ?? req.authUser.tenantId;
    if (!tenantId) {
      req.permissions = new Set(rolePermissionMatrix.super_admin);
      return;
    }
    const member = await prisma.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId, userId: req.authUser.userId } }
    });
    const roleKey =
      (member?.roleKey as keyof typeof rolePermissionMatrix | undefined) ??
      "customer";
    req.permissions = new Set(rolePermissionMatrix[roleKey] ?? []);
  });

  app.decorate(
    "authorize",
    async function authorize(req: any, required: PermissionKey[]) {
      const current = req.permissions;
      if (!current) throw app.httpErrors.unauthorized("Not authenticated.");
      for (const key of required) {
        if (!permissions.has(key)) {
          throw app.httpErrors.internalServerError(
            `Unknown permission key: ${key}`
          );
        }
        if (!current.has(key)) {
          throw app.httpErrors.forbidden("Forbidden.");
        }
      }
    }
  );

  app.decorate("requirePermissions", function requirePermissions(required: PermissionKey[]) {
    return async (req: any) => {
      await app.authenticateAccess(req);
      await app.loadPermissions(req);
      await app.authorize(req, required);
    };
  });
};

export const rbacPlugin = fp(rbacPluginInner, { name: "rbac" });

declare module "fastify" {
  interface FastifyInstance {
    loadPermissions: (req: any) => Promise<void>;
    authorize: (req: any, required: PermissionKey[]) => Promise<void>;
    requirePermissions: (required: PermissionKey[]) => (req: any) => Promise<void>;
  }
}
