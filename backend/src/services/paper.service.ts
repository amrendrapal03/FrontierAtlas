import { PrismaClient, Prisma } from "../generated/prisma/client";
import { QueryRouter } from "../routing/index.js";

import { ShardId } from "../database/shard-config.js";
import { IdResolver } from "../routing/IdResolver";
import { redisManager } from "../lib/redis.js";
import { CursorManager } from "../pagination/CursorManager.js";
import { SortingEngine } from "../pagination/SortingEngine.js";
import { buildDeterministicSlug, normalizeArxivId, hashDisambiguator } from "../utils/slug.js";

type GetPapersQuery = {
  sort?:
    | "latest"
    | "stars"
    | "citations"
    | "alphabetical"
    | "ranking"
    | "trending"
    | string;
  task?: string;
  method?: string;
  model?: string;
  period?: "today" | "week" | "month" | "all" | string;
  page?: number | string;
  limit?: number | string;
  skip?: number | string;
  cursor?: string;
};

const exposeThumbnailUrl = <T extends { thumbnailUrl?: string | null }>(
  paper: T,
) => {
  const { thumbnailUrl, ...rest } = paper;
  const cleanUrl = thumbnailUrl === "FAILED_404" ? null : (thumbnailUrl ?? null);
  return {
    ...rest,
    thumbnailUrl: cleanUrl,
    thumbnail_url: cleanUrl,
  };
};

// Define the specific select object
const paperSelect = {
  id: true,
  slug: true,
  title: true,
  abstract: true,
  thumbnailUrl: true,
  publicationDate: true,
  createdAt: true,
  updatedAt: true,
  arxivId: true,
  paperUrl: true,
  pdfUrl: true,
  githubUrl: true,
  githubStars: true,
  githubForks: true,
  citationCount: true,
  language: true,
  authors: {
    select: {
      author: {
        select: {
          name: true,
        },
      },
    },
  },
  tasks: {
    select: {
      task: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  },
  methods: {
    select: {
      method: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  },
  sotaClaims: {
    select: {
      benchmark: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  },
  rankings: {
    select: {
      rank: true,
      benchmark: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  },
} satisfies Prisma.PaperSelect;

// Infer the type from the select object
type PaperFindManyResult = Prisma.PaperGetPayload<{
  select: typeof paperSelect;
}>[];
type PaperQueryResult = PaperFindManyResult;
type PaperQueryItem = PaperFindManyResult[number];

const getPaperIdentity = (paper: PaperQueryItem): string =>
  paper.arxivId || paper.slug;

const getConflictTimestamp = (paper: PaperQueryItem): number => {
  const timestamp = paper.updatedAt ?? paper.publicationDate ?? paper.createdAt;
  if (!timestamp) return 0;

  const time =
    timestamp instanceof Date
      ? timestamp.getTime()
      : new Date(timestamp).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const getCompletenessScore = (paper: PaperQueryItem): number => {
  const fields: unknown[] = [
    paper.abstract,
    paper.thumbnailUrl,
    paper.paperUrl,
    paper.pdfUrl,
    paper.githubUrl,
    paper.language,
    paper.authors.length,
    paper.tasks.length,
    paper.methods.length,
    paper.sotaClaims.length,
    paper.rankings.length,
  ];

  return fields.reduce<number>((score, value) => score + (value ? 1 : 0), 0);
};

const resolvePaperConflict = (
  current: PaperQueryItem,
  incoming: PaperQueryItem,
): PaperQueryItem => {
  const currentTimestamp = getConflictTimestamp(current);
  const incomingTimestamp = getConflictTimestamp(incoming);

  if (incomingTimestamp > currentTimestamp) return incoming;
  if (incomingTimestamp < currentTimestamp) return current;

  const currentScore = getCompletenessScore(current);
  const incomingScore = getCompletenessScore(incoming);

  if (incomingScore > currentScore) return incoming;
  if (incomingScore < currentScore) return current;

  return incoming.id.localeCompare(current.id) < 0 ? incoming : current;
};

const deduplicatePapers = (papers: PaperQueryItem[]): PaperFindManyResult => {
  const deduplicated = new Map<string, PaperQueryItem>();

  for (const paper of papers) {
    const key = getPaperIdentity(paper);
    const existing = deduplicated.get(key);
    deduplicated.set(
      key,
      existing ? resolvePaperConflict(existing, paper) : paper,
    );
  }

  return Array.from(deduplicated.values());
};

export const ingestPaper = async (queryRouter: QueryRouter, data: any) => {
  const arxivId = normalizeArxivId(data.arxiv_id || data.arxivId);
  const baseSlug = buildDeterministicSlug(data.title);
  const incomingUrl = data.paper_url || data.paperUrl;

  let initialSlug = baseSlug;

  // If no arxivId, we must guarantee uniqueness against different papers with the same title.
  // We avoid a findUnique read-before-write (which has race conditions) by ALWAYS
  // appending a deterministic hash of the paperUrl to the slug.
  if (!arxivId) {
    const disambiguator = hashDisambiguator(data.title, incomingUrl);
    initialSlug = `${baseSlug}-${disambiguator}`;
  }

  return queryRouter.routeQuery(
    async (prisma: PrismaClient) => {
      const attemptUpsert = async (slugToUse: string) => {
        const where = arxivId ? { arxivId } : { slug: slugToUse };
        return prisma.paper.upsert({
          where,
          create: {
            slug: slugToUse,
            arxivId,
            title: data.title,
            abstract: data.abstract,
            paperUrl: incomingUrl,
            thumbnailUrl: data.thumbnail_url || data.thumbnailUrl,
            projectUrl: data.github_url || data.githubUrl,
            citationCount: data.github_stars || data.citationCount || 0,
          },
          update: {
            title: data.title,
            abstract: data.abstract,
            paperUrl: incomingUrl,
            thumbnailUrl: data.thumbnail_url || data.thumbnailUrl,
            projectUrl: data.github_url || data.githubUrl,
            citationCount: data.github_stars || data.citationCount || 0,
          },
        });
      };

      try {
        return await attemptUpsert(initialSlug);
      } catch (error: any) {
        // P2002 is Prisma's Unique Constraint Violation
        // This is a defensive fallback only (e.g. arxivId is present but baseSlug collides)
        const isSlugCollision =
          error.code === "P2002" &&
          error.meta?.target &&
          (Array.isArray(error.meta.target)
            ? error.meta.target.includes("slug")
            : error.meta.target === "slug" || error.meta.target.includes("slug"));

        if (isSlugCollision) {
          let disambiguator = "";
          if (arxivId) {
            // Append last 6 chars of arxivId
            disambiguator = arxivId.slice(-6).replace(/[^a-z0-9]/gi, "");
          } else {
            // Defensive fallback if the title+paperUrl hash STILL magically collides
            disambiguator = hashDisambiguator(data.title, incomingUrl, "1");
          }

          const fallbackSlug = `${baseSlug}-${disambiguator}`;
          return await attemptUpsert(fallbackSlug); // 2nd attempt, will throw if it fails
        }

        throw error; // Re-throw if it's not a slug collision
      }
    },
  );
};

export const getPapers = async (
  queryRouter: QueryRouter,
  queryOrLimit: GetPapersQuery | number = {},
  legacySkip: number = 0,
): Promise<any> => {
  const query: GetPapersQuery =
    typeof queryOrLimit === "number"
      ? {
          limit: queryOrLimit,
          skip: legacySkip,
          page: Math.floor(legacySkip / queryOrLimit) + 1,
        }
      : queryOrLimit;

  const limit = Math.max(Number(query.limit) || 20, 1);
  const page = Math.max(Number(query.page) || 1, 1);
  const skip = Number(query.skip) || (page - 1) * limit;
  const perShardTake = Math.max(skip + limit + 1, limit + 1);
  const sort = SortingEngine.normalizeSort(query.sort || "trending");
  const period = query.period || "all";

  const where: any = {};

  if (query.task) where.tasks = { some: { task: { slug: query.task } } };
  if (query.method)
    where.methods = { some: { method: { slug: query.method } } };
  if (query.model) where.models = { some: { model: { slug: query.model } } };

  if (period !== "all") {
    const publicationDate = new Date();
    if (period === "today") publicationDate.setHours(0, 0, 0, 0);
    else if (period === "week")
      publicationDate.setDate(publicationDate.getDate() - 7);
    else if (period === "month")
      publicationDate.setDate(publicationDate.getDate() - 30);

    if (period === "today" || period === "week" || period === "month") {
      where.publicationDate = {
        gte: publicationDate,
      };
    }
  }

  const orderBy =
    sort === "latest"
      ? [
          { publicationDate: "desc" as const },
          { githubStars: "desc" as const },
          { slug: "asc" as const },
        ]
      : sort === "citations"
        ? [
            { citationCount: "desc" as const },
            { githubStars: "desc" as const },
            { publicationDate: "desc" as const },
            { slug: "asc" as const },
          ]
        : sort === "alphabetical"
          ? [{ title: "asc" as const }, { slug: "asc" as const }]
          : [
              { githubStars: "desc" as const },
              { citationCount: "desc" as const },
              { publicationDate: "desc" as const },
              { slug: "asc" as const },
            ];

  const papers = await queryRouter.routeQuery<PaperQueryResult>(
    async (prisma: PrismaClient) => {
      return prisma.paper.findMany({
        where,
        orderBy,
        take: perShardTake,
        select: paperSelect,
      });
    },
  );

  const deduplicatedPapers = deduplicatePapers(papers);
  const total = deduplicatedPapers.length;

  const decodedCursor = query.cursor
    ? CursorManager.decodeCursor(query.cursor)
    : null;
  if (decodedCursor) {
    CursorManager.validateCursorSort(decodedCursor, sort);
  }

  const cursorIndex = decodedCursor
    ? SortingEngine.findCursorIndex(deduplicatedPapers, decodedCursor)
    : -1;
  if (decodedCursor && cursorIndex === -1) {
    throw new Error("Invalid cursor: cursor position was not found");
  }

  const startIndex = decodedCursor ? cursorIndex + 1 : skip;
  const safeStartIndex = Math.max(startIndex, 0);
  const pagePapers = deduplicatedPapers.slice(
    safeStartIndex,
    safeStartIndex + limit,
  );
  const hasMore = safeStartIndex + pagePapers.length < total;
  const lastPaper = pagePapers[pagePapers.length - 1];
  const nextCursor =
    hasMore && lastPaper
      ? CursorManager.encodeCursor(
          SortingEngine.getCursorPayload(lastPaper, sort),
        )
      : null;

  return {
    papers: pagePapers.map((paper) => ({
      ...exposeThumbnailUrl(paper),
      authors: paper.authors.map(({ author }) => author),
      tasks: paper.tasks.map(({ task }) => task),
      methods: paper.methods.map(({ method }) => method),
    })),
    total,
    page,
    hasMore,
    nextCursor,
  };
};

export const getPaperBySlug = async (
  queryRouter: QueryRouter,
  slug: string,
) => {
  const paper = await queryRouter.routeQuery(
    async (prisma: PrismaClient) => {
      return prisma.paper.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          title: true,
          shortTitle: true,
          abstract: true,
          tlDr: true,
          publicationDate: true,
          submissionDate: true,
          arxivId: true,
          doi: true,
          paperUrl: true,
          pdfUrl: true,
          thumbnailUrl: true,
          sourceUrl: true,
          projectUrl: true,
          citationCount: true,
          referenceCount: true,
          pageCount: true,
          paperType: true,
          status: true,
          language: true,
          license: true,
          createdAt: true,
          updatedAt: true,
          githubForks: true,
          githubStars: true,
          githubUrl: true,
          isOfficialCode: true,
          hfUpvotes: true,
          trendingScore: true,
          discoverySource: true,
          authors: {
            select: {
              paper_id: true,
              author_id: true,
              author: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          models: {
            select: {
              paper_id: true,
              model_id: true,
              model: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          datasets: {
            select: {
              paper_id: true,
              dataset_id: true,
              dataset: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          tasks: {
            select: {
              paper_id: true,
              task_id: true,
              task: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  color: true,
                },
              },
            },
          },
          methods: {
            select: {
              paper_id: true,
              method_id: true,
              method: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          conferences: {
            select: {
              paper_id: true,
              conference_id: true,
              conference: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          rankings: {
            select: {
              id: true,
              paper_id: true,
              benchmark_id: true,
              rank: true,
              previous_rank: true,
              updated_at: true,
              benchmark: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
          sotaClaims: {
            select: {
              id: true,
              paper_id: true,
              benchmark_id: true,
              benchmark: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                },
              },
            },
          },
        },
      });
    },
  );

  return paper ? exposeThumbnailUrl(paper) : null;
};

export const getPaperById = async (
  queryRouter: QueryRouter,
  id: string,
  idResolver?: IdResolver,
) => {
  const resolver = idResolver ?? new IdResolver(redisManager, queryRouter);
  return resolver.resolvePaper(id);
};

export const updatePaper = async (
  queryRouter: QueryRouter,
  slug: string,
  data: any,
) => {
  const paper = await queryRouter.routeQuery(
    async (prisma: PrismaClient) => {
      const { thumbnail_url, ...rest } = data;
      return prisma.paper.update({
        where: { slug },
        data: {
          ...rest,
          ...(thumbnail_url !== undefined
            ? { thumbnailUrl: thumbnail_url }
            : {}),
        },
      });
    },
  );

  return paper ? exposeThumbnailUrl(paper) : null;
};

export const deletePaper = async (queryRouter: QueryRouter, slug: string) => {
  return queryRouter.routeQuery(
    async (prisma: PrismaClient) => {
      return prisma.paper.delete({
        where: { slug },
      });
    },
  );
};

export const searchPapers = async (
  queryRouter: QueryRouter,
  query: { q?: string; limit?: number; page?: number; sort?: string } = {},
) => {
  const searchTerm = query.q?.trim() || "";
  if (!searchTerm) {
    return { papers: [], total: 0, page: 1, hasMore: false, query: "" };
  }

  const limit = Math.max(Number(query.limit) || 20, 1);
  const page = Math.max(Number(query.page) || 1, 1);
  const skip = (page - 1) * limit;
  const sort = query.sort || "relevance";

  const papers = await queryRouter.routeQuery(
    async (prisma: PrismaClient) => {
      return prisma.paper.findMany({
        where: {
          OR: [
            { title: { contains: searchTerm, mode: "insensitive" } },
            { abstract: { contains: searchTerm, mode: "insensitive" } },
          ],
        },
        orderBy:
          sort === "latest"
            ? [{ publicationDate: "desc" }, { githubStars: "desc" }]
            : [{ githubStars: "desc" }, { publicationDate: "desc" }],
        take: limit,
        skip,
        select: paperSelect,
      });
    },
  );



  return {
    papers: papers.map((paper: any) => ({
      ...exposeThumbnailUrl(paper),
      authors: paper.authors.map(({ author }: any) => author),
      tasks: paper.tasks.map(({ task }: any) => task),
      methods: paper.methods.map(({ method }: any) => method),
    })),
    total: papers.length,
    page,
    hasMore: papers.length >= limit,
    query: searchTerm,
  };
};
