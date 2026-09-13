import type { MiddlewareHandler } from "hono";

/**
 * Emits metadata for privileged catalog operations without logging request
 * bodies, cookies, tokens, or other sensitive values.
 */
export const auditPrivilegedAction = (resource: string): MiddlewareHandler =>
  async (c, next) => {
    const startedAt = Date.now();

    try {
      await next();
    } finally {
      console.info(JSON.stringify({
        event: "privileged_api_action",
        resource,
        action: c.req.method,
        path: new URL(c.req.url).pathname,
        actorId: c.get("userId"),
        actorRole: c.get("userRole"),
        status: c.res.status,
        durationMs: Date.now() - startedAt,
        requestId: c.req.header("CF-Ray") || null,
      }));
    }
  };
