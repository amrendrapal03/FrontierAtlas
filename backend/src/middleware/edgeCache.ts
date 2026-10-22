import type { MiddlewareHandler } from "hono";

// Public, user-agnostic GET responses are stored in Cloudflare's edge cache
// (Cache API). A hit is answered straight from the colo, so the request never
// reaches Redis or Neon. Cache-Control on worker responses alone does NOT
// populate the CDN cache, which is why this is done explicitly.

const DEFAULT_CACHE_CONTROL = "public, max-age=60, s-maxage=1800, stale-while-revalidate=3600";

// User-specific or write-heavy endpoints that must never be shared between users.
const BYPASS_PATTERNS = [
  /^\/api\/v1\/auth(\/|$)/,
  /^\/api\/v1\/research-papers\/(saved|check-saved)(\/|$)/,
  /^\/api\/v1\/discussions(\/|$)/,
];

// Headers that are per-request (CORS echoes the caller's Origin) and must be
// recomputed instead of replayed from the cache.
const STRIP_HEADERS = [
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-expose-headers",
  "vary",
  "set-cookie",
];

const getEdgeCache = (): Cache | null => {
  try {
    const store = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return store?.default ?? null;
  } catch {
    return null;
  }
};

export const edgeCache = (): MiddlewareHandler => async (c, next) => {
  const cache = getEdgeCache();
  const url = new URL(c.req.url);

  if (
    !cache ||
    c.req.method !== "GET" ||
    c.req.header("Authorization") ||
    c.req.header("Cache-Control")?.includes("no-cache") ||
    c.req.header("Pragma")?.includes("no-cache") ||
    BYPASS_PATTERNS.some((re) => re.test(url.pathname))
  ) {
    return next();
  }

  // Normalise the key so ?a=1&b=2 and ?b=2&a=1 share one entry.
  url.searchParams.sort();
  // Include cache version prefix so schema/query updates invalidate old cached blobs
  const cacheKey = new Request(`${url.origin}/_edge_v2${url.pathname}${url.search}`, { method: "GET" });

  const hit = await cache.match(cacheKey).catch(() => undefined);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set("X-Edge-Cache", "HIT");
    return res;
  }

  await next();

  if (c.res.status !== 200) return;

  const toStore = new Response(c.res.clone().body, c.res);
  for (const h of STRIP_HEADERS) toStore.headers.delete(h);
  if (!toStore.headers.get("Cache-Control")) {
    toStore.headers.set("Cache-Control", DEFAULT_CACHE_CONTROL);
    c.res.headers.set("Cache-Control", DEFAULT_CACHE_CONTROL);
  }
  c.res.headers.set("X-Edge-Cache", "MISS");

  const put = cache.put(cacheKey, toStore).catch(() => {});
  try {
    c.executionCtx.waitUntil(put);
  } catch {
    // No execution context (tests / node) — let the promise settle on its own.
  }
};
