import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";

import {
  ACCESS_TOKEN_COOKIE,
  verifyAccessToken,
} from "../utils/jwt.js";
import type { UserRole } from "../security/roles.js";
import { isUserRole } from "../security/roles.js";

type AuthVariables = {
  prisma: any;
  userId: string;
  userRole: UserRole;
};

const unauthorized = (c: any, message = "Unauthorized") =>
  c.json(
    {
      success: false,
      code: "UNAUTHORIZED",
      message,
    },
    401,
  );

const forbidden = (c: any) =>
  c.json(
    {
      success: false,
      code: "FORBIDDEN",
      message: "You do not have permission to perform this action",
    },
    403,
  );

export const authMiddleware: MiddlewareHandler<{
  Variables: AuthVariables;
}> = async (c, next) => {

  let accessToken = getCookie(
    c,
    ACCESS_TOKEN_COOKIE
  );

  if (!accessToken) {

    const authHeader =
      c.req.header("Authorization");

    if (
      authHeader &&
      authHeader.startsWith("Bearer ")
    ) {
      accessToken =
        authHeader.substring(7);
    }
  }

  if (!accessToken) {
    return unauthorized(c);
  }

  let userId: string;

  try {
    const payload = await verifyAccessToken(accessToken);
    userId = payload.userId;
  } catch {
    return unauthorized(c, "Invalid token");
  }

  c.set("userId", userId);
  await next();
};

/**
 * Authorizes an already authenticated user against their current database
 * role. Looking up the role here avoids embedding long-lived authorization
 * state in access tokens, so demotions take effect immediately.
 */
export const requireRole = (...allowedRoles: readonly UserRole[]): MiddlewareHandler<{
  Variables: AuthVariables;
}> => async (c, next) => {
  const userId = c.get("userId");

  if (!userId) {
    return unauthorized(c);
  }

  const user = await c.get("prisma").user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  if (!user) {
    return unauthorized(c, "User account no longer exists");
  }

  if (!isUserRole(user.role) || !allowedRoles.includes(user.role)) {
    return forbidden(c);
  }

  c.set("userRole", user.role);
  await next();
};
