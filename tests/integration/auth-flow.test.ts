import { afterAll, beforeAll, expect, test } from "vitest";
import { startApi } from "./_helpers/start-api";
import { httpJson, httpNoBody, type CookieJar } from "./_helpers/http";

let baseUrl = "";
let stop: (() => Promise<void>) | undefined;

beforeAll(async () => {
  const started = await startApi();
  baseUrl = started.baseUrl;
  stop = started.stop;
});

afterAll(async () => {
  await stop?.();
});

test("register -> login -> refresh rotation -> reuse detection -> logout", async () => {
  const email = `u_${Date.now()}@example.com`;
  const password = "P@ssw0rd-1234";

  const reg = await httpJson<{ id: string; email: string }>(baseUrl, "/v1/identity/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  expect(reg.status).toBe(201);

  const jar: CookieJar = new Map();

  const login = await httpJson<{ accessToken: string; user: { id: string; email: string } }>(
    baseUrl,
    "/v1/identity/login",
    {
      method: "POST",
      jar,
      body: JSON.stringify({ email, password, deviceName: "itest" })
    }
  );
  expect(login.status).toBe(200);
  expect(login.json.accessToken).toBeTypeOf("string");

  const csrf = jar.get("sm_csrf");
  const refresh1 = jar.get("sm_refresh");
  expect(csrf).toBeTruthy();
  expect(refresh1).toBeTruthy();

  const rotate1 = await httpJson<{ accessToken: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf! }
  });
  expect(rotate1.status).toBe(200);

  const refresh2 = jar.get("sm_refresh");
  expect(refresh2).toBeTruthy();
  expect(refresh2).not.toEqual(refresh1);

  // Replay / reuse attack: force old refresh back into cookie jar and attempt refresh.
  jar.set("sm_refresh", refresh1!);
  const replay = await httpJson<{ message?: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf! }
  });
  expect(replay.status).toBeGreaterThanOrEqual(400);

  // Logout should revoke current session refresh (best-effort).
  jar.set("sm_refresh", refresh2!);
  const logout = await httpNoBody(baseUrl, "/v1/identity/logout", {
    method: "POST",
    jar,
    headers: { "x-sm-csrf": csrf! }
  });
  expect(logout.status).toBe(204);
});

test("CSRF protection: refresh requires x-csrf header", async () => {
  const email = `u_${Date.now()}@example.com`;
  const password = "P@ssw0rd-1234";

  await httpJson(baseUrl, "/v1/identity/register", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });

  const jar: CookieJar = new Map();
  const login = await httpJson(baseUrl, "/v1/identity/login", {
    method: "POST",
    jar,
    body: JSON.stringify({ email, password })
  });
  expect(login.status).toBe(200);

  const noCsrf = await httpJson<{ message?: string }>(baseUrl, "/v1/identity/refresh", {
    method: "POST",
    jar
  });
  expect(noCsrf.status).toBeGreaterThanOrEqual(400);
});
