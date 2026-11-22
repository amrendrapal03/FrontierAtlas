import { Context } from "hono";
import * as discussionService from "../services/discussion.service.js";
import { redisManager } from "../lib/redis.js";

export const getDiscussions = async (c: Context) => {
  const cacheKey = "discussions:list";

  try {
    const redis = redisManager.getClient();
    let cached = null;

    try {
      cached = await redis.get(cacheKey);
    } catch (err) {
      console.error("Redis GET failed for discussions:", err);
    }

    if (cached) {
      return c.json(cached as any, 200);
    }

    const { items: discussions, partial } = await discussionService.getDiscussions({
      githubToken: c.env?.GITHUB_TOKEN,
    });
    const response = {
      status: "success",
      count: discussions.length,
      data: discussions,
    };

    try {
      // 10 minutes normally; only 1 minute when a source failed, so it recovers quickly.
      await redis.set(cacheKey, response, { ex: partial ? 60 : 600 });
    } catch (err) {
      console.error("Redis SET failed for discussions:", err);
    }

    return c.json(response, 200);
  } catch (error: any) {
    console.error("Discussion Error:", error);
    return c.json(
      {
        status: "error",
        detail: error.message,
      },
      500
    );
  }
};