import { describe, expect, it } from "vitest";
import Fastify from "fastify";
import sensible from "@fastify/sensible";
import { tenancyPlugin } from "./tenancy.js";

describe("tenancyPlugin", () => {
  it("rejects requests without tenant header", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(tenancyPlugin, { tenantHeader: "x-tenant-id" });
    app.get("/v1/anything", async () => ({ ok: true }));

    const res = await app.inject({ method: "GET", url: "/v1/anything" });
    expect(res.statusCode).toBe(400);
  });

  it("accepts requests with valid tenant uuid", async () => {
    const app = Fastify();
    await app.register(sensible);
    await app.register(tenancyPlugin, { tenantHeader: "x-tenant-id" });
    app.get("/v1/anything", async () => ({ ok: true }));

    const res = await app.inject({
      method: "GET",
      url: "/v1/anything",
      headers: { "x-tenant-id": "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" }
    });
    expect(res.statusCode).toBe(200);
  });
});

