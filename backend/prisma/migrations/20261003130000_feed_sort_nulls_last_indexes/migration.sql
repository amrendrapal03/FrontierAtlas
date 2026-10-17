-- Feed sort indexes matching the raw SQL in paper.service.ts (getPapers → orderSql).
--
-- The feed orders with `DESC NULLS LAST`. Postgres DESC indexes default to NULLS FIRST,
-- so a plain `@@index([githubStars(sort: Desc)])` cannot serve that ORDER BY and the
-- planner falls back to a full sort. Prisma's @@index cannot express NULLS LAST, so
-- these are written by hand. Each index's columns match one orderSql branch exactly,
-- letting Postgres stop after LIMIT rows instead of sorting the whole table.
--
-- IF NOT EXISTS keeps this safe whether or not some indexes were already created by
-- `prisma db push` or by the 20261003120000 migration.

-- Default / "trending" / "popular" / "stars" sort
CREATE INDEX IF NOT EXISTS "papers_feed_stars_idx"
  ON "papers" ("github_stars" DESC NULLS LAST, "citation_count" DESC NULLS LAST, "publication_date" DESC NULLS LAST, "slug");

-- "latest" / "recent" sort (also serves the period >= cutoff range filter)
CREATE INDEX IF NOT EXISTS "papers_feed_latest_idx"
  ON "papers" ("publication_date" DESC NULLS LAST, "github_stars" DESC NULLS LAST, "slug");

-- "citations" sort
CREATE INDEX IF NOT EXISTS "papers_feed_citations_idx"
  ON "papers" ("citation_count" DESC NULLS LAST, "github_stars" DESC NULLS LAST, "publication_date" DESC NULLS LAST, "slug");

-- Join-table reverse lookups (filter papers by task/method/model/dataset/repository).
-- paper_id lookups are already covered by each table's (paper_id, x_id) primary key.
CREATE INDEX IF NOT EXISTS "paper_tasks_task_id_idx" ON "paper_tasks" ("task_id");
CREATE INDEX IF NOT EXISTS "paper_methods_method_id_idx" ON "paper_methods" ("method_id");
CREATE INDEX IF NOT EXISTS "paper_models_model_id_idx" ON "paper_models" ("model_id");
CREATE INDEX IF NOT EXISTS "paper_datasets_dataset_id_idx" ON "paper_datasets" ("dataset_id");
CREATE INDEX IF NOT EXISTS "paper_repositories_repository_id_idx" ON "paper_repositories" ("repository_id");

-- Models "recent" sort uses the camelCase column (model.service.ts orderBy releaseDate),
-- not the legacy snake_case release_date.
CREATE INDEX IF NOT EXISTS "models_releaseDate_idx" ON "models" ("releaseDate");
