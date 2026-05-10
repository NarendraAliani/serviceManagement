import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { tenantService } from "../app/tenant-service.js";

export const tenantHttpModule: FastifyPluginAsync = async (app) => {
  app.post("/tenants/onboard", async (req, reply) => {
    const body = z
      .object({
        tenant: z.object({
          name: z.string().min(2).max(160),
          slug: z
            .string()
            .min(2)
            .max(60)
            .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
        }),
        owner: z.object({
          email: z.string().email(),
          password: z.string().min(8),
          displayName: z.string().min(1).max(120).optional()
        })
      })
      .parse(req.body);

    const result = await tenantService.onboard(body);
    return reply.code(201).send({
      tenantId: result.tenant.id,
      slug: result.tenant.slug,
      ownerUserId: result.ownerUserId
    });
  });
};

