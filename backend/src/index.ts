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

// Global caches for Cloudflare Workers to reuse across requests
let globalDatabaseManager: DatabaseManager | null = null;
let globalPrisma: PrismaClient | null = null;
let globalPool: Pool | null = null;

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
  const cleanUrl = DATABASE_URL ? DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard1Url = SHARD_1_DATABASE_URL ? SHARD_1_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard2Url = SHARD_2_DATABASE_URL ? SHARD_2_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard3Url = SHARD_3_DATABASE_URL ? SHARD_3_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard4Url = SHARD_4_DATABASE_URL ? SHARD_4_DATABASE_URL.replace(/^"|"$/g, "") : "";
  const cleanShard5Url = SHARD_5_DATABASE_URL ? SHARD_5_DATABASE_URL.replace(/^"|"$/g, "") : "";

  const isNeon = cleanUrl.includes("neon.tech");

  if (!globalPrisma) {
    if (isNeon) {
      neonConfig.webSocketConstructor = WebSocket;
      const adapter = new PrismaNeon({ connectionString: cleanUrl });
      globalPrisma = new PrismaClient({ adapter });
    } else {
      globalPool = new Pool({ connectionString: cleanUrl });
      const adapter = new PrismaPg(globalPool);
      globalPrisma = new PrismaClient({ adapter });
    }
  }

  if (!globalDatabaseManager) {
    globalDatabaseManager = new DatabaseManager({
      SHARD_1_DATABASE_URL: cleanShard1Url,
      SHARD_2_DATABASE_URL: cleanShard2Url,
      SHARD_3_DATABASE_URL: cleanShard3Url,
      SHARD_4_DATABASE_URL: cleanShard4Url,
      SHARD_5_DATABASE_URL: cleanShard5Url,
    });
  }

  const queryRouter = new QueryRouter(globalDatabaseManager, QUERY_TIMEOUT_MS);

  c.set("prisma", globalPrisma);
  c.set("databaseManager", globalDatabaseManager);
  c.set("queryRouter", queryRouter);

  try {
    await next();
  } finally {
    // Close WebSockets to prevent exhausting Neon Free Tier connection limits.
    // The PrismaClient AST instances remain cached in memory to avoid CPU limit exhaustion.
    if (globalPrisma) {
      await globalPrisma.$disconnect();
    }
    if (globalDatabaseManager) {
      await globalDatabaseManager.disconnectAll();
    }
  }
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

export default {
  fetch: app.fetch,
  async scheduled(event: any, env: Env["Bindings"], ctx: any) {
    console.log("🔥 Running Cache Warmer Cron...");
    const endpointsToWarm = [
      "http://localhost/api/v1/research-papers?sort=trending",
      "http://localhost/api/v1/research-papers?sort=latest",
      "http://localhost/api/v1/tasks",
      "http://localhost/api/v1/models?limit=50",
      "http://localhost/api/v1/benchmarks",
      "http://localhost/api/v1/authors?limit=50"
    ];

    for (const url of endpointsToWarm) {
      try {
        const req = new Request(url);
        // Fire request directly into the Hono app to populate the Redis cache without network latency
        await app.request(req, undefined, env, ctx);
      } catch (err) {
        console.error(`Cache warmer failed for ${url}:`, err);
      }
    }
    console.log("✅ Cache Warmer Complete");
  }
};
