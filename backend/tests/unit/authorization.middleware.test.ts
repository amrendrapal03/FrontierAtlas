import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Hono } from "hono";

import { authMiddleware, requireRole } from "../../src/middleware/auth.middleware.js";
import methodRoutes from "../../src/routes/method.routes.js";
import paperRoutes from "../../src/routes/paper.routes.js";
import type { UserRole } from "../../src/security/roles.js";
import { generateAccessToken } from "../../src/utils/jwt.js";
import { rateLimit } from "../../src/middleware/rate-limit.middleware.js";
import { createOAuthState, isValidOAuthState } from "../../src/security/oauth-state.js";
import { hashRefreshToken } from "../../src/security/token-hash.js";
import { protectCookieSession } from "../../src/middleware/csrf.middleware.js";
import {
  githubCallback,
  githubLogin,
  googleLogin,
} from "../../src/controllers/auth.controller.js";

type TestOptions = {
  authenticated?: boolean;
  databaseRole?: UserRole | string | null;
  userExists?: boolean;
};

const createApp = ({
  authenticated = true,
  databaseRole = "USER",
  userExists = true,
}: TestOptions = {}) => {
  const app = new Hono<any>();

  app.use("*", async (c, next) => {
    c.set("prisma", {
      user: {
        findUnique: async () => userExists ? { role: databaseRole } : null,
      },
    });

    if (authenticated) {
      c.set("userId", "user-1");
    }

    await next();
  });

  app.get("/admin", requireRole("ADMIN"), (c) => c.json({ ok: true }));
  app.get(
    "/ingest",
    requireRole("ADMIN", "SERVICE"),
    (c) => c.json({ ok: true, role: c.get("userRole") }),
  );

  return app;
};

describe("requireRole", () => {
  test("rejects unauthenticated requests", async () => {
    const response = await createApp({ authenticated: false }).request("/admin");

    assert.equal(response.status, 401);
    assert.equal((await response.json()).code, "UNAUTHORIZED");
  });

  test("rejects deleted accounts", async () => {
    const response = await createApp({ userExists: false }).request("/admin");

    assert.equal(response.status, 401);
  });

  test("rejects ordinary users from administrator routes", async () => {
    const response = await createApp({ databaseRole: "USER" }).request("/admin");

    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "FORBIDDEN");
  });

  test("allows administrators", async () => {
    const response = await createApp({ databaseRole: "ADMIN" }).request("/admin");

    assert.equal(response.status, 200);
  });

  test("allows service accounts only where explicitly permitted", async () => {
    const response = await createApp({ databaseRole: "SERVICE" }).request("/ingest");

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, role: "SERVICE" });
  });

  test("fails closed for unknown database roles", async () => {
    const response = await createApp({ databaseRole: "OWNER" }).request("/admin");

    assert.equal(response.status, 403);
  });
});

describe("catalog route protection", () => {
  test("paper ingestion rejects an anonymous request", async () => {
    const response = await paperRoutes.request("/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recordType: "RESEARCH_PAPER",
        content: { title: "Unauthorized paper" },
      }),
    });

    assert.equal(response.status, 401);
  });

  test("method seeding rejects an anonymous request", async () => {
    const response = await methodRoutes.request("/seed", { method: "POST" });

    assert.equal(response.status, 401);
  });
});

describe("authMiddleware", () => {
  test("does not misreport downstream server failures as invalid tokens", async () => {
    process.env.JWT_ACCESS_SECRET = "test-access-secret-with-sufficient-entropy";
    const token = await generateAccessToken("user-1");
    const app = new Hono<any>();

    app.onError(() => new Response("downstream failure", { status: 503 }));
    app.use("/secure", authMiddleware);
    app.get("/secure", () => {
      throw new Error("database unavailable");
    });

    const response = await app.request("/secure", {
      headers: { Authorization: `Bearer ${token}` },
    });

    assert.equal(response.status, 503);
    assert.equal(await response.text(), "downstream failure");
  });
});

describe("security primitives", () => {
  test("stores a deterministic digest instead of the refresh token", async () => {
    const token = "signed-refresh-token";
    const first = await hashRefreshToken(token);
    const second = await hashRefreshToken(token);

    assert.equal(first, second);
    assert.notEqual(first, token);
    assert.match(first, /^[a-f0-9]{64}$/);
  });

  test("generates and validates one-time OAuth state values", () => {
    const first = createOAuthState();
    const second = createOAuthState();

    assert.notEqual(first, second);
    assert.equal(isValidOAuthState(first, first), true);
    assert.equal(isValidOAuthState(first, second), false);
    assert.equal(isValidOAuthState(undefined, first), false);
  });

  test("returns 429 after the configured request limit", async () => {
    let count = 0;
    let expiryCalls = 0;
    const app = new Hono();
    const limiter = rateLimit({
      prefix: "test",
      limit: 2,
      windowSeconds: 60,
      getStore: () => ({
        incr: async () => ++count,
        expire: async () => ++expiryCalls,
      }),
    });

    app.use("*", limiter);
    app.get("/", (c) => c.json({ ok: true }));

    assert.equal((await app.request("/")).status, 200);
    assert.equal((await app.request("/")).status, 200);

    const limited = await app.request("/");
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).code, "RATE_LIMITED");
    assert.equal(expiryCalls, 1);
  });
});

describe("OAuth state protection", () => {
  test("GitHub authorization sets a state cookie and sends the same state", async () => {
    process.env.GITHUB_CLIENT_ID = "github-client-id";
    process.env.NODE_ENV = "development";
    const app = new Hono();
    app.get("/github", githubLogin);

    const response = await app.request("/github");
    const location = new URL(response.headers.get("Location")!);
    const state = location.searchParams.get("state");

    assert.equal(response.status, 302);
    assert.ok(state);
    assert.match(response.headers.get("Set-Cookie") || "", new RegExp(`githubOAuthState=${state}`));
    assert.match(response.headers.get("Set-Cookie") || "", /HttpOnly/i);
  });

  test("Google authorization includes state and uses its own cookie", async () => {
    process.env.GOOGLE_CLIENT_ID = "google-client-id";
    process.env.NODE_ENV = "development";
    const app = new Hono();
    app.get("/google", googleLogin);

    const response = await app.request("/google");
    const location = new URL(response.headers.get("Location")!);
    const state = location.searchParams.get("state");

    assert.equal(response.status, 302);
    assert.ok(state);
    assert.match(response.headers.get("Set-Cookie") || "", new RegExp(`googleOAuthState=${state}`));
  });

  test("OAuth callbacks reject missing or mismatched state before token exchange", async () => {
    const app = new Hono<any>();
    app.get("/github/callback", githubCallback);

    const response = await app.request("/github/callback?code=attacker-code&state=invalid");

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: "Invalid OAuth state" });
  });
});

describe("cookie-session CSRF protection", () => {
  const createCsrfApp = () => {
    const app = new Hono();
    app.use("*", protectCookieSession);
    app.all("/resource", (c) => c.json({ ok: true }));
    return app;
  };

  test("rejects cookie-authenticated writes without an Origin", async () => {
    const response = await createCsrfApp().request("/resource", {
      method: "POST",
      headers: { Cookie: "accessToken=session-token" },
    });

    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, "INVALID_ORIGIN");
  });

  test("rejects cookie-authenticated writes from an untrusted Origin", async () => {
    const response = await createCsrfApp().request("/resource", {
      method: "DELETE",
      headers: {
        Cookie: "accessToken=session-token",
        Origin: "https://attacker.example",
      },
    });

    assert.equal(response.status, 403);
  });

  test("allows cookie-authenticated writes from the production frontend", async () => {
    const response = await createCsrfApp().request("/resource", {
      method: "POST",
      headers: {
        Cookie: "refreshToken=session-token",
        Origin: "https://frontieratlas.co",
      },
    });

    assert.equal(response.status, 200);
  });

  test("does not apply ambient-cookie checks to bearer clients or safe reads", async () => {
    const bearerResponse = await createCsrfApp().request("/resource", {
      method: "POST",
      headers: { Authorization: "Bearer service-token" },
    });
    const readResponse = await createCsrfApp().request("/resource", {
      headers: { Cookie: "accessToken=session-token" },
    });

    assert.equal(bearerResponse.status, 200);
    assert.equal(readResponse.status, 200);
  });
});
