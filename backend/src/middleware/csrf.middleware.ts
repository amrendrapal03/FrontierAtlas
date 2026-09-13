import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";

import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../utils/jwt.js";
import { isAllowedFrontendOrigin } from "../security/origins.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Cookie authentication uses SameSite=None because the production frontend
 * and Worker are on different origins. Require a trusted Origin for unsafe
 * browser requests. Bearer-token clients do not rely on ambient cookies and
 * are therefore outside this CSRF boundary.
 */
export const protectCookieSession: MiddlewareHandler = async (c, next) => {
  if (SAFE_METHODS.has(c.req.method)) {
    await next();
    return;
  }

  const usesCookieSession = Boolean(
    getCookie(c, ACCESS_TOKEN_COOKIE) || getCookie(c, REFRESH_TOKEN_COOKIE),
  );

  if (!usesCookieSession) {
    await next();
    return;
  }

  const origin = c.req.header("Origin");
  if (!origin || !isAllowedFrontendOrigin(origin)) {
    return c.json(
      {
        success: false,
        code: "INVALID_ORIGIN",
        message: "Request origin is not allowed",
      },
      403,
    );
  }

  await next();
};
