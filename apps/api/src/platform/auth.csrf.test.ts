import { describe, expect, it } from "vitest";
import Fastify from "fastify";
import sensible from "@fastify/sensible";
import { authPlugin } from "./auth.js";

describe("authPlugin CSRF", () => {
  it("rejects when CSRF header missing", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(authPlugin, {
      issuer: "x",
      audience: "y",
      secret: "0123456789abcdef0123456789abcdef",
      refreshCookieName: "sm_refresh",
      refreshCookieSecure: false
    });
    app.post("/v1/identity/refresh", async (req) => {
      app.verifyCsrf(req);
      return { ok: true };
    });

    const res = await app.inject({
      method: "POST",
      url: "/v1/identity/refresh",
      headers: { cookie: "sm_csrf=abc" }
    });
    expect(res.statusCode).toBe(403);
  });

  it("accepts when CSRF header matches cookie", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(authPlugin, {
      issuer: "x",
      audience: "y",
      secret: "0123456789abcdef0123456789abcdef",
      refreshCookieName: "sm_refresh",
      refreshCookieSecure: false
    });
    app.post("/v1/identity/refresh", async (req) => {
      app.verifyCsrf(req);
      return { ok: true };
    });

    const res = await app.inject({
      method: "POST",
      url: "/v1/identity/refresh",
      headers: { cookie: "sm_csrf=abc", "x-sm-csrf": "abc" }
    });
    expect(res.statusCode).toBe(200);
  });
});

