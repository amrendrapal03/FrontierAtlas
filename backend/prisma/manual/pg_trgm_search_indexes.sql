-- Suggested trigram indexes for search. NOT a Prisma migration; nothing applies this automatically.
--
-- Why: search.service.ts (global search) and paper.service.ts (searchPapers, task/method
-- filters) match with `col ILIKE '%term%'`. A leading wildcard cannot use a B-tree index,
-- so every keystroke that misses the cache scans these tables. A GIN index with
-- gin_trgm_ops lets Postgres answer ILIKE '%term%' (for terms of 3+ characters) from the index.
--
-- How to apply: review first, then run manually against a Neon dev branch, check
-- EXPLAIN ANALYZE on a real search query, and only then run on production.
-- CREATE INDEX CONCURRENTLY avoids blocking writes but cannot run inside a transaction,
-- so run each statement on its own (e.g. psql, not the Neon SQL editor in a transaction).
--
-- Not covered: the `REGEXP_REPLACE(LOWER(title), '[^a-z0-9]', '', 'g') = $3` exact-match
-- branch needs its own expression index if it shows up in EXPLAIN output.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- papers: global search + searchPapers
CREATE INDEX CONCURRENTLY IF NOT EXISTS "papers_title_trgm_idx"    ON "papers" USING gin ("title" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "papers_authors_trgm_idx"  ON "papers" USING gin ("authors" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "papers_slug_trgm_idx"     ON "papers" USING gin ("slug" gin_trgm_ops);
-- abstract is the largest column; this index will be big. Apply last and check its size
-- (SELECT pg_size_pretty(pg_relation_size('papers_abstract_trgm_idx'))) on a dev branch first.
CREATE INDEX CONCURRENTLY IF NOT EXISTS "papers_abstract_trgm_idx" ON "papers" USING gin ("abstract" gin_trgm_ops);

-- entity tables: global search (name/slug) and feed task/method filters (name)
CREATE INDEX CONCURRENTLY IF NOT EXISTS "methods_name_trgm_idx"  ON "methods"  USING gin ("name" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "methods_slug_trgm_idx"  ON "methods"  USING gin ("slug" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "tasks_name_trgm_idx"    ON "tasks"    USING gin ("name" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "tasks_slug_trgm_idx"    ON "tasks"    USING gin ("slug" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "models_name_trgm_idx"   ON "models"   USING gin ("name" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "models_slug_trgm_idx"   ON "models"   USING gin ("slug" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "datasets_name_trgm_idx" ON "datasets" USING gin ("name" gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS "datasets_slug_trgm_idx" ON "datasets" USING gin ("slug" gin_trgm_ops);
