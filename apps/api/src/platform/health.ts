import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { prisma } from "@sm/db/client";

type Checks = {
  redis?: () => Promise<boolean>;
  telegram?: () => Promise<boolean>;
};

const healthInner: FastifyPluginAsync<Checks> = async (app, checks) => {
  app.get("/live", async () => ({ ok: true }));

  app.get("/ready", async () => {
    const results: Record<string, boolean> = {};

    try {
      await prisma.$queryRaw`SELECT 1`;
      results.postgres = true;
    } catch {
      results.postgres = false;
    }

    if (checks.redis) {
      try {
        results.redis = await checks.redis();
      } catch {
        results.redis = false;
      }
    } else {
      results.redis = false;
    }

    if (checks.telegram) {
      try {
        results.telegram = await checks.telegram();
      } catch {
        results.telegram = false;
      }
    } else {
      results.telegram = false;
    }

    const ok = Object.values(results).every(Boolean);
    return { ok, dependencies: results };
  });
};

export const healthPlugin = fp(healthInner, { name: "health" });

