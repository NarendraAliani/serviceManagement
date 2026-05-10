import type { AddressInfo } from "node:net";

export async function startApi() {
  process.env.NODE_ENV = "test";
  process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? "silent";
  process.env.JWT_SECRET = process.env.JWT_SECRET ?? "0123456789abcdef0123456789abcdef";
  process.env.JWT_ISSUER = process.env.JWT_ISSUER ?? "servicemanagement";
  process.env.JWT_AUDIENCE = process.env.JWT_AUDIENCE ?? "servicemanagement";
  process.env.TENANT_HEADER = process.env.TENANT_HEADER ?? "x-tenant-id";
  process.env.REFRESH_COOKIE_SECURE = "false";
  process.env.REFRESH_COOKIE_NAME = process.env.REFRESH_COOKIE_NAME ?? "sm_refresh";
  process.env.PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL ?? "http://localhost";

  process.env.DATABASE_URL =
    process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/servicemanagement_test";
  process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:56379";
  process.env.TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN ?? "test-token";

  const { buildApp, parseEnv } = await import("../../apps/api/src/app");
  const env = parseEnv(process.env);
  const app = await buildApp(env);

  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    app,
    async stop() {
      await app.close();
    }
  };
}
