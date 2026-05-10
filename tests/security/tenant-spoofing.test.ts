import { afterAll, beforeAll, expect, test } from "vitest";
import { startApi } from "../integration/_helpers/start-api";
import { httpJson } from "../integration/_helpers/http";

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

test("tenant header enforcement: protected route rejects missing tenant header", async () => {
  const res = await httpJson<{ message?: string }>(
    baseUrl,
    "/v1/notifications/deliveries?limit=1",
    { method: "GET" }
  );
  expect(res.status).toBeGreaterThanOrEqual(400);
});

test("forged tenant header does not grant access without auth", async () => {
  const res = await httpJson<{ message?: string }>(baseUrl, "/v1/notifications/deliveries?limit=5", {
    method: "GET",
    headers: { "x-tenant-id": "00000000-0000-0000-0000-000000000000" }
  });
  expect(res.status).toBeGreaterThanOrEqual(401);
});
