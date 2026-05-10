import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import Redis from "ioredis";

type Opts = { url: string };

const redisInner: FastifyPluginAsync<Opts> = async (app, opts) => {
  const redis = new Redis(opts.url, {
    maxRetriesPerRequest: 1,
    lazyConnect: true
  });

  app.decorate("redis", redis);

  app.addHook("onClose", async () => {
    await redis.quit().catch(() => undefined);
  });
};

export const redisPlugin = fp(redisInner, { name: "redis" });

declare module "fastify" {
  interface FastifyInstance {
    redis: Redis;
  }
}

