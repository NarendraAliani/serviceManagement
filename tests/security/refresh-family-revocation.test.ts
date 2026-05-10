import crypto from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startApi } from "../integration/_helpers/start-api";
import { httpJson, type CookieJar } from "../integration/_helpers/http";

function sha256Base64Url(value: string): string {
  return crypto.createHash("sha256").update(value).digest("base64url");
}

let baseUrl = "";
let stopApi: (() => Promise<void>) | undefined;

beforeAll(async () => {
  const started = await startApi();
  baseUrl = started.baseUrl;
  stopApi = started.stop;
});

afterAll(async () => {
  await stopApi?.();
});

test("refresh token reuse revokes entire family (DB-inspected) and blocks further refresh", async () => {
  process.env.DATABASE_URL =
    process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/servicemanagement_test";
  const { prisma } = await import("@sm/db/client");

  const email = `u_${Date.now()}@example.com`;
  const password = "P@ssw0rd-1234";
  await httpJson(baseUrl, "/v1/identity/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });

  const jar: CookieJar = new Map();
  const login = await httpJson<{ accessToken: string }>(baseUrl, "/v1/identity/login", {
    method: "POST",
    jar,
    body: JSON.stringify({ email, password })
  });
  expect(login.status).toBe(200);

  const csrf = jar.get("sm_csrf")!;
  const refresh1 = jar.get("sm_refresh")!;

  const rotate1 = await httpJson<{ accessToken: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf }
  });
  expect(rotate1.status).toBe(200);
  const refresh2 = jar.get("sm_refresh")!;
  expect(refresh2).not.toEqual(refresh1);

  // Replay old refresh -> should trigger family revocation.
  jar.set("sm_refresh", refresh1);
  const replay = await httpJson<{ message?: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf }
  });
  expect(replay.status).toBeGreaterThanOrEqual(400);

  // DB inspection: locate familyId and ensure all tokens in family are revoked.
  const tokenHash1 = sha256Base64Url(refresh1);
  const row1 = await prisma.refreshToken.findUnique({ where: { tokenHash: tokenHash1 } });
  expect(row1).toBeTruthy();
  const familyId = row1!.familyId;

  const family = await prisma.refreshToken.findMany({ where: { familyId } });
  expect(family.length).toBeGreaterThanOrEqual(1);
  expect(family.every((t) => t.revokedAt !== null)).toBe(true);

  // After revocation, even the "current" refresh2 should now be rejected.
  jar.set("sm_refresh", refresh2);
  const after = await httpJson<{ message?: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf }
  });
  expect(after.status).toBeGreaterThanOrEqual(400);
});

