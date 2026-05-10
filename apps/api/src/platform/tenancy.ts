import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";

declare module "fastify" {
  interface FastifyRequest {
    tenantId?: string;
  }
}

const tenancyPluginInner: FastifyPluginAsync<{ tenantHeader: string }> = async (
  app,
  opts
) => {
  const headerName = opts.tenantHeader.toLowerCase();

  app.addHook("onRequest", async (req) => {
    const raw = req.headers[headerName];
    const tenantId =
      typeof raw === "string" && raw.length > 0 ? raw : undefined;
    if (tenantId) {
      req.tenantId = z.string().uuid().parse(tenantId);
    }
  });

  app.addHook("preHandler", async (req) => {
    if (req.url === "/health" || req.url.startsWith("/docs")) return;
    // Phase-2: allow identity bootstrap endpoints and tenant onboarding without a tenant context.
    if (
      req.url.startsWith("/v1/identity/login") ||
      req.url.startsWith("/v1/identity/register") ||
      req.url.startsWith("/v1/identity/refresh") ||
      req.url.startsWith("/v1/tenants/onboard")
    ) {
      return;
    }
    if (!req.tenantId) {
      throw app.httpErrors.badRequest("Missing tenant context (x-tenant-id).");
    }
  });
};

// Non-encapsulated plugin: tenancy must be enforced consistently across the whole API.
export const tenancyPlugin = fp(tenancyPluginInner, {
  name: "tenancy"
});
