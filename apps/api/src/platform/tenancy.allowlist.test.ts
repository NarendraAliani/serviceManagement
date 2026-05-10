import { describe, expect, it } from "vitest";
import Fastify from "fastify";
import sensible from "@fastify/sensible";
import { tenancyPlugin } from "./tenancy.js";

describe("tenancyPlugin allowlist", () => {
  it("allows /v1/identity/login without tenant header", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(tenancyPlugin, { tenantHeader: "x-tenant-id" });
    app.post("/v1/identity/login", async () => ({ ok: true }));

    const res = await app.inject({ method: "POST", url: "/v1/identity/login" });
    expect(res.statusCode).toBe(200);
  });

  it("requires tenant header for other /v1 routes", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(tenancyPlugin, { tenantHeader: "x-tenant-id" });
    app.get("/v1/secure", async () => ({ ok: true }));

    const res = await app.inject({ method: "GET", url: "/v1/secure" });
    expect(res.statusCode).toBe(400);
  });
});

