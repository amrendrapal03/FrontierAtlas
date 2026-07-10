import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "hono/adapter";
import { PrismaClient } from "./generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import { redisManager } from "./lib/redis";
import { DatabaseManager } from "./database/DatabaseManager.js";
import { QueryRouter } from "./routing/index.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import authRoutes from "./routes/auth.routes.js";
import paperRoutes from "./routes/paper.routes.js";
import authorRoutes from "./routes/author.routes.js";
import modelRoutes from "./routes/model.routes.js";
import datasetRoutes from "./routes/dataset.routes.js";
import taskRoutes from "./routes/task.routes.js";
import discussionRoutes from "./routes/discussion.routes.js";
import methodRoutes from "./routes/method.routes.js";
import benchmarkRoutes from "./routes/benchmark.routes.js";


// 1. Define BOTH Environment Bindings and Context Variables
type Env = {
  Bindings: {
    DATABASE_URL: string;
    UPSTASH_REDIS_REST_URL: string;
    UPSTASH_REDIS_REST_TOKEN: string;
    SHARD_1_DATABASE_URL?: string;
    SHARD_2_DATABASE_URL?: string;
    SHARD_3_DATABASE_URL?: string;
    SHARD_4_DATABASE_URL?: string;
    SHARD_5_DATABASE_URL?: string;
    QUERY_TIMEOUT_MS?: string;
  };
  Variables: {
    prisma: PrismaClient;
    databaseManager: DatabaseManager;
    queryRouter: QueryRouter;
    userId: string;
  };
};

// Pass the full Env type to Hono
const app = new Hono<Env>();

// Configure CORS
app.use(
  "*",
  cors({
    origin: (origin) => origin || "http://localhost:3000",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length", "X-Kuma-Revision"],
    maxAge: 600,
    credentials: true,
  }),
);

// Globally cached main database connections (warm-start persistence)
let cachedMainPrisma: PrismaClient | null = null;
let cachedMainPool: Pool | null = null;

// 2. Per-Request Middleware
app.use("*", async (c, next) => {
  const DATABASE_URL = c.env.DATABASE_URL as string;
  const SHARD_1_DATABASE_URL = (c.env.SHARD_1_DATABASE_URL || DATABASE_URL) as string;
  const SHARD_2_DATABASE_URL = (c.env.SHARD_2_DATABASE_URL || DATABASE_URL) as string;
  const SHARD_3_DATABASE_URL = (c.env.SHARD_3_DATABASE_URL || DATABASE_URL) as string;
  const SHARD_4_DATABASE_URL = (c.env.SHARD_4_DATABASE_URL || DATABASE_URL) as string;
  const SHARD_5_DATABASE_URL = (c.env.SHARD_5_DATABASE_URL || DATABASE_URL) as string;
  const QUERY_TIMEOUT_MS = c.env.QUERY_TIMEOUT_MS;

  const REDIS_URL = c.env.UPSTASH_REDIS_REST_URL;
  const REDIS_TOKEN = c.env.UPSTASH_REDIS_REST_TOKEN;

  redisManager.connect(REDIS_URL, REDIS_TOKEN);

  // Strip quotes if they were included in the .dev.vars file
  const cleanShard1Url = SHARD_1_DATABASE_URL ? SHARD_1_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard2Url = SHARD_2_DATABASE_URL ? SHARD_2_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard3Url = SHARD_3_DATABASE_URL ? SHARD_3_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard4Url = SHARD_4_DATABASE_URL ? SHARD_4_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard5Url = SHARD_5_DATABASE_URL ? SHARD_5_DATABASE_URL.replace(/^"|"$/g, "") : "";

  // Proxy-based lazy loader for the main Prisma client.
  // It only connects to the database if the main prisma client is actually accessed by a controller.
  const prismaProxy = new Proxy({} as PrismaClient, {
    get(target, prop, receiver) {
      if (!cachedMainPrisma) {
        const cleanUrl = (DATABASE_URL || SHARD_1_DATABASE_URL || "").replace(/^"|"$/g, "");
        if (!cleanUrl) {
          throw new Error("DATABASE_URL or SHARD_1_DATABASE_URL is required to initialize the main database client.");
        }
        
        const isNeon = cleanUrl.includes("neon.tech");
        if (isNeon) {
          neonConfig.webSocketConstructor = WebSocket;
          const adapter = new PrismaNeon({ connectionString: cleanUrl });
          cachedMainPrisma = new PrismaClient({ adapter });
        } else {
          cachedMainPool = new Pool({ connectionString: cleanUrl });
          const adapter = new PrismaPg(cachedMainPool);
          cachedMainPrisma = new PrismaClient({ adapter });
        }
      }
      return Reflect.get(cachedMainPrisma, prop, receiver);
    }
  });

  // DatabaseManager and QueryRouter
  const databaseManager = new DatabaseManager({
    SHARD_1_DATABASE_URL: cleanShard1Url,
    SHARD_2_DATABASE_URL: cleanShard2Url,
    SHARD_3_DATABASE_URL: cleanShard3Url,
    SHARD_4_DATABASE_URL: cleanShard4Url,
    SHARD_5_DATABASE_URL: cleanShard5Url,
  });
  const queryRouter = new QueryRouter(databaseManager, QUERY_TIMEOUT_MS);

  c.set("prisma", prismaProxy);
  c.set("databaseManager", databaseManager);
  c.set("queryRouter", queryRouter);

  await next();
});

// Register Routes
app.get("/health", (c) =>
  c.json({
    status: "ok",
    message: "FrontierAtlas V1 API is running perfectly! 🚀",
    bindings: Object.keys(c.env),
    dbUrl: c.env.DATABASE_URL,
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

export default app;
