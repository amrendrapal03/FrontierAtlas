import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { PrismaClient } from "./generated/prisma/client.js";
import { DatabaseManager } from "./database/DatabaseManager.js";
import { QueryRouter } from "./routing/index.js";
import { redisManager } from "./lib/redis";

import authRoutes from "./routes/auth.routes.js";
import paperRoutes from "./routes/paper.routes.js";
import authorRoutes from "./routes/author.routes.js";
import modelRoutes from "./routes/model.routes.js";
import datasetRoutes from "./routes/dataset.routes.js";
import taskRoutes from "./routes/task.routes.js";
import discussionRoutes from "./routes/discussion.routes.js";
import methodRoutes from "./routes/method.routes.js";
import benchmarkRoutes from "./routes/benchmark.routes.js";
import searchRoutes from "./routes/search.routes.js";
import type { UserRole } from "./security/roles.js";
import { isAllowedFrontendOrigin } from "./security/origins.js";
import { protectCookieSession } from "./middleware/csrf.middleware.js";

// Environment Bindings and Context Variables
type Env = {
  Bindings: {
    DATABASE_URL: string;
    UPSTASH_REDIS_REST_URL: string;
    UPSTASH_REDIS_REST_TOKEN: string;
    QUERY_TIMEOUT_MS?: string;
  };
  Variables: {
    prisma: PrismaClient;
    databaseManager: DatabaseManager;
    queryRouter: QueryRouter;
    userId: string;
    userRole: UserRole;
    requestId: string;
  };
};

const app = new Hono<Env>();

app.use("*", secureHeaders({
  crossOriginResourcePolicy: "cross-origin",
  referrerPolicy: "no-referrer",
  strictTransportSecurity: "max-age=31536000; includeSubDomains",
  xFrameOptions: "DENY",
}));

app.use("*", async (c, next) => {
  const requestId = c.req.header("CF-Ray") || crypto.randomUUID();
  c.set("requestId", requestId);
  c.header("X-Request-ID", requestId);
  await next();
});

app.onError((error, c) => {
  console.error(JSON.stringify({
    event: "unhandled_api_error",
    requestId: c.get("requestId") || null,
    method: c.req.method,
    path: new URL(c.req.url).pathname,
    errorName: error.name,
    message: error.message,
  }));

  return c.json(
    {
      status: "error",
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
      requestId: c.get("requestId") || undefined,
    },
    500,
  );
});

// Configure CORS
app.use(
  "*",
  cors({
    origin: (origin) => {
      return isAllowedFrontendOrigin(origin) ? origin : "";
    },
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length", "X-Kuma-Revision"],
    maxAge: 600,
    credentials: true,
  }),
);

app.use("*", protectCookieSession);

// Per-Request Middleware
app.use("*", async (c, next) => {
  const DATABASE_URL = c.env.DATABASE_URL as string;
  const QUERY_TIMEOUT_MS = c.env.QUERY_TIMEOUT_MS;

  const REDIS_URL = c.env.UPSTASH_REDIS_REST_URL;
  const REDIS_TOKEN = c.env.UPSTASH_REDIS_REST_TOKEN;

  redisManager.connect(REDIS_URL, REDIS_TOKEN);

  // Strip quotes if they were included in the .dev.vars file
  const cleanUrl = DATABASE_URL ? DATABASE_URL.replace(/^"|"$/g, "") : "";

  // DatabaseManager and QueryRouter
  const databaseManager = new DatabaseManager({
    DATABASE_URL: cleanUrl,
  });
  const queryRouter = new QueryRouter(databaseManager, QUERY_TIMEOUT_MS);

  c.set("prisma", databaseManager.getClient());
  c.set("databaseManager", databaseManager);
  c.set("queryRouter", queryRouter);

  try {
    await next();
  } finally {
    await databaseManager.disconnectAll();
  }
});

// Register Routes
app.get("/health", (c) =>
  c.json({
    status: "ok",
    message: "FrontierAtlas V1 API is running perfectly! 🚀",
  }),
);
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1/research-papers", paperRoutes);
app.route("/api/v1/authors", authorRoutes);
app.route("/api/v1/models", modelRoutes);
app.route("/api/v1/datasets", datasetRoutes);
app.route("/api/v1/tasks", taskRoutes);
app.route("/api/v1/discussions", discussionRoutes);
app.route("/api/v1/methods", methodRoutes);
app.route("/api/v1/benchmarks", benchmarkRoutes);
app.route("/api/v1/search", searchRoutes);

export default {
  fetch: app.fetch,
  async scheduled(event: any, env: any, ctx: any) {
    const cleanUrl = env.DATABASE_URL ? env.DATABASE_URL.replace(/^"|"$/g, "") : "";
    if (!cleanUrl) return;

    const dbManager = new DatabaseManager({ DATABASE_URL: cleanUrl });
    const prisma = dbManager.getClient();
    
    try {
      await prisma.$queryRaw`SELECT 1`;
      console.log("Cron keep-alive successful");
    } catch (err) {
      console.error("Cron keep-alive failed", err);
    } finally {
      await dbManager.disconnectAll();
    }
  }
};
