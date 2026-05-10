import { userRepo } from "../infra/user-repo.prisma.js";
import { sessionRepo } from "../infra/session-repo.prisma.js";
import { refreshTokenRepo } from "../infra/refresh-token-repo.prisma.js";
import { hashPassword, verifyPassword } from "../domain/password.js";
import { newOpaqueToken, sha256Base64Url } from "../domain/tokens.js";
import {
  emailVerificationTokenRepo,
  passwordResetTokenRepo
} from "../infra/email-token-repo.prisma.js";

type JwtSigner = (claims: {
  sub: string;
  tenantId?: string;
  sessionId: string;
}) => Promise<string>;

export const authService = {
  register: async (input: {
    email: string;
    password: string;
    displayName?: string;
  }) => {
    const existing = await userRepo.findByEmail(input.email);
    if (existing) throw new Error("Email already registered.");
    const passwordHash = await hashPassword(input.password);
    return userRepo.create({
      email: input.email,
      passwordHash,
      displayName: input.displayName
    });
  },

  loginWithPassword: async (input: {
    email: string;
    password: string;
    tenantId?: string;
    deviceName?: string;
    userAgent?: string;
    ip?: string;
    signAccessJwt: JwtSigner;
    refreshTtlDays: number;
  }) => {
    const user = await userRepo.findByEmail(input.email);
    if (!user) throw new Error("Invalid credentials.");
    if (user.disabledAt) throw new Error("User disabled.");
    const ok = await verifyPassword(user.passwordHash, input.password);
    if (!ok) throw new Error("Invalid credentials.");

    const session = await sessionRepo.create({
      tenantId: input.tenantId,
      userId: user.id,
      deviceName: input.deviceName,
      userAgent: input.userAgent,
      ip: input.ip
    });

    const accessToken = await input.signAccessJwt({
      sub: user.id,
      tenantId: input.tenantId,
      sessionId: session.id
    });

    const familyId = newOpaqueToken(16);
    const refreshPlain = newOpaqueToken(32);
    const refreshHash = sha256Base64Url(refreshPlain);
    const expiresAt = new Date(Date.now() + input.refreshTtlDays * 86400_000);
    const refresh = await refreshTokenRepo.create({
      sessionId: session.id,
      tokenHash: refreshHash,
      familyId,
      expiresAt
    });

    return {
      user: { id: user.id, email: user.email, displayName: user.displayName },
      sessionId: session.id,
      accessToken,
      refreshPlain,
      refreshExpiresAt: refresh.expiresAt
    };
  },

  rotateRefresh: async (input: {
    refreshPlain: string;
    signAccessJwt: JwtSigner;
    refreshTtlDays: number;
  }) => {
    const tokenHash = sha256Base64Url(input.refreshPlain);
    const found = await refreshTokenRepo.findByHash(tokenHash);
    if (!found) throw new Error("Invalid refresh token.");
    if (found.revokedAt) {
      await refreshTokenRepo.revokeFamily(found.familyId);
      throw new Error("Refresh token reuse detected.");
    }
    if (found.rotatedAt) {
      await refreshTokenRepo.revokeFamily(found.familyId);
      throw new Error("Refresh token reuse detected.");
    }
    if (found.expiresAt.getTime() < Date.now()) throw new Error("Expired.");
    if (found.session.revokedAt) throw new Error("Session revoked.");

    const refreshPlainNext = newOpaqueToken(32);
    const refreshHashNext = sha256Base64Url(refreshPlainNext);
    const expiresAtNext = new Date(Date.now() + input.refreshTtlDays * 86400_000);
    const next = await refreshTokenRepo.create({
      sessionId: found.sessionId,
      tokenHash: refreshHashNext,
      familyId: found.familyId,
      expiresAt: expiresAtNext
    });
    await refreshTokenRepo.rotate(found.id, next.id);
    await sessionRepo.touch(found.sessionId);

    const accessToken = await input.signAccessJwt({
      sub: found.session.userId,
      tenantId: found.session.tenantId ?? undefined,
      sessionId: found.sessionId
    });

    return {
      accessToken,
      refreshPlain: refreshPlainNext,
      refreshExpiresAt: next.expiresAt
    };
  },

  logout: async (input: { refreshPlain?: string }) => {
    if (!input.refreshPlain) return;
    const tokenHash = sha256Base64Url(input.refreshPlain);
    const found = await refreshTokenRepo.findByHash(tokenHash);
    if (!found) return;
    await refreshTokenRepo.revoke(found.id);
  },

  requestEmailVerification: async (input: { userId: string; ttlMinutes: number }) => {
    const tokenPlain = newOpaqueToken(32);
    const tokenHash = sha256Base64Url(tokenPlain);
    const expiresAt = new Date(Date.now() + input.ttlMinutes * 60_000);
    await emailVerificationTokenRepo.create({ userId: input.userId, tokenHash, expiresAt });
    return { tokenPlain, expiresAt };
  },

  verifyEmail: async (input: { tokenPlain: string }) => {
    const tokenHash = sha256Base64Url(input.tokenPlain);
    const found = await emailVerificationTokenRepo.findByHash(tokenHash);
    if (!found) throw new Error("Invalid token.");
    if (found.usedAt) throw new Error("Token already used.");
    if (found.expiresAt.getTime() < Date.now()) throw new Error("Expired.");
    await emailVerificationTokenRepo.markUsed(found.id);
    await userRepo.markEmailVerified(found.userId);
  },

  requestPasswordReset: async (input: { email: string; ttlMinutes: number }) => {
    const user = await userRepo.findByEmail(input.email);
    if (!user) return { ok: true as const };
    const tokenPlain = newOpaqueToken(32);
    const tokenHash = sha256Base64Url(tokenPlain);
    const expiresAt = new Date(Date.now() + input.ttlMinutes * 60_000);
    await passwordResetTokenRepo.create({ userId: user.id, tokenHash, expiresAt });
    return { ok: true as const, tokenPlain, expiresAt };
  },

  resetPassword: async (input: { tokenPlain: string; newPassword: string }) => {
    const tokenHash = sha256Base64Url(input.tokenPlain);
    const found = await passwordResetTokenRepo.findByHash(tokenHash);
    if (!found) throw new Error("Invalid token.");
    if (found.usedAt) throw new Error("Token already used.");
    if (found.expiresAt.getTime() < Date.now()) throw new Error("Expired.");
    const passwordHash = await hashPassword(input.newPassword);
    await passwordResetTokenRepo.markUsed(found.id);
    await userRepo.updatePasswordHash(found.userId, passwordHash);
  }
};
