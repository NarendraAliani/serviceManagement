import type { FastifyPluginAsync } from "fastify";
import crypto from "node:crypto";

declare module "fastify" {
  interface FastifyRequest {
    requestId: string;
  }
}

export const requestContextPlugin: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", async (req) => {
    const incoming = req.headers["x-request-id"];
    req.requestId =
      typeof incoming === "string" && incoming.length > 0
        ? incoming
        : crypto.randomUUID();
  });
};

