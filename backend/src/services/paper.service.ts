import { PrismaClient, Prisma } from "../generated/prisma/client";
import { QueryRouter } from "../routing/index.js";
import { QueryIntent, QueryType } from "../routing/types.js";
import { ShardId } from "../database/shard-config.js";
import { IdResolver } from "../routing/IdResolver";
import { redisManager } from "../lib/redis.js";
import { CursorManager } from "../pagination/CursorManager.js";
import { SortingEngine } from "../pagination/SortingEngine.js";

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
    paper.authors?.length || 0,
    paper.tasks?.length || 0,
    paper.methods?.length || 0,
    paper.sotaClaims?.length || 0,
    paper.rankings?.length || 0,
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
  const safeTitle = data.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const slug = `${safeTitle.substring(0, 50)}-${Math.random().toString(36).substring(2, 10)}`;

  const intent: QueryIntent = {
    type: QueryType.WRITE,
    entity: "paper",
    operation: "create",
    data: { ...data, slug },
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
      return prisma.paper.create({
        data: {
          slug,
          title: data.title,
          paperUrl: data.paper_url,
          thumbnailUrl: data.thumbnail_url,
          projectUrl: data.github_url,
          citationCount: data.github_stars || 0,
        },
      });
    },
  );

  return routingResult.results[0];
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

  const intent: QueryIntent = {
    type: QueryType.READ,
    entity: "paper",
    operation: "findMany",
    filters: {
      sort,
      task: query.task,
      method: query.method,
      model: query.model,
      period,
    },
  };

  const routingResult = await queryRouter.routeQuery<PaperQueryResult>(
    intent,
    async (prisma, _shardId) => {
      // Pass 1: Fetch only the sorting columns and identifiers
      const lightweightSelect = {
        id: true,
        slug: true,
        publicationDate: true,
        githubStars: true,
        citationCount: true,
        title: true,
      };

      const top8 = await prisma.paper.findMany({
        where,
        orderBy,
        take: 8,
        select: lightweightSelect as any,
      });

      let rest: any[] = [];
      if (perShardTake > 8) {
        rest = await prisma.paper.findMany({
          where,
          orderBy,
          take: perShardTake - 8,
          skip: 8,
          select: lightweightSelect as any,
        });
      }

      return [...top8, ...rest];
    },
  );

  const mergedPapers = SortingEngine.nWayMerge<PaperQueryItem>(
    routingResult.results,
    sort,
  );
  const deduplicatedPapers = deduplicatePapers(mergedPapers);
  const globallySortedPapers = deduplicatedPapers; // Already perfectly sorted by nWayMerge and Map insertion order
  const total = globallySortedPapers.length;

  const decodedCursor = query.cursor
    ? CursorManager.decodeCursor(query.cursor)
    : null;
  if (decodedCursor) {
    CursorManager.validateCursorSort(decodedCursor, sort);
  }

  const cursorIndex = decodedCursor
    ? SortingEngine.findCursorIndex(globallySortedPapers, decodedCursor)
    : -1;
  if (decodedCursor && cursorIndex === -1) {
    throw new Error("Invalid cursor: cursor position was not found");
  }

  const startIndex = decodedCursor ? cursorIndex + 1 : skip;
  const safeStartIndex = Math.max(startIndex, 0);
  const lightweightPagePapers = globallySortedPapers.slice(
    safeStartIndex,
    safeStartIndex + limit,
  );
  const hasMore = safeStartIndex + lightweightPagePapers.length < total;
  const lastPaper = lightweightPagePapers[lightweightPagePapers.length - 1];
  
  // Pass 2: Fetch the full details for ONLY the papers on this page
  let pagePapers: any[] = [];
  if (lightweightPagePapers.length > 0) {
    const pageSlugs = lightweightPagePapers.map(p => p.slug);
    
    const intentPass2: QueryIntent = {
      type: QueryType.READ,
      entity: "paper",
      operation: "findMany",
      filters: { slugs: pageSlugs },
    };
    
    const pass2Result = await queryRouter.routeQuery<any>(
      intentPass2,
      async (prisma) => {
        return prisma.paper.findMany({
          where: { slug: { in: pageSlugs } },
          select: paperSelect,
        });
      }
    );
    
    const fullPapersMap = new Map();
    for (const papers of pass2Result.results) {
      if (Array.isArray(papers)) {
        for (const p of papers) {
          fullPapersMap.set(p.slug, p);
        }
      }
    }
    
    // Maintain the sorted order
    pagePapers = lightweightPagePapers.map(lightweightPaper => fullPapersMap.get(lightweightPaper.slug)).filter(Boolean);
  }
  const nextCursor =
    hasMore && lastPaper
      ? CursorManager.encodeCursor(
          SortingEngine.getCursorPayload(lastPaper, sort),
        )
      : null;

  return {
    papers: pagePapers.map((paper: any, index: number) => {
      if (page === 1 && index >= 8) {
        paper.thumbnailUrl = null;
        (paper as any).thumbnail_url = null;
      }
      return {
        ...exposeThumbnailUrl(paper),
        authors: paper.authors?.map(({ author }: any) => author) || [],
        tasks: paper.tasks?.map(({ task }: any) => task) || [],
        methods: paper.methods?.map(({ method }: any) => method) || [],
      };
    }),
    total,
    page,
    hasMore,
    nextCursor,
  };
};

export const getPaperThumbnailBySlug = async (
  queryRouter: QueryRouter,
  slug: string,
) => {
  const intent: QueryIntent = {
    type: QueryType.READ,
    entity: "paper",
    operation: "findUnique",
    filters: { slug },
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
      return prisma.paper.findUnique({
        where: { slug },
        select: { thumbnailUrl: true },
      });
    },
  );

  const paper = routingResult.results.find((p) => p !== null);
  return paper ? { thumbnailUrl: paper.thumbnailUrl } : null;
};

export const getPaperBySlug = async (
  queryRouter: QueryRouter,
  slug: string,
) => {
  const intent: QueryIntent = {
    type: QueryType.READ,
    entity: "paper",
    operation: "findUnique",
    filters: { slug },
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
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

  // Find the first non-null result
  const paper = routingResult.results.find((p) => p !== null);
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
  const intent: QueryIntent = {
    type: QueryType.UPDATE,
    entity: "paper",
    operation: "update",
    filters: { slug },
    data,
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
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

  const paper = routingResult.results[0];
  return paper ? exposeThumbnailUrl(paper) : null;
};

export const deletePaper = async (queryRouter: QueryRouter, slug: string) => {
  const intent: QueryIntent = {
    type: QueryType.DELETE,
    entity: "paper",
    operation: "delete",
    filters: { slug },
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
      return prisma.paper.delete({
        where: { slug },
      });
    },
  );

  return routingResult.results[0];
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

  const intent: QueryIntent = {
    type: QueryType.READ,
    entity: "paper",
    operation: "findMany",
    filters: { q: searchTerm, sort },
  };

  const routingResult = await queryRouter.routeQuery(
    intent,
    async (prisma, _shardId) => {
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

  const seenSlugs = new Set<string>();
  const papers: PaperFindManyResult = [];

  for (const shardResults of routingResult.results) {
    if (!shardResults) continue;
    for (const paper of shardResults) {
      if (!seenSlugs.has(paper.slug)) {
        seenSlugs.add(paper.slug);
        papers.push(paper);
      }
    }
  }

  return {
    papers: papers.map((paper) => ({
      ...exposeThumbnailUrl(paper),
      authors: paper.authors.map(({ author }) => author),
      tasks: paper.tasks.map(({ task }) => task),
      methods: paper.methods.map(({ method }) => method),
    })),
    total: papers.length,
    page,
    hasMore: papers.length >= limit,
    query: searchTerm,
  };
};
