-- CreateIndex
CREATE INDEX "papers_publication_date_github_stars_slug_idx" ON "papers"("publication_date" DESC, "github_stars" DESC, "slug");

-- CreateIndex
CREATE INDEX "papers_github_stars_citation_count_publication_date_slug_idx" ON "papers"("github_stars" DESC, "citation_count" DESC, "publication_date" DESC, "slug");

-- CreateIndex
CREATE INDEX "papers_citation_count_github_stars_publication_date_slug_idx" ON "papers"("citation_count" DESC, "github_stars" DESC, "publication_date" DESC, "slug");

-- CreateIndex
CREATE INDEX "paper_tasks_task_id_idx" ON "paper_tasks"("task_id");

-- CreateIndex
CREATE INDEX "paper_methods_method_id_idx" ON "paper_methods"("method_id");

-- CreateIndex
CREATE INDEX "models_releaseDate_idx" ON "models"("releaseDate");

-- CreateIndex
CREATE INDEX "paper_models_model_id_idx" ON "paper_models"("model_id");

-- CreateIndex
CREATE INDEX "paper_datasets_dataset_id_idx" ON "paper_datasets"("dataset_id");

