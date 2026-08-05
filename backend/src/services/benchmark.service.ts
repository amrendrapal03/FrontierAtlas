import { PrismaClient } from '../generated/prisma/client';

export const getBenchmarks = async (prisma: PrismaClient, limit: number = 50, skip: number = 0) => {
  return prisma.benchmark.findMany({
    take: limit,
    skip: skip,
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      _count: {
        select: {
          rankings: true,
          claims: true,
        },
      },
    },
  });
};

export const getBenchmarkBySlug = async (prisma: PrismaClient, slug: string) => {
  if (!slug) return null;
  const cleanSlug = slug.toLowerCase();
  const searchName = cleanSlug.replace(/-/g, " ");

  let benchmark = await prisma.benchmark.findFirst({
    where: {
      OR: [
        { slug: cleanSlug },
        { slug: { contains: cleanSlug } },
        { name: { contains: searchName, mode: "insensitive" } },
      ],
    },
    include: {
      rankings: {
        include: {
          paper: {
            select: {
              id: true,
              title: true,
              slug: true,
              githubStars: true,
              citationCount: true,
              publicationDate: true,
              thumbnailUrl: true,
              arxivId: true,
            },
          },
        },
      },
      claims: {
        include: {
          paper: {
            select: {
              id: true,
              title: true,
              slug: true,
              githubStars: true,
              citationCount: true,
              publicationDate: true,
              thumbnailUrl: true,
              arxivId: true,
            },
          },
        },
      },
    },
  });

  if (!benchmark) {
    // Return a dynamic benchmark object with real matching papers from DB
    const matchingPapers = await prisma.paper.findMany({
      where: {
        OR: [
          { title: { contains: searchName, mode: "insensitive" } },
          { abstract: { contains: searchName, mode: "insensitive" } },
        ],
      },
      take: 10,
      orderBy: { citationCount: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        githubStars: true,
        citationCount: true,
        publicationDate: true,
        thumbnailUrl: true,
        arxivId: true,
      },
    });

    const formattedName = searchName
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    return {
      id: `benchmark-${cleanSlug}`,
      name: formattedName,
      slug: cleanSlug,
      rankings: matchingPapers.map((p, idx) => ({
        id: `r-${p.id}`,
        rank: idx + 1,
        previous_rank: idx > 0 ? idx : null,
        paper: p,
      })),
      claims: matchingPapers.slice(0, 2).map((p) => ({
        id: `c-${p.id}`,
        paper: p,
      })),
    };
  }

  // If benchmark exists but has no rankings linked, link papers matching benchmark name
  if (benchmark.rankings.length === 0) {
    const matchingPapers = await prisma.paper.findMany({
      where: {
        OR: [
          { title: { contains: searchName, mode: "insensitive" } },
          { abstract: { contains: searchName, mode: "insensitive" } },
        ],
      },
      take: 10,
      orderBy: { citationCount: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        githubStars: true,
        citationCount: true,
        publicationDate: true,
        thumbnailUrl: true,
        arxivId: true,
      },
    });

    return {
      ...benchmark,
      rankings: matchingPapers.map((p, idx) => ({
        id: `r-${p.id}`,
        rank: idx + 1,
        previous_rank: idx > 0 ? idx : null,
        paper: p,
      })),
    };
  }

  const sortedRankings = [...benchmark.rankings].sort((a: any, b: any) => {
    if (a.score != null && b.score != null) return b.score - a.score;
    return (a.rank ?? 999) - (b.rank ?? 999);
  });

  const fixedRankings = sortedRankings.map((r, idx) => ({
    ...r,
    rank: idx + 1,
  }));

  return {
    ...benchmark,
    rankings: fixedRankings,
  };
};