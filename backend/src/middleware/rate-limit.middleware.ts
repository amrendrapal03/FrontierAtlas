import type { Context, MiddlewareHandler } from "hono";

import { redisManager } from "../lib/redis.js";

type RateLimitStore = {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
};

type RateLimitOptions = {
  limit: number;
  windowSeconds: number;
  prefix: string;
  key?: (c: Context) => string;
  getStore?: () => RateLimitStore;
};

const clientIp = (c: Context) =>
  c.req.header("CF-Connecting-IP") ||
  c.req.header("X-Forwarded-For")?.split(",")[0]?.trim() ||
  "unknown";

export const rateLimit = ({
  limit,
  windowSeconds,
  prefix,
  key = clientIp,
  getStore = () => redisManager.getClient(),
}: RateLimitOptions): MiddlewareHandler => async (c, next) => {
  const bucket = Math.floor(Date.now() / (windowSeconds * 1000));
  const cacheKey = `rate-limit:${prefix}:${key(c)}:${bucket}`;

  try {
    const store = getStore();
    const count = await store.incr(cacheKey);

    if (count === 1) {
      await store.expire(cacheKey, windowSeconds + 1);
    }

    c.header("X-RateLimit-Limit", String(limit));
    c.header("X-RateLimit-Remaining", String(Math.max(0, limit - count)));

    if (count > limit) {
      c.header("Retry-After", String(windowSeconds));
      return c.json(
        {
          success: false,
          code: "RATE_LIMITED",
          message: "Too many requests. Please try again later.",
        },
        429,
      );
    }
  } catch (error) {
    // Authentication and catalog availability should not depend on Redis.
    // Cloudflare/WAF limits remain the outer protection if Redis is degraded.
    console.error("Rate limiter unavailable", error);
  }

  await next();
};
