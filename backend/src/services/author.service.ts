import type { PrismaClient } from "../generated/prisma/client.js";

const slugify = (str: string) => str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const getAuthors = async (
  queryRouter: any,
  limit: number = 50,
  skip: number = 0
) => {
  return queryRouter.routeQuery(async (prisma: PrismaClient) => {
    const papers = await prisma.paper.findMany({
      where: { authors: { not: null } },
      take: 1000,
      select: { authors: true, createdAt: true },
      orderBy: { citationCount: "desc" },
    });

    const authorMap = new Map<string, { id: string; name: string; slug: string; createdAt: string }>();

    for (const paper of papers) {
      if (!paper.authors) continue;
      const names = paper.authors.split(",").map((n) => n.trim()).filter(Boolean);
      for (const name of names) {
        const slug = slugify(name);
        if (!slug) continue;
        if (!authorMap.has(slug)) {
          authorMap.set(slug, {
            id: slug,
            name,
            slug,
            createdAt: paper.createdAt ? paper.createdAt.toISOString() : new Date().toISOString(),
          });
        }
      }
    }

    const allAuthors = Array.from(authorMap.values());
    allAuthors.sort((a, b) => a.name.localeCompare(b.name));
    return allAuthors.slice(skip, skip + limit);
  });
};

export const getAuthorBySlug = async (
  queryRouter: any,
  slug: string
) => {
  if (!slug) return null;
  const targetSlug = slug.toLowerCase();

  return queryRouter.routeQuery(async (prisma: PrismaClient) => {
    const papers = await prisma.paper.findMany({
      where: { authors: { not: null } },
      take: 2000,
      select: {
        id: true,
        title: true,
        slug: true,
        authors: true,
        citationCount: true,
        githubStars: true,
        createdAt: true,
      },
      orderBy: { citationCount: "desc" },
    });

    let authorName: string | null = null;
    let authorCreatedAt: string | null = null;
    const authorPapers: Array<{ paper: { id: string; title: string; slug: string; citationCount: number; githubStars: number } }> = [];

    for (const paper of papers) {
      if (!paper.authors) continue;
      const names = paper.authors.split(",").map((n) => n.trim()).filter(Boolean);
      for (const name of names) {
        if (slugify(name) === targetSlug) {
          if (!authorName) {
            authorName = name;
            authorCreatedAt = paper.createdAt ? paper.createdAt.toISOString() : new Date().toISOString();
          }
          authorPapers.push({
            paper: {
              id: paper.id,
              title: paper.title,
              slug: paper.slug,
              citationCount: paper.citationCount || 0,
              githubStars: paper.githubStars || 0,
            },
          });
          break;
        }
      }
    }

    if (!authorName) return null;

    return {
      id: targetSlug,
      name: authorName,
      slug: targetSlug,
      createdAt: authorCreatedAt || new Date().toISOString(),
      papers: authorPapers,
    };
  });
};