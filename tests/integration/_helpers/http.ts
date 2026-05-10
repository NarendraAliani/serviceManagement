export type CookieJar = Map<string, string>;

export function jarFromSetCookie(headers: Headers, jar: CookieJar = new Map()): CookieJar {
  const setCookie = headers.getSetCookie?.() ?? [];
  for (const line of setCookie) {
    const [kv] = line.split(";");
    const idx = kv.indexOf("=");
    if (idx <= 0) continue;
    const k = kv.slice(0, idx).trim();
    const v = kv.slice(idx + 1).trim();
    jar.set(k, v);
  }
  return jar;
}

export function cookieHeader(jar: CookieJar): string {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

export async function httpJson<T>(
  baseUrl: string,
  path: string,
  init: RequestInit & { jar?: CookieJar } = {}
): Promise<{ status: number; json: T; headers: Headers; jar: CookieJar }> {
  const jar = init.jar ?? new Map();
  const headers = new Headers(init.headers ?? {});
  if (jar.size) headers.set("cookie", cookieHeader(jar));
  if (!headers.has("content-type") && init.body) headers.set("content-type", "application/json");

  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  jarFromSetCookie(res.headers, jar);
  const json = (await res.json()) as T;
  return { status: res.status, json, headers: res.headers, jar };
}

export async function httpNoBody(
  baseUrl: string,
  path: string,
  init: RequestInit & { jar?: CookieJar } = {}
): Promise<{ status: number; headers: Headers; jar: CookieJar }> {
  const jar = init.jar ?? new Map();
  const headers = new Headers(init.headers ?? {});
  if (jar.size) headers.set("cookie", cookieHeader(jar));
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  jarFromSetCookie(res.headers, jar);
  return { status: res.status, headers: res.headers, jar };
}

