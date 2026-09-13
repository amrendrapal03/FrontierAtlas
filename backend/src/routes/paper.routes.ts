import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import * as paperController from "../controllers/paper.controller.js";
import { authMiddleware, requireRole } from "../middleware/auth.middleware.js";
import { rateLimit } from "../middleware/rate-limit.middleware.js";
import { auditPrivilegedAction } from "../middleware/audit.middleware.js";

const privilegedWriteRateLimit = rateLimit({
  prefix: "catalog-paper-write",
  limit: 60,
  windowSeconds: 60,
  key: (c) => `user:${c.get("userId")}`,
});

const paperIngestSchema = z.object({
  schemaVersion: z.string().optional(),
  recordType: z.literal("RESEARCH_PAPER").optional(),
  content: z.object({
    title: z.string(),
    paper_url: z.string().url().optional(),
    thumbnail_url: z.string().url().optional(),
    github_url: z.string().url().optional(),
    github_stars: z.number().default(0),
  }),
});

const paperUpdateSchema = z.object({
  title: z.string().optional(),
  abstract: z.string().optional(),
  paperUrl: z.string().url().optional(),
  thumbnailUrl: z.string().url().optional(),
  thumbnail_url: z.string().url().optional(),
  projectUrl: z.string().url().optional(),
});

const paperRoutes = new Hono();

paperRoutes.get("/search", paperController.searchPapers as any);
paperRoutes.get("/id/:id", paperController.getPaperById as any);
paperRoutes.get("/check-saved", authMiddleware, paperController.checkSavedPaper as any);
paperRoutes.post("/save", authMiddleware, paperController.toggleSavePaper as any);
paperRoutes.get("/saved", authMiddleware, paperController.getSavedPapers as any);

paperRoutes.get("/:slug", paperController.getPaperBySlug as any);

paperRoutes.post(
  "/ingest",
  authMiddleware,
  requireRole("ADMIN", "SERVICE"),
  privilegedWriteRateLimit,
  auditPrivilegedAction("research-paper"),
  zValidator("json", paperIngestSchema),
  paperController.ingestPaper as any,
);

paperRoutes.put(
  "/:slug",
  authMiddleware,
  requireRole("ADMIN"),
  privilegedWriteRateLimit,
  auditPrivilegedAction("research-paper"),
  zValidator("json", paperUpdateSchema),
  paperController.updatePaper as any,
);

paperRoutes.delete(
  "/:slug",
  authMiddleware,
  requireRole("ADMIN"),
  privilegedWriteRateLimit,
  auditPrivilegedAction("research-paper"),
  paperController.deletePaper as any,
);

export default paperRoutes;
