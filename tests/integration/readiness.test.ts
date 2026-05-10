import { afterAll, beforeAll, expect, test } from "vitest";
import { startApi } from "./_helpers/start-api";
import { httpJson } from "./_helpers/http";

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

test("GET /live returns ok=true", async () => {
  const res = await httpJson<{ ok: boolean }>(baseUrl, "/live");
  expect(res.status).toBe(200);
  expect(res.json.ok).toBe(true);
});

test("GET /ready is truthful (deps all true in healthy infra)", async () => {
  const res = await httpJson<{ ok: boolean; dependencies: Record<string, boolean> }>(baseUrl, "/ready");
  expect(res.status).toBe(200);
  expect(res.json.dependencies).toMatchObject({ postgres: true, redis: true, telegram: true });
  expect(res.json.ok).toBe(true);
});
