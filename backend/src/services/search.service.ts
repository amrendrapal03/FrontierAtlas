import type { PrismaClient } from "../generated/prisma/client.js";
import { QueryRouter } from "../routing/index.js";

export const globalSearch = async (
  queryRouter: QueryRouter,
  query: string,
  limit: number = 5
) => {
  const searchTerm = query.trim();

  if (!searchTerm) {
    return {
      papers: [],
      authors: [],
      methods: [],
      tasks: [],
      models: [],
      datasets: [],
    };
  }

  return queryRouter.routeQuery(async (prisma: PrismaClient) => {
    const lowerSearch = searchTerm.toLowerCase();

    const [papers, methods, tasks, models, datasets, papersWithAuthors] =
      await Promise.all([
        // Search papers by title, authors, linked models, tasks, methods, datasets
        prisma.paper.findMany({
          where: {
            OR: [
              { title: { contains: searchTerm, mode: "insensitive" } },
              { authors: { contains: searchTerm, mode: "insensitive" } },
              { models: { some: { model: { name: { contains: searchTerm, mode: "insensitive" } } } } },
              { tasks: { some: { task: { name: { contains: searchTerm, mode: "insensitive" } } } } },
              { methods: { some: { method: { name: { contains: searchTerm, mode: "insensitive" } } } } },
              { datasets: { some: { dataset: { name: { contains: searchTerm, mode: "insensitive" } } } } },
            ],
          },
          orderBy: [
            { githubStars: "desc" },
            { citationCount: "desc" },
          ],
          take: limit * 5,
          select: {
            id: true,
            slug: true,
            title: true,
            githubStars: true,
            citationCount: true,
            authors: true,
            thumbnailUrl: true,
            projectUrl: true,
          },
        }),

        prisma.method.findMany({
          where: { name: { contains: searchTerm, mode: "insensitive" } },
          take: limit,
          select: { id: true, slug: true, name: true },
        }),

        prisma.task.findMany({
          where: { name: { contains: searchTerm, mode: "insensitive" } },
          take: limit,
          select: { id: true, slug: true, name: true },
        }),

        prisma.model.findMany({
          where: { name: { contains: searchTerm, mode: "insensitive" } },
          take: limit,
          select: { id: true, slug: true, name: true },
        }),

        prisma.dataset.findMany({
          where: { name: { contains: searchTerm, mode: "insensitive" } },
          take: limit,
          select: { id: true, slug: true, name: true },
        }),

        // Query papers with matching authors for author aggregation
        prisma.paper.findMany({
          where: { authors: { contains: searchTerm, mode: "insensitive" } },
          take: limit * 10,
          select: { authors: true },
        }),
      ]);

    // Aggregate unique authors matching search query
    const authorMap = new Map<string, { id: string; title: string; slug: string; paperCount: number }>();
    for (const p of papersWithAuthors) {
      if (!p.authors) continue;
      const authorList = p.authors.split(",").map((a) => a.trim()).filter(Boolean);
      for (const authorName of authorList) {
        if (authorName.toLowerCase().includes(lowerSearch)) {
          const slug = authorName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          const existing = authorMap.get(slug);
          if (existing) {
            existing.paperCount++;
          } else {
            authorMap.set(slug, {
              id: slug,
              title: authorName,
              slug,
              paperCount: 1,
            });
          }
        }
      }
    }

    const uniqueAuthors = Array.from(authorMap.values()).slice(0, limit).map((a) => ({
      type: "authors" as const,
      id: a.id,
      title: a.title,
      slug: a.slug,
      subtitle: `${a.paperCount} paper${a.paperCount !== 1 ? "s" : ""}`,
    }));

    const uniquePapersMap = new Map();
    for (const paper of papers) {
      if (!uniquePapersMap.has(paper.slug)) {
        uniquePapersMap.set(paper.slug, paper);
      }
    }
    const uniquePapers = Array.from(uniquePapersMap.values());

    return {
      papers: uniquePapers.slice(0, limit).map((p) => ({
        type: "papers" as const,
        id: p.id,
        title: p.title,
        slug: p.slug,
        subtitle: p.authors
          ? `${p.authors} • ${p.citationCount || 0} citations`
          : `${p.citationCount || 0} citations`,
      })),

      authors: uniqueAuthors,

      methods: methods.map((m) => ({
        type: "methods" as const,
        id: m.id,
        title: m.name,
        slug: m.slug,
      })),

      tasks: tasks.map((t) => ({
        type: "tasks" as const,
        id: t.id,
        title: t.name,
        slug: t.slug,
      })),

      models: models.map((m) => ({
        type: "models" as const,
        id: m.id,
        title: m.name,
        slug: m.slug,
      })),

      datasets: datasets.map((d) => ({
        type: "datasets" as const,
        id: d.id,
        title: d.name,
        slug: d.slug,
      })),
    };
  });
};