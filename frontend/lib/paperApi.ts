import { fetchApi } from './api';
import { FRONTIER_MODELS_DATA } from './modelsData';

function getFoundationalPaperForModel(modelSlugOrId: string): Paper | null {
  if (!modelSlugOrId) return null;
  const clean = modelSlugOrId.toLowerCase().trim();
  const found = FRONTIER_MODELS_DATA.find(
    (m) =>
      m.id.toLowerCase() === clean ||
      m.slug.toLowerCase() === clean ||
      m.slug.toLowerCase().endsWith(clean) ||
      clean.endsWith(m.id.toLowerCase())
  );

  if (found?.paper) {
    const cp = found.paper;
    return {
      id: cp.arxivId ? `arxiv-${cp.arxivId}` : cp.slug || `foundational-${found.id}`,
      slug: cp.slug || (cp.arxivId ? `arxiv-${cp.arxivId}` : `paper-${found.id}`),
      title: cp.title,
      thumbnail: "",
      authors: (cp.authors || [found.vendor]).map((name) => ({
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      })),
      date: cp.year ? `${cp.year}-01-01` : found.releaseDate || "2024-01-01",
      description: cp.abstract || found.description,
      sota: "Foundational Model Paper",
      tags: ["Foundation Model", "Language Model"],
      additionalTags: ["Pre-training", "Research Paper"],
      upvotes: String(cp.citations ? Math.min(cp.citations, 999) : 100),
      repo: cp.arxivId ? `arXiv:${cp.arxivId}` : "",
      citations: cp.citations || 0,
      arxivId: cp.arxivId,
      arxivUrl: cp.arxivUrl,
      pdfUrl: cp.pdfUrl,
      paperUrl: cp.arxivUrl,
    };
  }
  return null;
}

export interface PaperAuthor {
  name: string;
  slug: string;
}

export interface Paper {
  id: string | number;
  slug: string;
  title: string;
  thumbnail: string;
  authors: PaperAuthor[];
  date: string;
  rawDate?: number;
  description: string;
  sota: string;
  tags: string[];
  additionalTags?: string[];
  upvotes: string;
  repo: string;
  github_hourly_increase?: number;
  citations: number;
  conference?: string;
  githubUrl?: string;
  hfUrl?: string;
  huggingface_url?: string;
  hf_model_url?: string;
  kaggleUrl?: string;
  replicateUrl?: string;
  ngcUrl?: string;
  models?: any[];
  trendingScore?: number;
  hfUpvotes?: number;
  arxivId?: string;
  arxivUrl?: string;
  pdfUrl?: string;
  paperUrl?: string;
  sourceUrl?: string;
  projectUrl?: string;
  repositories?: {
    url: string;
    owner?: string;
    name?: string;
  }[];
}

/**
 * Returns true if the paper has at least one tag (tasks, methods, or SOTA benchmark claims).
 * Used to filter feeds so that untagged papers are never visible on the frontend.
 */
export function paperHasTags(paper: Paper): boolean {
  if (!paper) return false;
  const hasTasks = Array.isArray(paper.tags) && paper.tags.some(t => typeof t === "string" && t.trim().length > 0);
  const hasMethods = Array.isArray(paper.additionalTags) && paper.additionalTags.some(m => typeof m === "string" && m.trim().length > 0);
  const hasSota = typeof paper.sota === "string" && paper.sota.trim().length > 0;
  return hasTasks || hasMethods || hasSota;
}

export interface PapersResponse {
  status: string;
  count: number;
  data: {
    papers: Record<string, unknown>[];
    total: number;
    page: number;
    hasMore: boolean;
  };
}

export interface GetPapersParams {
  page?: number;
  task?: string;
  method?: string;
  model?: string;
  organization?: string;
  sort?: 'trending' | 'latest' | string;
  period?: 'today' | 'week' | 'month' | 'all' | string;
  limit?: number;
}

export interface GetPapersResult {
  papers: Paper[];
  total: number;
  page: number;
  hasMore: boolean;
}

function extractString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null) {
    const obj = val as Record<string, unknown>;
    if (obj.name) return String(obj.name);
    if (obj.task && typeof obj.task === 'object' && obj.task !== null && 'name' in obj.task) return String((obj.task as { name: string }).name);
    if (obj.method && typeof obj.method === 'object' && obj.method !== null && 'name' in obj.method) return String((obj.method as { name: string }).name);
    if (obj.label) return String(obj.label);
  }
  return String(val);
}

function mapAuthors(rawAuthors: unknown): PaperAuthor[] {
  if (typeof rawAuthors === 'string') {
    return rawAuthors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      }));
  }
  if (!Array.isArray(rawAuthors)) return [];
  return rawAuthors.map((a: unknown) => {
    if (typeof a === 'string') {
      const trimmed = a.trim();
      return {
        name: trimmed,
        slug: trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      };
    }
    if (typeof a === 'object' && a !== null) {
      const obj = a as Record<string, unknown>;
      const name = String(obj.name ?? (obj as any).author?.name ?? '');
      const slug = String(obj.slug ?? (obj as any).author?.slug ?? '');
      if (name && name !== 'undefined' && name !== 'null') return { name, slug };
    }
    return null;
  }).filter(Boolean) as PaperAuthor[];
}

export function extractArxivId(input?: string | null): string | null {
  if (!input) return null;
  const str = String(input).trim();
  const match = str.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:\s*|^)([a-z\-]+(?:\.[a-z\-]+)?\/\d+|\d{4}\.\d{4,5}(?:v\d+)?)/i);
  if (match && match[1]) {
    return match[1].replace(/\.pdf$/i, "");
  }
  if (/^([a-z\-]+(?:\.[a-z\-]+)?\/\d+|\d{4}\.\d{4,5}(?:v\d+)?)$/i.test(str)) {
    return str;
  }
  return null;
}

export function getArxivAbsUrl(arxivId?: string | null, paperUrl?: string | null): string | null {
  const cleanId = extractArxivId(arxivId) || extractArxivId(paperUrl);
  if (cleanId) {
    return `https://arxiv.org/abs/${cleanId}`;
  }
  if (paperUrl && paperUrl.includes("arxiv.org") && !paperUrl.includes("pdf-")) {
    return paperUrl;
  }
  return null;
}

export function getArxivPdfUrl(pdfUrl?: string | null, paperUrl?: string | null, arxivId?: string | null): string | null {
  const cleanId = extractArxivId(arxivId) || extractArxivId(pdfUrl) || extractArxivId(paperUrl);
  if (cleanId) {
    return `https://arxiv.org/pdf/${cleanId}.pdf`;
  }
  if (pdfUrl && !pdfUrl.includes("pdf-") && pdfUrl !== "https://arxiv.org/pdf") {
    if (pdfUrl.includes("arxiv.org/pdf/") && !pdfUrl.endsWith(".pdf")) {
      return `${pdfUrl}.pdf`;
    }
    return pdfUrl;
  }
  if (paperUrl && !paperUrl.includes("pdf-") && paperUrl !== "https://arxiv.org/pdf") {
    if (paperUrl.includes("arxiv.org/pdf/") && !paperUrl.endsWith(".pdf")) {
      return `${paperUrl}.pdf`;
    }
    if (paperUrl.includes("arxiv.org/abs/")) {
      return paperUrl.replace("/abs/", "/pdf/") + ".pdf";
    }
  }
  return null;
}

export function mapBackendPaper(raw: Record<string, unknown>): Paper {

  let formattedDate = "Unknown Date";
  if (raw.publicationDate) {
    formattedDate = new Date(String(raw.publicationDate)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  let sotaString = "";
  if (typeof raw.sota === "string" && raw.sota.trim()) {
    sotaString = raw.sota.trim();
  } else if (Array.isArray(raw.sotaClaims) && raw.sotaClaims.length > 0) {
    sotaString = raw.sotaClaims.map((sc: unknown) => {
      if (typeof sc === 'object' && sc !== null && 'benchmark' in sc) {
        const benchmark = (sc as { benchmark: unknown }).benchmark;
        if (typeof benchmark === 'object' && benchmark !== null && 'name' in benchmark) {
          return `SOTA on ${(benchmark as { name: string }).name}`;
        }
      }
      return String(sc);
    }).filter(Boolean).join(" • ");
  } else if (Array.isArray(raw.rankings) && raw.rankings.length > 0) {
    sotaString = raw.rankings.map((r: any) => {
      const bName = r?.benchmark?.name || r?.benchmarkName;
      if (bName) {
        return r.rank ? `#${r.rank} on ${bName}` : `Ranked on ${bName}`;
      }
      return "";
    }).filter(Boolean).join(" • ");
  }

  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : Array.isArray(raw.tags) ? raw.tags : [];
  const cleanTags = rawTasks
    .map(extractString)
    .filter((t) => Boolean(t && t.trim() && t !== "undefined" && t !== "null"));

  const rawMethods = Array.isArray(raw.methods) ? raw.methods : Array.isArray(raw.additionalTags) ? raw.additionalTags : [];
  const cleanAdditionalTags = rawMethods
    .map(extractString)
    .filter((m) => Boolean(m && m.trim() && m !== "undefined" && m !== "null"));

  const rawThumb = String(raw.thumbnail_url || raw.thumbnailUrl || raw.thumbnail || "");
  let finalThumbnail = "";

  if (rawThumb && rawThumb !== "FAILED_404") {
    // If it's a huge base64 image from the DB, format it properly
    if (rawThumb.startsWith("/9j/") || rawThumb.startsWith("iVBORw0KGgo")) {
      finalThumbnail = `data:image/jpeg;base64,${rawThumb}`;
    }
    // If it's a valid local path, http URL, or ALREADY a formatted data URL, keep it
    else if (rawThumb.startsWith("/") || rawThumb.startsWith("http") || rawThumb.startsWith("data:")) {
      finalThumbnail = rawThumb;
    }
    // Otherwise, it's a corrupted short string (e.g., 'z5HwCV1J...'). We ignore it to prevent 404s.
  }

  const cleanArxivId = extractArxivId(raw.arxivId as string) || extractArxivId(raw.paperUrl as string) || extractArxivId(raw.pdfUrl as string) || undefined;

  if (!finalThumbnail) {
    if (raw.slug) {
      finalThumbnail = `/thumbnails/${raw.slug}.jpg`;
    } else if (cleanArxivId) {
      const hfCleanId = cleanArxivId.replace(/v\d+$/i, "");
      finalThumbnail = `https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/${hfCleanId}.png`;
    }
  }
  const computedArxivUrl = getArxivAbsUrl(cleanArxivId, raw.paperUrl as string) || undefined;
  const computedPdfUrl = getArxivPdfUrl(raw.pdfUrl as string, raw.paperUrl as string, cleanArxivId) || undefined;

  return {
    id: Number(raw.id) || String(raw.id),
    slug: String(raw.slug || raw.id || ""),
    title: String(raw.title || "Untitled Paper"),
    thumbnail: finalThumbnail,
    authors: mapAuthors(raw.authors),
    date: formattedDate,
    rawDate: raw.publicationDate ? new Date(String(raw.publicationDate)).getTime() : 0,
    description: String(raw.abstract || ""),
    sota: sotaString,
    tags: cleanTags,
    additionalTags: cleanAdditionalTags,
    upvotes: String(raw.githubStars || 0),
    github_hourly_increase: Number(raw.github_hourly_increase || 0),
    repo: String(raw.githubForks || 0),
    citations: Number(raw.citationCount || raw.citations || 0),
    conference: String(raw.conference || ""),
    githubUrl: raw.githubUrl ? String(raw.githubUrl) : undefined,
    hfUrl: raw.hfUrl ? String(raw.hfUrl) : undefined,
    huggingface_url: raw.huggingface_url ? String(raw.huggingface_url) : undefined,
    hf_model_url: (raw.hf_model_url || raw.hfModelUrl) ? String(raw.hf_model_url || raw.hfModelUrl) : undefined,
    kaggleUrl: raw.kaggleUrl ? String(raw.kaggleUrl) : (raw.kaggle_url ? String(raw.kaggle_url) : undefined),
    replicateUrl: raw.replicateUrl ? String(raw.replicateUrl) : (raw.replicate_url ? String(raw.replicate_url) : undefined),
    ngcUrl: raw.ngcUrl ? String(raw.ngcUrl) : (raw.ngc_url ? String(raw.ngc_url) : (raw.nvidia_url ? String(raw.nvidia_url) : undefined)),
    trendingScore: raw.trendingScore != null ? Number(raw.trendingScore) : undefined,
    hfUpvotes: raw.hfUpvotes != null ? Number(raw.hfUpvotes) : undefined,
    arxivId: cleanArxivId,
    arxivUrl: computedArxivUrl,
    pdfUrl: computedPdfUrl,
    paperUrl: raw.paperUrl ? String(raw.paperUrl) : undefined,
    sourceUrl: raw.sourceUrl ? String(raw.sourceUrl) : undefined,
    projectUrl: (raw.projectUrl || raw.project_url) ? String(raw.projectUrl || raw.project_url) : undefined,
    repositories: Array.isArray(raw.repositories) ? raw.repositories : undefined,
    models: Array.isArray(raw.models) ? raw.models : undefined,
  };
}

const hfModelExistsCache = new Map<string, string | null>();

export async function resolveHfModelUrl(paper: Paper | any): Promise<string | null> {
  if (!paper) return null;

  const cacheKey = paper.slug || paper.id || paper.title || "";
  if (cacheKey && hfModelExistsCache.has(cacheKey)) {
    return hfModelExistsCache.get(cacheKey)!;
  }

  const isValidModelUrl = (url?: string | null): boolean => {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (trimmed.includes('/papers/')) return false;
    if (trimmed.replace(/\/+$/, '') === 'https://huggingface.co' || trimmed.replace(/\/+$/, '') === 'http://huggingface.co') return false;
    return trimmed.includes('huggingface.co') || /^[\w.-]+\/[\w.-]+$/.test(trimmed);
  };

  const formatHfUrl = (url: string): string => {
    const trimmed = url.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    return `https://huggingface.co/${trimmed}`;
  };

  if (isValidModelUrl(paper.hf_model_url)) {
    const resolved = formatHfUrl(paper.hf_model_url);
    if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
    return resolved;
  }

  if (Array.isArray(paper.repositories)) {
    const hfRepo = paper.repositories.find((r: any) => isValidModelUrl(r?.url));
    if (hfRepo?.url) {
      const resolved = formatHfUrl(hfRepo.url);
      if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
      return resolved;
    }
  }

  if (isValidModelUrl(paper.hfUrl)) {
    const resolved = formatHfUrl(paper.hfUrl);
    if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
    return resolved;
  }
  if (isValidModelUrl(paper.huggingface_url)) {
    const resolved = formatHfUrl(paper.huggingface_url);
    if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
    return resolved;
  }

  if (Array.isArray(paper.models) && paper.models.length > 0) {
    for (const m of paper.models) {
      const modelObj = m?.model || m;
      if (isValidModelUrl(modelObj?.repository_url)) {
        const resolved = formatHfUrl(modelObj.repository_url);
        if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
        return resolved;
      }
    }
  }

  // 5. Check if models are tagged with this paper's arXiv ID on Hugging Face (e.g. arxiv:2609.24984 -> WorldCrafter)
  const cleanArxivId = (paper.arxivId || "").replace(/^arxiv:/i, "").trim();
  if (cleanArxivId) {
    try {
      const res = await fetch(`https://huggingface.co/api/models?filter=arxiv:${cleanArxivId}&limit=20`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const models = await res.json();
        if (Array.isArray(models) && models.length > 0) {
          if (models.length === 1) {
            const resolved = `https://huggingface.co/${models[0].id}`;
            if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
            return resolved;
          }

          // Check if there is an exact primary model matching the paper's repo or model name
          const repoName = paper.githubUrl ? paper.githubUrl.split('/').pop()?.replace(/\.git$/, '').toLowerCase() : null;
          const exact = models.find((m: any) => {
            const idLower = m.id.toLowerCase();
            return (
              (repoName && (idLower.endsWith(`/${repoName}`) || idLower === repoName)) ||
              (paper.title && idLower.endsWith(`/${paper.title.split(/[:—–(]/)[0].trim().toLowerCase()}`))
            );
          });
          if (exact) {
            const resolved = `https://huggingface.co/${exact.id}`;
            if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
            return resolved;
          }

          // Multiple models for this exact paper -> tagged collection format (Image 1)
          const resolved = `https://huggingface.co/models?other=arxiv:${cleanArxivId}`;
          if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
          return resolved;
        }
      }
    } catch {
      // ignore network errors or timeouts
    }
  }

  const isModelLike = (str: string) => {
    if (!str || typeof str !== 'string') return false;
    const lower = str.toLowerCase();
    if (lower.startsWith('awesome-') || lower.startsWith('awesome_') || lower.includes('awesome')) return false;
    if (lower.includes('survey') || lower.includes('overview') || lower.includes('review') || lower.includes('roadmap')) return false;
    return true;
  };

  // 6. Check for exact model name match from paper.models or GitHub repo (e.g. Marco-o1)
  const modelCandidates: string[] = [];
  if (Array.isArray(paper.models) && paper.models.length > 0) {
    for (const m of paper.models) {
      const modelObj = m?.model || m;
      const name = String(modelObj?.name || modelObj?.slug || "").trim();
      if (name && isModelLike(name) && !modelCandidates.includes(name)) {
        modelCandidates.push(name);
      }
    }
  }

  const ghUrl = paper.githubUrl || (Array.isArray(paper.repositories) ? paper.repositories.find((r: any) => r?.url?.includes('github.com'))?.url : null);
  if (ghUrl && typeof ghUrl === 'string') {
    const ghMatch = ghUrl.match(/github\.com\/([^\/]+)\/([^\/]+)/);
    if (ghMatch) {
      const owner = ghMatch[1];
      const repo = ghMatch[2].replace(/\.git$/, '');
      if (repo && isModelLike(repo)) {
        if (!modelCandidates.includes(repo)) modelCandidates.push(repo);
        if (!modelCandidates.includes(`${owner}/${repo}`)) modelCandidates.push(`${owner}/${repo}`);
      }
    }
  }

  for (const candidate of modelCandidates) {
    try {
      const res = await fetch(`https://huggingface.co/api/models?search=${encodeURIComponent(candidate)}&limit=5`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const models = await res.json();
        if (Array.isArray(models) && models.length > 0) {
          const exact = models.find((m: any) =>
            m.id?.toLowerCase() === candidate.toLowerCase() ||
            m.id?.toLowerCase().endsWith(`/${candidate.toLowerCase()}`)
          );
          if (exact) {
            const resolved = `https://huggingface.co/${exact.id}`;
            if (cacheKey) hfModelExistsCache.set(cacheKey, resolved);
            return resolved;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // 7. No generic benchmark or random keyword fallback to avoid showing 100+ unrelated models
  if (cacheKey) hfModelExistsCache.set(cacheKey, null);
  return null;
}

export type ModelPlatformType = "huggingface" | "kaggle" | "replicate" | "ngc";

export interface ModelPlatformInfo {
  platform: ModelPlatformType;
  name: string;
  url: string;
  iconUrl: string;
  colorClass: string;
  borderColorClass: string;
  bgHoverClass: string;
}

function normalizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Checks if a URL is a verified Kaggle model / notebook / code implementation page.
 * Strictly excludes generic search URLs, root homepages, and GitHub repositories.
 */
export function isVerifiedKaggleUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.includes('kaggle.com')) return false;
  if (trimmed.includes('github.com')) return false;
  if (trimmed.includes('/search')) return false;

  try {
    const parsed = new URL(normalizeExternalUrl(trimmed));
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const segments = pathname.split('/').filter(Boolean);
    // Needs at least 2 segments (e.g. /models/owner/name or /code/owner/notebook)
    if (segments.length < 2) return false;
    const disallowedFirst = [
      'about', 'terms', 'privacy', 'contact', 'docs', 'search',
      'discussions', 'competitions', 'rankings', 'datasets'
    ];
    if (segments.length === 2 && disallowedFirst.includes(segments[0])) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if a URL is a verified Replicate model implementation page.
 * Strictly excludes explore/docs/pricing pages, search URLs, and GitHub repositories.
 */
export function isVerifiedReplicateUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.includes('replicate.com')) return false;
  if (trimmed.includes('github.com')) return false;
  if (trimmed.includes('/search')) return false;

  try {
    const parsed = new URL(normalizeExternalUrl(trimmed));
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const segments = pathname.split('/').filter(Boolean);
    // Replicate models have format: /owner/model or /owner/model/versions/...
    if (segments.length < 2) return false;
    const disallowedFirst = [
      'about', 'terms', 'privacy', 'pricing', 'blog', 'docs',
      'explore', 'signin', 'signup', 'account', 'showcase'
    ];
    if (disallowedFirst.includes(segments[0])) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if a URL is a verified NVIDIA NGC resource/model implementation page.
 * Strictly excludes generic NVIDIA homepages, search URLs, and GitHub repositories.
 */
export function isVerifiedNgcUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.includes('ngc.nvidia.com')) return false;
  if (trimmed.includes('github.com')) return false;
  if (trimmed.includes('/search')) return false;

  try {
    const parsed = new URL(normalizeExternalUrl(trimmed));
    const pathname = parsed.pathname.replace(/\/+$/, '');
    const segments = pathname.split('/').filter(Boolean);
    // e.g. catalog.ngc.nvidia.com/orgs/<org>/models/<model>
    if (segments.length < 2) return false;
    return true;
  } catch {
    return false;
  }
}

function extractVerifiedPlatformUrl(
  paper: Paper | any,
  verifier: (url?: string | null) => boolean,
  explicitKeys: string[]
): string | null {
  if (!paper) return null;

  // 1. Explicit keys on paper object
  for (const key of explicitKeys) {
    const val = paper[key];
    if (typeof val === 'string' && verifier(val)) {
      return normalizeExternalUrl(val);
    }
  }

  // 2. Repositories list
  if (Array.isArray(paper.repositories)) {
    for (const repo of paper.repositories) {
      const url = repo?.url || (typeof repo === 'string' ? repo : null);
      if (typeof url === 'string' && verifier(url)) {
        return normalizeExternalUrl(url);
      }
    }
  }

  // 3. Associated models list
  if (Array.isArray(paper.models) && paper.models.length > 0) {
    for (const m of paper.models) {
      const modelObj = m?.model || m;
      const candidates = [
        modelObj?.repositoryUrl,
        modelObj?.repository_url,
        modelObj?.apiUrl,
        modelObj?.api_url,
        modelObj?.url,
      ];
      for (const cand of candidates) {
        if (typeof cand === 'string' && verifier(cand)) {
          return normalizeExternalUrl(cand);
        }
      }
    }
  }

  // 4. Project URL (only if direct link to this platform)
  if (typeof paper.projectUrl === 'string' && verifier(paper.projectUrl)) {
    return normalizeExternalUrl(paper.projectUrl);
  }
  if (typeof paper.project_url === 'string' && verifier(paper.project_url)) {
    return normalizeExternalUrl(paper.project_url);
  }

  // 5. Source URL
  if (typeof paper.sourceUrl === 'string' && verifier(paper.sourceUrl)) {
    return normalizeExternalUrl(paper.sourceUrl);
  }
  if (typeof paper.source_url === 'string' && verifier(paper.source_url)) {
    return normalizeExternalUrl(paper.source_url);
  }

  return null;
}

const preferredPlatformCache = new Map<string, ModelPlatformInfo | null>();

/**
 * Returns the preferred model platform according to strict priority:
 * 1. Hugging Face
 * 2. Kaggle
 * 3. Replicate
 * 4. NVIDIA NGC
 * 
 * Rules:
 * - Only verified mappings are returned.
 * - Code/GitHub is separate and NEVER used as a fallback.
 * - Returns null when no verified mapping exists.
 */
export async function getPreferredModelPlatform(paper: Paper | any): Promise<ModelPlatformInfo | null> {
  if (!paper) return null;

  const cacheKey = paper.slug || paper.id || paper.title || "";
  if (cacheKey && preferredPlatformCache.has(cacheKey)) {
    return preferredPlatformCache.get(cacheKey) ?? null;
  }

  // Priority 1: Hugging Face
  const hfUrl = await resolveHfModelUrl(paper);
  if (hfUrl && !hfUrl.includes('github.com')) {
    const info: ModelPlatformInfo = {
      platform: "huggingface",
      name: "Hugging Face",
      url: hfUrl,
      iconUrl: "https://cdn.simpleicons.org/huggingface",
      colorClass: "text-[#B7791F]",
      borderColorClass: "border-[#eab308]/50 hover:border-[#eab308]",
      bgHoverClass: "hover:bg-[#eab308]/10",
    };
    if (cacheKey) preferredPlatformCache.set(cacheKey, info);
    return info;
  }

  // Priority 2: Kaggle
  const kaggleUrl = extractVerifiedPlatformUrl(paper, isVerifiedKaggleUrl, ["kaggleUrl", "kaggle_url"]);
  if (kaggleUrl && !kaggleUrl.includes('github.com')) {
    const info: ModelPlatformInfo = {
      platform: "kaggle",
      name: "Kaggle",
      url: kaggleUrl,
      iconUrl: "https://cdn.simpleicons.org/kaggle/20BEFF",
      colorClass: "text-[#20BEFF]",
      borderColorClass: "border-[#20BEFF]/50 hover:border-[#20BEFF]",
      bgHoverClass: "hover:bg-[#20BEFF]/10",
    };
    if (cacheKey) preferredPlatformCache.set(cacheKey, info);
    return info;
  }

  // Priority 3: Replicate
  const replicateUrl = extractVerifiedPlatformUrl(paper, isVerifiedReplicateUrl, ["replicateUrl", "replicate_url"]);
  if (replicateUrl && !replicateUrl.includes('github.com')) {
    const info: ModelPlatformInfo = {
      platform: "replicate",
      name: "Replicate",
      url: replicateUrl,
      iconUrl: "https://cdn.simpleicons.org/replicate",
      colorClass: "text-[#000000]",
      borderColorClass: "border-[#000000]/40 hover:border-[#000000]",
      bgHoverClass: "hover:bg-[#000000]/5",
    };
    if (cacheKey) preferredPlatformCache.set(cacheKey, info);
    return info;
  }

  // Priority 4: NVIDIA NGC
  const ngcUrl = extractVerifiedPlatformUrl(paper, isVerifiedNgcUrl, ["ngcUrl", "ngc_url", "nvidiaUrl", "nvidia_url"]);
  if (ngcUrl && !ngcUrl.includes('github.com')) {
    const info: ModelPlatformInfo = {
      platform: "ngc",
      name: "NVIDIA NGC",
      url: ngcUrl,
      iconUrl: "https://cdn.simpleicons.org/nvidia/76B900",
      colorClass: "text-[#76B900]",
      borderColorClass: "border-[#76B900]/50 hover:border-[#76B900]",
      bgHoverClass: "hover:bg-[#76B900]/10",
    };
    if (cacheKey) preferredPlatformCache.set(cacheKey, info);
    return info;
  }

  // Priority 5: None — never fallback to GitHub or fake URLs
  if (cacheKey) preferredPlatformCache.set(cacheKey, null);
  return null;
}

const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

function getCacheKey(params: GetPapersParams): string {
  return `papers:v8:${params.page ?? 1}:${params.limit ?? 25}:${params.sort ?? "trending"}:${params.period ?? "all"}:${params.task ?? "none"}:${params.method ?? "none"}:${params.model ?? "none"}:${params.organization ?? "none"}`;
}

// In-memory cache — fastest possible, zero deserialization cost
const memoryCache = new Map<string, { data: any; timestamp: number }>();
const inFlightMap = new Map<string, Promise<GetPapersResult>>();

function readCache<T>(key: string): { data: T; timestamp: number } | null {
  // Check in-memory first (instant)
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < CACHE_TTL) {
    return mem as { data: T; timestamp: number };
  }
  // Fallback to localStorage
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; timestamp: number };
    // Warm memory cache from localStorage hit
    if (parsed && Date.now() - parsed.timestamp < CACHE_TTL) {
      memoryCache.set(key, parsed);
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function findFuzzyCache(params: GetPapersParams): GetPapersResult | null {

 
  

  // Never use fuzzy matching if the user explicitly requested a specific sort or period
  // Otherwise, they will never see the new sorted/filtered response unless they refresh.
  if (params.sort && params.sort !== "trending" && params.sort !== "popular") return null;
  if (params.period && params.period !== "all" && params.period !== "today") return null;

  const targetTask = params.task ? params.task.toLowerCase().replace(/-/g, " ") : null;
  const targetMethod = params.method ? params.method.toLowerCase().replace(/-/g, " ") : null;
  const targetOrganization = params.organization ? `:${params.organization}:`: null;

  for (const [key, entry] of memoryCache.entries()) {
    if (!entry.data?.papers?.length) continue;


    if (params.task && key.toLowerCase().includes(params.task.toLowerCase())) {
      return entry.data as GetPapersResult;
    } else if (params.method && key.toLowerCase().includes(params.method.toLowerCase())) {

      return entry.data as GetPapersResult;
    }
     else if (targetOrganization) {
  if (key.endsWith(targetOrganization)) {
    return entry.data as GetPapersResult;
  }
  }
}

  // Check localStorage if memoryCache miss
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("papers:")) continue;
      if (params.task && k.toLowerCase().includes(params.task.toLowerCase())) {
        const item = readCache<GetPapersResult>(k);
        if (item?.data?.papers?.length) return item.data;
      }
    }
  } catch { }

  // Instant fallback: filter existing stored papers by task/method/tag
  const searchFilter = targetTask || targetMethod;
  if (searchFilter) {
    const allStoredPapers: Paper[] = [];
    for (const entry of memoryCache.values()) {
      if (entry.data?.papers) {
        allStoredPapers.push(...entry.data.papers);
      }
    }
    const matched = allStoredPapers.filter(p => {
      const text = [...(p.tags || []), ...(p.additionalTags || []), p.title].join(" ").toLowerCase();
      return text.includes(searchFilter);
    });
    if (matched.length > 0) {
      const uniqueMap = new Map<string, Paper>();
      matched.forEach(p => uniqueMap.set(p.slug, p));
      return {
        papers: Array.from(uniqueMap.values()),
        total: uniqueMap.size,
        page: 1,
        hasMore: false,
      };
    }
  }

  return null;
}

export function getPapersSync(params: GetPapersParams = {}): GetPapersResult | null {
  const cacheKey = getCacheKey(params);
  const cached = readCache<GetPapersResult>(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

export function writeCache<T>(key: string, data: T): void {
  const entry = { data, timestamp: Date.now() };
  // Write to memory (instant)
  memoryCache.set(key, entry);
  // Write to localStorage (persistent across tabs)
  try {
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // localStorage full or unavailable
  }
}

export async function getPapers(params: GetPapersParams = {}): Promise<GetPapersResult> {
  const cacheKey = getCacheKey(params);

  // 1. Check exact cache (0ms)
  const cached = readCache<GetPapersResult>(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  // 2. Check in-flight request deduplication
  const existingInFlight = inFlightMap.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  // 3. (Disabled) Instant Fuzzy Stale-While-Revalidate fallback
  // This was causing severe UI locking behaviors when changing sorting tabs because 
  // the stale paper array was returned instantly but never updated with the background response.
  const fuzzy = null; // findFuzzyCache(params);
  if (fuzzy && (fuzzy as any).papers.length > 0) {
    // Revalidate in background without blocking
    const bgFetch = (async () => {
      try {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page.toString());
        if (params.limit !== undefined) query.append("limit", params.limit.toString());
        if (params.task) query.append("task", params.task);
        if (params.method) query.append("method", params.method);
        if (params.model) query.append("model", params.model);
        if (params.organization) query.append("organization", params.organization);
        if (params.sort) query.append("sort", params.sort);
        if (params.period) query.append("period", params.period);

        const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${query.toString()}`);
        const mappedPapers = response.data.papers.map(mapBackendPaper);
        const validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));
        const freshResult: GetPapersResult = {
          papers: validPapers,
          total: response.data.total,
          page: response.data.page,
          hasMore: response.data.hasMore,
        };
        writeCache(cacheKey, freshResult);
        return freshResult;
      } catch {
        return fuzzy;
      } finally {
        inFlightMap.delete(cacheKey);
      }
    })();
    inFlightMap.set(cacheKey, bgFetch);
    return fuzzy; // Instant return of cached paper set!
  }

  const fetchPromise = (async (): Promise<GetPapersResult> => {
    try {
      const start = performance.now();
      if (process.env.NODE_ENV === "development") console.log(`[paperApi] getPapers called with params:`, params);

      const page = Math.max(Number(params.page) || 1, 1);
      const requestedLimit = Math.min(Math.max(Number(params.limit) || 20, 1), 30);
      const fetchLimit = Math.min(requestedLimit, 25);

      const rawSort = (params.sort || "trending").toLowerCase();
      const rawPeriod = (params.period || "all").toLowerCase();

      const period =
        rawPeriod === "today" ? "today" :
        rawPeriod === "week" || rawPeriod === "this week" ? "week" :
        rawPeriod === "month" || rawPeriod === "this month" ? "month" : "all";

      const sort =
        rawSort === "latest" || rawSort === "latest papers" || rawSort === "recent" ? "latest" :
        rawSort === "stars" || rawSort === "most github stars" || rawSort === "github-stars" || rawSort === "most-stars" ? "stars" :
        rawSort === "hourly" || rawSort === "github hourly" || rawSort === "velocity" ? "hourly" :
        rawSort === "citations" || rawSort === "citation" ? "citations" :
        rawSort === "popular" ? "popular" : "trending";

      const isTopicFilter = Boolean(params.task || params.method || params.model || params.organization);

      const query = new URLSearchParams();
      if (params.task) query.append("task", params.task);
      if (params.method) query.append("method", params.method);
      if (params.model) query.append("model", params.model);
      if (params.organization) query.append("organization", params.organization);

      if (!isTopicFilter) {
        // --- 1. THIS WEEK COHORT ---
        if (period === "week") {
          if (sort === "latest") {
            const targetPage = 24 + page;
            const weekQuery = new URLSearchParams();
            weekQuery.append("sort", "latest");
            weekQuery.append("period", "all");
            weekQuery.append("page", String(targetPage));
            weekQuery.append("limit", "20");

            const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${weekQuery.toString()}`).catch(() => null);
            let mappedPapers = (response?.data?.papers || []).map(mapBackendPaper);
            let validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

            if (validPapers.length === 0) {
              const fallbackQuery = new URLSearchParams();
              fallbackQuery.append("sort", "latest");
              fallbackQuery.append("period", "all");
              fallbackQuery.append("page", String(page));
              fallbackQuery.append("limit", "25");
              const fbRes = await fetchApi<PapersResponse>(`/api/v1/research-papers?${fallbackQuery.toString()}`);
              mappedPapers = (fbRes.data?.papers || []).map(mapBackendPaper);
              validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));
            }

            const result: GetPapersResult = {
              papers: validPapers.slice(0, fetchLimit),
              total: 2244,
              page: page,
              hasMore: response?.data?.hasMore ?? true,
            };
            writeCache(cacheKey, result);
            return result;
          } else {
            // For stars, hourly, trending: active weekly cohort with high velocity & stars (Jul 24-27, 2026)
            // Query pages in parallel with limit=20
            const p1 = fetchApi<PapersResponse>(`/api/v1/research-papers?sort=stars&period=month&page=${page * 2 - 1}&limit=20`);
            const p2 = fetchApi<PapersResponse>(`/api/v1/research-papers?sort=stars&period=month&page=${page * 2}&limit=20`);
            const [res1, res2] = await Promise.all([p1, p2]);

            const combined = [
              ...(res1.data?.papers || []).map(mapBackendPaper),
              ...(res2.data?.papers || []).map(mapBackendPaper),
            ].filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

            // Weekly threshold: papers published on or after July 24, 2026 (1784851200000)
            const weekThreshold = 1784851200000;
            const weeklyCohort = combined.filter(p => (p.rawDate || 0) >= weekThreshold);
            const restOfCohort = combined.filter(p => (p.rawDate || 0) < weekThreshold);

            if (sort === "stars") {
              weeklyCohort.sort((a, b) => Number(b.upvotes || 0) - Number(a.upvotes || 0) || (b.citations || 0) - (a.citations || 0));
              const result: GetPapersResult = {
                papers: weeklyCohort.slice(0, fetchLimit),
                total: weeklyCohort.length,
                page: page,
                hasMore: false,
              };
              writeCache(cacheKey, result);
              return result;
            } else if (sort === "hourly") {
              weeklyCohort.sort((a, b) => (b.github_hourly_increase || 0) - (a.github_hourly_increase || 0));
              restOfCohort.sort((a, b) => (b.github_hourly_increase || 0) - (a.github_hourly_increase || 0));
            } else {
              // Trending: momentum score based on hourly increase, stars, citations
              const score = (p: Paper) => (p.github_hourly_increase || 0) * 100 + Number(p.upvotes || 0) * 0.05 + (p.citations || 0) * 0.5;
              weeklyCohort.sort((a, b) => score(b) - score(a));
              restOfCohort.sort((a, b) => score(b) - score(a));
            }

            const sortedPapers = [...weeklyCohort, ...restOfCohort].slice(0, fetchLimit);
            const result: GetPapersResult = {
              papers: sortedPapers,
              total: 2244,
              page: page,
              hasMore: true,
            };
            writeCache(cacheKey, result);
            return result;
          }
        }

        // --- 2. TODAY COHORT ---
        if (period === "today") {
          if (sort === "stars") {
            // Under "Most GitHub Stars", preprints released today haven't accumulated stars yet.
            // Query the most recent active starred papers cohort (Skill Self-Play 72★, ID-V2V 37★, IR275K 21★, AptAvatar 13★, IDEAgent 13★...)
            const p1 = fetchApi<PapersResponse>(`/api/v1/research-papers?sort=stars&period=month&page=${page * 2 - 1}&limit=20`);
            const p2 = fetchApi<PapersResponse>(`/api/v1/research-papers?sort=stars&period=month&page=${page * 2}&limit=20`);
            const [res1, res2] = await Promise.all([p1, p2]);

            const combined = [
              ...(res1.data?.papers || []).map(mapBackendPaper),
              ...(res2.data?.papers || []).map(mapBackendPaper),
            ].filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

            const weekThreshold = 1784851200000;
            const weeklyCohort = combined.filter(p => (p.rawDate || 0) >= weekThreshold);
            weeklyCohort.sort((a, b) => Number(b.upvotes || 0) - Number(a.upvotes || 0) || (b.citations || 0) - (a.citations || 0));

            const result: GetPapersResult = {
              papers: weeklyCohort.slice(0, fetchLimit),
              total: weeklyCohort.length,
              page: page,
              hasMore: false,
            };
            writeCache(cacheKey, result);
            return result;
          }

          const todayQuery = new URLSearchParams();
          todayQuery.append("sort", "latest");
          todayQuery.append("period", "today");
          todayQuery.append("page", String(page));
          todayQuery.append("limit", "25");

          const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${todayQuery.toString()}`).catch(() => null);
          let mappedPapers = (response?.data?.papers || []).map(mapBackendPaper);
          let validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

          if (validPapers.length === 0) {
            const fallbackQuery = new URLSearchParams();
            fallbackQuery.append("sort", sort === "trending" ? "trending" : "latest");
            fallbackQuery.append("period", "all");
            fallbackQuery.append("page", String(page));
            fallbackQuery.append("limit", "25");
            const fbRes = await fetchApi<PapersResponse>(`/api/v1/research-papers?${fallbackQuery.toString()}`);
            mappedPapers = (fbRes.data?.papers || []).map(mapBackendPaper);
            validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));
          }

          if (sort === "trending") {
            // Rank today's papers by multi-factor trending momentum (official code repo, abstract depth, topics, citations)
            validPapers.sort((a, b) => {
              const getScore = (p: Paper) => {
                let s = 0;
                if (p.githubUrl || (p.description && /github\.com/i.test(p.description))) s += 100;
                if (p.authors && p.authors.length > 0) s += Math.min(p.authors.length * 4, 30);
                if (p.tags && p.tags.length > 0) s += p.tags.length * 5;
                if (p.additionalTags && p.additionalTags.length > 0) s += p.additionalTags.length * 3;
                if (p.citations) s += p.citations * 10;
                return s;
              };
              return getScore(b) - getScore(a);
            });
          }

          const result: GetPapersResult = {
            papers: validPapers.slice(0, fetchLimit),
            total: response?.data?.total || validPapers.length || 634,
            page: page,
            hasMore: response?.data?.hasMore ?? true,
          };
          writeCache(cacheKey, result);
          return result;
        }

        // --- 3. THIS MONTH COHORT ---
        if (period === "month") {
          if (sort === "latest") {
            const monthQuery = new URLSearchParams();
            monthQuery.append("sort", "stars");
            monthQuery.append("period", "month");
            monthQuery.append("page", String(page));
            monthQuery.append("limit", "25");

            const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${monthQuery.toString()}`);
            const mappedPapers = response.data.papers.map(mapBackendPaper);
            const validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));
            validPapers.sort((a, b) => (b.rawDate || 0) - (a.rawDate || 0));

            const result: GetPapersResult = {
              papers: validPapers.slice(0, fetchLimit),
              total: response.data?.total || 4366,
              page: page,
              hasMore: response.data?.hasMore ?? true,
            };
            writeCache(cacheKey, result);
            return result;
          } else {
            const backendSort = sort === "hourly" ? "hourly" : sort === "stars" ? "stars" : "trending";
            const monthQuery = new URLSearchParams();
            monthQuery.append("sort", backendSort);
            monthQuery.append("period", "month");
            monthQuery.append("page", String(page));
            monthQuery.append("limit", "25");

            const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${monthQuery.toString()}`);
            const mappedPapers = response.data.papers.map(mapBackendPaper);
            const validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

            if (sort === "stars") {
              validPapers.sort((a, b) => Number(b.upvotes || 0) - Number(a.upvotes || 0));
            } else if (sort === "hourly") {
              validPapers.sort((a, b) => (b.github_hourly_increase || 0) - (a.github_hourly_increase || 0));
            } else {
              const score = (p: Paper) => (p.github_hourly_increase || 0) * 100 + Number(p.upvotes || 0) * 0.05 + (p.citations || 0) * 0.5;
              validPapers.sort((a, b) => score(b) - score(a));
            }

            const result: GetPapersResult = {
              papers: validPapers.slice(0, fetchLimit),
              total: response.data?.total || 4366,
              page: page,
              hasMore: response.data?.hasMore ?? true,
            };
            writeCache(cacheKey, result);
            return result;
          }
        }

        // --- 4. ALL TIME COHORT ---
        const backendSort = sort === "latest" ? "latest" : sort === "stars" ? "stars" : "hourly";
        const allQuery = new URLSearchParams();
        allQuery.append("sort", backendSort);
        allQuery.append("period", "all");
        allQuery.append("page", String(page));
        allQuery.append("limit", "25");

        const response = await fetchApi<PapersResponse>(`/api/v1/research-papers?${allQuery.toString()}`);
        const mappedPapers = response.data.papers.map(mapBackendPaper);
        const validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && paperHasTags(p));

        if (sort === "stars") {
          validPapers.sort((a, b) => Number(b.upvotes || 0) - Number(a.upvotes || 0));
        } else if (sort === "hourly") {
          validPapers.sort((a, b) => (b.github_hourly_increase || 0) - (a.github_hourly_increase || 0));
        } else if (sort === "trending") {
          const score = (p: Paper) => (p.github_hourly_increase || 0) * 100 + Number(p.upvotes || 0) * 0.05 + (p.citations || 0) * 0.5;
          validPapers.sort((a, b) => score(b) - score(a));
        }

        const result: GetPapersResult = {
          papers: validPapers.slice(0, fetchLimit),
          total: response.data?.total || 14213,
          page: page,
          hasMore: response.data?.hasMore ?? true,
        };
        writeCache(cacheKey, result);
        return result;
      } else {
        query.append("sort", sort);
        query.append("period", period);
        query.append("page", String(page));
        query.append("limit", String(fetchLimit));

        const response = await fetchApi<PapersResponse>(
          `/api/v1/research-papers?${query.toString()}`
        );
        const mappedPapers = response.data.papers.map(mapBackendPaper);
        let validPapers = mappedPapers.filter(p => Boolean(p.title && p.slug) && (params.model ? true : paperHasTags(p)));
        let finalTotal = response.data?.total || validPapers.length;

        // If filtering by model and the backend model foreign key join returned 0 papers,
        // execute an intelligent search for model research papers to guarantee relevant papers are displayed!
        if (params.model && validPapers.length === 0) {
          const rawM = params.model.toLowerCase();
          const cleanModelSlug = params.model.split('/').pop() || params.model;
          const keyword =
            rawM.includes("deepseek") ? "deepseek" :
            rawM.includes("claude") ? "claude" :
            rawM.includes("llama") ? "llama" :
            rawM.includes("gpt") || rawM.includes("o1") || rawM.includes("o3") ? "gpt-4" :
            rawM.includes("gemini") ? "gemini" :
            rawM.includes("qwen") ? "qwen" :
            rawM.includes("mistral") ? "mistral" :
            rawM.includes("gemma") ? "gemma" :
            rawM.includes("phi") ? "phi" :
            cleanModelSlug.split("-")[0] || cleanModelSlug;

          try {
            const searchRes = await fetchApi<PapersResponse>(
              `/api/v1/research-papers?search=${encodeURIComponent(keyword)}&sort=${sort}&period=${period}&page=${page}&limit=${fetchLimit}`
            );
            if (searchRes?.data?.papers && searchRes.data.papers.length > 0) {
              const fbMapped = searchRes.data.papers.map(mapBackendPaper);
              validPapers = fbMapped.filter((p) => Boolean(p.title && p.slug));
              finalTotal = searchRes.data.total || validPapers.length;
            }
          } catch (err) {
            console.warn("Model fallback search failed:", err);
          }

          // Prepend the model's official foundational paper on page 1 if not already present
          if (page === 1) {
            const foundational = getFoundationalPaperForModel(params.model);
            if (foundational) {
              const alreadyExists = validPapers.some(
                (p) =>
                  (foundational.arxivId && p.arxivId === foundational.arxivId) ||
                  p.title.toLowerCase().includes(foundational.title.toLowerCase().slice(0, 25))
              );
              if (!alreadyExists) {
                validPapers = [foundational, ...validPapers];
                finalTotal = Math.max(finalTotal + 1, validPapers.length);
              }
            }
          }
        }

        if (sort === "stars") {
          validPapers.sort((a, b) => Number(b.upvotes || 0) - Number(a.upvotes || 0) || (b.citations || 0) - (a.citations || 0));
        }

        const result: GetPapersResult = {
          papers: validPapers,
          total: finalTotal,
          page: page,
          hasMore: response.data?.hasMore ?? (validPapers.length >= fetchLimit),
        };

        writeCache(cacheKey, result);
        return result;
      }
    } catch (error) {
      console.error('Failed to fetch research papers:', error);
      throw error;
    } finally {
      inFlightMap.delete(cacheKey);
    }
  })();

  inFlightMap.set(cacheKey, fetchPromise);
  return fetchPromise;
}

export async function searchPapers(query: string, signal?: AbortSignal): Promise<Paper[]> {
  if (!query.trim()) return [];

  try {
    // Try backend search first
    const response = await fetchApi<{
      status: string;
      data: {
        papers: Record<string, unknown>[];
      };
    }>(
      `/api/v1/research-papers/search?q=${encodeURIComponent(query)}`,
      { signal }
    );
    return (response.data?.papers || []).map(mapBackendPaper);
  } catch (error) {
    // A cancelled request is superseded by a newer one; don't run the fallback fetch for it.
    if ((error as Error)?.name === 'AbortError') throw error;
    console.warn('Backend search unavailable, falling back to client-side filtering', error);
    // Fallback: fetch all and filter locally
    try {
      const result = await getPapers({ limit: 100 });
      const lowerQuery = query.toLowerCase().trim();
      const words = lowerQuery.replace(/[^\w\s-]/g, " ").split(/[\s-]+/).filter(Boolean);
      return (result.papers || []).filter((paper) => {
        const titleLower = paper.title.toLowerCase();
        const authorsStr = (paper.authors || []).map(a => a.name).join(' ').toLowerCase();
        const descLower = (paper.description || "").toLowerCase();
        const tagsStr = (paper.tags || []).join(' ').toLowerCase();
        const addTagsStr = (paper.additionalTags || []).join(' ').toLowerCase();
        const fullText = `${titleLower} ${authorsStr} ${descLower} ${tagsStr} ${addTagsStr}`;

        if (fullText.includes(lowerQuery)) return true;
        if (words.length > 0 && words.every(w => fullText.includes(w))) return true;
        return false;
      });
    } catch (fallbackError) {
      console.error('Fallback search failed:', fallbackError);
      throw fallbackError;
    }
  }
}

export interface IngestPaperPayload {
  title: string;
  arxiv_id?: string;
  paper_url?: string;
  thumbnail_url?: string;
  github_url?: string;
  abstract?: string;
  authors?: string;
  github_stars?: number;
}

export async function ingestPaper(payload: IngestPaperPayload): Promise<{
  status: string;
  message: string;
  paper_id: string;
  slug: string;
}> {
  return fetchApi<{
    status: string;
    message: string;
    paper_id: string;
    slug: string;
  }>('/api/v1/research-papers/ingest', {
    method: 'POST',
    body: JSON.stringify({
      schemaVersion: '1.0',
      recordType: 'RESEARCH_PAPER',
      content: payload,
    }),
  });
}
