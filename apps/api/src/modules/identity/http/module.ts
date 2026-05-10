import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { authService } from "../app/auth-service.js";
import { tenantHeaderForDocs } from "../../tenants/http/tenant-header-docs.js";
import { sessionRepo } from "../infra/session-repo.prisma.js";

export const identityHttpModule: FastifyPluginAsync = async (app) => {
  app.post("/identity/register", async (req, reply) => {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(8),
        displayName: z.string().min(1).max(120).optional()
      })
      .parse(req.body);

    const user = await authService.register(body);
    return reply.code(201).send({ id: user.id, email: user.email });
  });

  app.post("/identity/login", async (req, reply) => {
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(1),
        deviceName: z.string().min(1).max(120).optional()
      })
      .parse(req.body);

    const tenantId = req.tenantId; // optional: tenancyPlugin enforces on most routes; login can be tenant-specific
    const result = await authService.loginWithPassword({
      email: body.email,
      password: body.password,
      tenantId,
      deviceName: body.deviceName,
      userAgent: req.headers["user-agent"],
      ip: req.ip,
      refreshTtlDays: 30,
      signAccessJwt: async (claims) => {
        return app.jwt.sign(
          { tenantId: claims.tenantId, sessionId: claims.sessionId },
          { subject: claims.sub, expiresIn: "15m" }
        );
      }
    });

    app.setRefreshCookie(reply, result.refreshPlain, result.refreshExpiresAt);
    app.setCsrfCookie(reply);
    return {
      accessToken: result.accessToken,
      user: result.user
    };
  });

  app.post("/identity/refresh", async (req, reply) => {
    app.verifyCsrf(req);
    const refreshPlain = (req.cookies as any)[app.refreshCookieName] ?? undefined;

    const rotated = await authService.rotateRefresh({
      refreshPlain,
      refreshTtlDays: 30,
      signAccessJwt: async (claims) => {
        return app.jwt.sign(
          { tenantId: claims.tenantId, sessionId: claims.sessionId },
          { subject: claims.sub, expiresIn: "15m" }
        );
      }
    });

    app.setRefreshCookie(reply, rotated.refreshPlain, rotated.refreshExpiresAt);
    return { accessToken: rotated.accessToken };
  });

  app.post("/identity/logout", async (req, reply) => {
    app.verifyCsrf(req);
    const refreshPlain = (req.cookies as any)[app.refreshCookieName] ?? undefined;
    await authService.logout({ refreshPlain });
    app.clearRefreshCookie(reply);
    return reply.code(204).send();
  });

  app.get("/identity/sessions", async (req) => {
    await app.requirePermissions(["identity.session.read"])(req);
    // Tenant scoping: sessions are user-owned; later restrict listing to tenant admins.
    const rows = await sessionRepo.listForUser(req.authUser!.userId);
    return { sessions: rows };
  });

  app.post("/identity/sessions/:id/revoke", async (req, reply) => {
    await app.requirePermissions(["identity.session.revoke"])(req);
    const params = z.object({ id: z.string().uuid() }).parse(req.params);
    await sessionRepo.revoke(params.id);
    return reply.code(204).send();
  });

  app.post("/identity/email/verify/request", async (req) => {
    await app.authenticateAccess(req);
    const result = await authService.requestEmailVerification({
      userId: req.authUser!.userId,
      ttlMinutes: 60
    });
    // Delivery via email provider is wired later. In development, return token for local testing.
    if (process.env.NODE_ENV === "development") return { token: result.tokenPlain };
    return { ok: true };
  });

  app.post("/identity/email/verify/confirm", async (req, reply) => {
    const body = z.object({ token: z.string().min(10) }).parse(req.body);
    await authService.verifyEmail({ tokenPlain: body.token });
    return reply.code(204).send();
  });

  app.post("/identity/password/reset/request", async (req) => {
    const body = z.object({ email: z.string().email() }).parse(req.body);
    const result = await authService.requestPasswordReset({
      email: body.email,
      ttlMinutes: 30
    });
    if (process.env.NODE_ENV === "development" && "tokenPlain" in result) {
      return { ok: true, token: (result as any).tokenPlain };
    }
    return { ok: true };
  });

  app.post("/identity/password/reset/confirm", async (req, reply) => {
    const body = z
      .object({ token: z.string().min(10), newPassword: z.string().min(8) })
      .parse(req.body);
    await authService.resetPassword({
      tokenPlain: body.token,
      newPassword: body.newPassword
    });
    return reply.code(204).send();
  });

  // Docs hint: tenancy header is required for tenant-scoped identity operations (later).
  void tenantHeaderForDocs;
};
