import { afterAll, beforeAll, expect, test } from "vitest";
import { startApi } from "../integration/_helpers/start-api";
import { httpJson } from "../integration/_helpers/http";
import { dockerStart, dockerStop } from "../integration/_helpers/docker-compose";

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

test("/ready stays truthful when Redis is down and recovers after restart", async () => {
  dockerStop("redis");

  const down = await httpJson<{ ok: boolean; dependencies: Record<string, boolean> }>(baseUrl, "/ready");
  expect(down.status).toBe(200);
  expect(down.json.dependencies.redis).toBe(false);
  expect(down.json.ok).toBe(false);

  dockerStart("redis");

  // allow reconnect
  for (let i = 0; i < 20; i++) {
    const up = await httpJson<{ ok: boolean; dependencies: Record<string, boolean> }>(baseUrl, "/ready");
    if (up.json.dependencies.redis === true) {
      expect(up.json.dependencies.postgres).toBe(true);
      expect(up.json.ok).toBe(true);
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("redis did not recover within timeout; /ready stayed false");
});

test("/ready stays truthful when Postgres is down and recovers after restart", async () => {
  dockerStop("postgres");

  const down = await httpJson<{ ok: boolean; dependencies: Record<string, boolean> }>(baseUrl, "/ready");
  expect(down.status).toBe(200);
  expect(down.json.dependencies.postgres).toBe(false);
  expect(down.json.ok).toBe(false);

  dockerStart("postgres");

  for (let i = 0; i < 30; i++) {
    const up = await httpJson<{ ok: boolean; dependencies: Record<string, boolean> }>(baseUrl, "/ready");
    if (up.json.dependencies.postgres === true) {
      expect(up.json.dependencies.redis).toBe(true);
      expect(up.json.ok).toBe(true);
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("postgres did not recover within timeout; /ready stayed false");
});

