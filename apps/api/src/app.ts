/// <reference types="node" />
import Fastify, { type FastifyInstance } from "fastify";
import sensible from "@fastify/sensible";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { z } from "zod";
import { requestContextPlugin } from "./platform/request-context.js";
import { tenancyPlugin } from "./platform/tenancy.js";
import { authPlugin } from "./platform/auth.js";
import { rbacPlugin } from "./platform/rbac.js";
import { redisPlugin } from "./platform/redis.js";
import { healthPlugin } from "./platform/health.js";
import { tenantHttpModule } from "./modules/tenants/http/module.js";
import { identityHttpModule } from "./modules/identity/http/module.js";
import { notificationsHttpModule } from "./modules/notifications/http/module.js";

export type AppEnv = {
  NODE_ENV: string;
  PORT: number;
  LOG_LEVEL: string;
  TENANT_HEADER: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;
  JWT_SECRET: string;
  REFRESH_COOKIE_NAME: string;
  REFRESH_COOKIE_SECURE: boolean;
  PUBLIC_BASE_URL: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_DEFAULT_CHAT_ID?: string;
  REDIS_URL: string;
};

export function parseEnv(input: Record<string, string | undefined>): AppEnv {
  return z
    .object({
      NODE_ENV: z.string().default("development"),
      PORT: z.coerce.number().default(3000),
      LOG_LEVEL: z.string().default("info"),
      TENANT_HEADER: z.string().default("x-tenant-id"),
      JWT_ISSUER: z.string().default("servicemanagement"),
      JWT_AUDIENCE: z.string().default("servicemanagement"),
      JWT_SECRET: z.string().min(16),
      REFRESH_COOKIE_NAME: z.string().default("sm_refresh"),
      REFRESH_COOKIE_SECURE: z.coerce.boolean().default(false),
      PUBLIC_BASE_URL: z.string().url().default("http://localhost:3000"),
      TELEGRAM_BOT_TOKEN: z.string().optional(),
      TELEGRAM_DEFAULT_CHAT_ID: z.string().optional(),
      REDIS_URL: z.string().default("redis://localhost:6379")
    })
    .parse(input);
}

export async function buildApp(env: AppEnv): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL
    }
  });

  await app.register(sensible);
  await app.register(rateLimit, {
    max: 300,
    timeWindow: "1 minute"
  });
  await app.register(swagger, {
    openapi: {
      info: { title: "ServiceManagement API", version: "0.0.0" }
    }
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  await app.register(requestContextPlugin);
  await app.register(tenancyPlugin, { tenantHeader: env.TENANT_HEADER });
  await app.register(redisPlugin, { url: env.REDIS_URL });
  await app.register(authPlugin, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    secret: env.JWT_SECRET,
    refreshCookieName: env.REFRESH_COOKIE_NAME,
    refreshCookieSecure: env.REFRESH_COOKIE_SECURE
  });
  await app.register(rbacPlugin);

  await app.register(healthPlugin, {
    redis: async () => {
      const pong = await app.redis.ping();
      return pong === "PONG";
    },
    telegram: async () => Boolean(env.TELEGRAM_BOT_TOKEN)
  });

  await app.register(tenantHttpModule, { prefix: "/v1" });
  await app.register(identityHttpModule, { prefix: "/v1" });
  await app.register(notificationsHttpModule, { prefix: "/v1" });

  app.get("/health", async () => ({ ok: true }));

  return app;
}
