import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import crypto from "node:crypto";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: { userId: string; tenantId?: string; sessionId?: string };
  }
}

type Opts = {
  issuer: string;
  audience: string;
  secret: string;
  refreshCookieName: string;
  refreshCookieSecure: boolean;
};

const authPluginInner: FastifyPluginAsync<Opts> = async (app, opts) => {
  await app.register(cookie, {
    hook: "onRequest"
  });

  await app.register(jwt, {
    secret: opts.secret,
    sign: {
      issuer: opts.issuer,
      audience: opts.audience
    },
    verify: {
      issuer: opts.issuer,
      audience: opts.audience
    }
  });

  app.decorate("setRefreshCookie", function setRefreshCookie(
    reply: any,
    value: string,
    expiresAt: Date
  ) {
    reply.setCookie(opts.refreshCookieName, value, {
      path: "/v1/identity",
      httpOnly: true,
      sameSite: "lax",
      secure: opts.refreshCookieSecure,
      expires: expiresAt
    });
  });

  app.decorate("clearRefreshCookie", function clearRefreshCookie(reply: any) {
    reply.clearCookie(opts.refreshCookieName, { path: "/v1/identity" });
  });

  app.decorate("refreshCookieName", opts.refreshCookieName);

  app.decorate("csrfCookieName", "sm_csrf");

  app.decorate("setCsrfCookie", function setCsrfCookie(reply: any) {
    const token = crypto.randomBytes(16).toString("base64url");
    reply.setCookie("sm_csrf", token, {
      path: "/v1",
      httpOnly: false,
      sameSite: "lax",
      secure: opts.refreshCookieSecure
    });
    return token;
  });

  app.decorate("verifyCsrf", function verifyCsrf(req: any) {
    const cookieToken = req.cookies?.sm_csrf;
    const headerToken = req.headers["x-sm-csrf"];
    if (!cookieToken || typeof cookieToken !== "string") {
      throw app.httpErrors.forbidden("Missing CSRF cookie.");
    }
    if (!headerToken || typeof headerToken !== "string") {
      throw app.httpErrors.forbidden("Missing CSRF header.");
    }
    if (cookieToken !== headerToken) {
      throw app.httpErrors.forbidden("Invalid CSRF token.");
    }
  });

  app.decorate(
    "authenticateAccess",
    async function authenticateAccess(req: any) {
      const payload = await req.jwtVerify();
      req.authUser = {
        userId: payload.sub,
        tenantId: payload.tenantId,
        sessionId: payload.sessionId
      };
    }
  );
};

export const authPlugin = fp(authPluginInner, { name: "auth" });

declare module "fastify" {
  interface FastifyInstance {
    setRefreshCookie: (reply: any, value: string, expiresAt: Date) => void;
    clearRefreshCookie: (reply: any) => void;
    authenticateAccess: (req: any) => Promise<void>;
    refreshCookieName: string;
    csrfCookieName: string;
    setCsrfCookie: (reply: any) => string;
    verifyCsrf: (req: any) => void;
  }
}
