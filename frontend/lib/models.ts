import { fetchApi } from './api';
import { getPapers } from './paperApi';

// Base interface to eliminate duplicate field definitions
export interface BaseModel {
  id: string;
  name: string;
  slug: string;
  vendor: string;
  vendorLogoUrl?: string;
  releaseDate: string | null;
  parameterCount: string | null;
  modality: string | null;
  accessType: string | null;
  opennessType: string | null;
  description: string | null;
  benchmarkScore: Record<string, number> | null;
  modelFamily: string | null;
  category: string | null;
  capabilities: string[] | null;
  researchAreas: string[] | null;
  architecture: string | null;
  contextWindow: string | null;
  license: string | null;
  paperUrl: string | null;
  repositoryUrl: string | null;
  apiUrl: string | null;
  createdAt: string;
  paperCount: number;
  citationCount: number;
  githubStars: number;
  trendingScore: number;
}

export interface BackendModelItem extends BaseModel {
  modelVersions: string[] | null;
  releaseNotes: string | null;
}

export interface ModelTask {
  id: string;
  name: string;
  slug: string;
  color: string | null;
}

export interface ModelPaper {
  id: string;
  title: string;
  slug: string;
  citationCount: number;
  githubStars: number;
}

export interface BackendModelDetail extends BackendModelItem {
  papers: { paper_id: string; model_id: string; paper: ModelPaper }[];
  tasks: ModelTask[];
  methods: { id: string; name: string; slug: string; category: string }[];
  datasets: { id: string; name: string; slug: string }[];
  benchmarks: unknown[];
  relatedModels: { id: string; name: string; slug: string; paperCount: number }[];
}

export interface ModelItem extends BaseModel {
  latestPaperDate: string | null;
  latestPaperTitle: string | null;
  latestPaperSlug: string | null;
  tasks: ModelTask[];
}

export interface ModelDetail extends BaseModel {
  papers: ModelPaper[];
  tasks: ModelTask[];
}

export interface FacetItem {
  name: string;
  count: number;
}

export interface ModelFacets {
  totalModels: number;
  vendors: FacetItem[];
  modalities: FacetItem[];
  accessTypes: FacetItem[];
  opennessTypes: FacetItem[];
  modelFamilies: FacetItem[];
  capabilities: FacetItem[];
  researchAreas: FacetItem[];
}

interface GetModelsResponse {
  status: string;
  count: number;
  data: BackendModelItem[];
}

interface GetModelBySlugResponse {
  status: string;
  data: BackendModelDetail;
}

interface GetFacetsResponse {
  status: string;
  data: ModelFacets;
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const modelsCache = new Map<string, CacheEntry<unknown>>();

function mapModelItem(m: BackendModelItem): ModelItem {
  return {
    id: m.id,
    name: m.name,
    slug: m.slug,
    vendor: m.vendor,
    vendorLogoUrl: m.vendorLogoUrl || (m as unknown as { vendor_logo_url?: string }).vendor_logo_url,
    releaseDate: m.releaseDate,
    parameterCount: m.parameterCount,
    modality: m.modality,
    accessType: m.accessType,
    opennessType: m.opennessType,
    description: m.description,
    benchmarkScore: m.benchmarkScore,
    modelFamily: m.modelFamily,
    category: m.category,
    capabilities: m.capabilities,
    researchAreas: m.researchAreas,
    architecture: m.architecture,
    contextWindow: m.contextWindow,
    license: m.license,
    paperUrl: m.paperUrl,
    repositoryUrl: m.repositoryUrl,
    apiUrl: m.apiUrl,
    createdAt: m.createdAt,
    paperCount: m.paperCount,
    citationCount: m.citationCount,
    githubStars: m.githubStars,
    trendingScore: m.trendingScore,
    latestPaperDate: null,
    latestPaperTitle: null,
    latestPaperSlug: null,
    tasks: [],
  };
}

function getCached<T>(key: string): T | null {
  const now = Date.now();

  // 1. Check in-memory cache with TTL validation
  if (modelsCache.has(key)) {
    const entry = modelsCache.get(key) as CacheEntry<T>;
    if (now - entry.timestamp < CACHE_TTL_MS) {
      return entry.data;
    }
    modelsCache.delete(key);
  }

  // 2. Fall back to localStorage if in browser environment
  if (typeof window !== 'undefined') {
    try {
      const storageKey = `atlas_cache_${key}`;
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        const entry: CacheEntry<T> = JSON.parse(cached);
        if (now - entry.timestamp < CACHE_TTL_MS) {
          modelsCache.set(key, entry);
          return entry.data;
        }
        localStorage.removeItem(storageKey);
      }
    } catch {
      // In case of invalid JSON or restricted storage access
    }
  }
  return null;
}

function setCached<T>(key: string, data: T): void {
  const entry: CacheEntry<T> = { data, timestamp: Date.now() };
  modelsCache.set(key, entry as CacheEntry<unknown>);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`atlas_cache_${key}`, JSON.stringify(entry));
    } catch {
      // Handle potential quota errors gracefully
    }
  }
}

export function saveCachedModelDetail(slug: string, detail: ModelDetail): void {
  const cleanSlug = slug.toLowerCase().trim();
  setCached(`model_detail_${cleanSlug}`, detail);
}

export function getCachedModelBySlug(slug: string): ModelDetail | null {
  const cleanSlug = slug.toLowerCase().trim();

  // 1. Check direct detail cache
  const cachedDetail = getCached<ModelDetail>(`model_detail_${cleanSlug}`);
  if (cachedDetail) return cachedDetail;

  // 2. Check catalog list cache for instant preview
  const catalog = getCachedModels();
  if (catalog && Array.isArray(catalog)) {
    const item = catalog.find((m) => m.slug.toLowerCase() === cleanSlug || m.id === cleanSlug);
    if (item) {
      return {
        id: item.id,
        name: item.name,
        slug: item.slug,
        vendor: item.vendor,
        vendorLogoUrl: item.vendorLogoUrl,
        releaseDate: item.releaseDate,
        parameterCount: item.parameterCount,
        modality: item.modality,
        accessType: item.accessType,
        opennessType: item.opennessType,
        description: item.description,
        benchmarkScore: item.benchmarkScore,
        modelFamily: item.modelFamily,
        category: item.category,
        capabilities: item.capabilities,
        researchAreas: item.researchAreas,
        architecture: item.architecture,
        contextWindow: item.contextWindow,
        license: item.license,
        paperUrl: item.paperUrl,
        repositoryUrl: item.repositoryUrl,
        apiUrl: item.apiUrl,
        createdAt: item.createdAt,
        paperCount: item.paperCount,
        citationCount: item.citationCount,
        githubStars: item.githubStars,
        trendingScore: item.trendingScore,
        papers: [],
        tasks: item.tasks || [],
      };
    }
  }

  return null;
}

export async function getModels(params?: string | Record<string, unknown>): Promise<ModelItem[]> {
  let queryString = '?limit=200';
  if (typeof params === 'string') {
    queryString = params.startsWith('?') ? params : `?${params}`;
  } else if (params && typeof params === 'object') {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null) searchParams.set(k, String(v));
    });
    queryString = `?${searchParams.toString()}`;
  }

  const cacheKey = `models_${queryString}`;
  const cached = getCached<ModelItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const fetchPromise = fetchApi<GetModelsResponse>(`/api/v1/models${queryString}`);
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
    const response = await Promise.race([fetchPromise, timeoutPromise]);
    if (!response) {
      return cached || [];
    }

    const items = Array.isArray(response?.data) ? response.data : [];
    const result = items.map(mapModelItem);

    setCached(cacheKey, result);
    return result;
  } catch (err) {
    console.warn('Failed to fetch models from API:', err);
    return cached || [];
  }
}

export async function getTrendingModels(limit = 20): Promise<ModelItem[]> {
  return getModels(`sort=trending&limit=${limit}`);
}

export async function getModelFacets(): Promise<ModelFacets> {
  const cacheKey = 'models_facets';

  const cached = getCached<ModelFacets>(cacheKey);
  if (cached) return cached;

  const response = await fetchApi<GetFacetsResponse>('/api/v1/models/facets');
  setCached(cacheKey, response.data);
  return response.data;
}

export function getCachedModels(params?: string): ModelItem[] | null {
  const query = params ? `?${params}` : '?limit=200';
  return getCached<ModelItem[]>(`models_${query}`);
}

export function getCachedTrendingModels(limit = 20): ModelItem[] | null {
  return getCached<ModelItem[]>(`models_?sort=trending&limit=${limit}`);
}

export function getCachedModelFacets(): ModelFacets | null {
  return getCached<ModelFacets>('models_facets');
}

export async function getModelBySlug(slug: string): Promise<ModelDetail> {
  const cleanSlug = slug.toLowerCase().trim();
  const cached = getCachedModelBySlug(cleanSlug);

  try {
    const response = await fetchApi<GetModelBySlugResponse>(`/api/v1/models/${encodeURIComponent(cleanSlug)}`);
    const data = response.data;

    const detail: ModelDetail = {
      id: data.id,
      name: data.name,
      slug: data.slug,
      vendor: data.vendor,
      vendorLogoUrl: data.vendorLogoUrl,
      releaseDate: data.releaseDate,
      parameterCount: data.parameterCount,
      modality: data.modality,
      accessType: data.accessType,
      opennessType: data.opennessType,
      description: data.description,
      benchmarkScore: data.benchmarkScore,
      modelFamily: data.modelFamily,
      category: data.category,
      capabilities: data.capabilities,
      researchAreas: data.researchAreas,
      architecture: data.architecture,
      contextWindow: data.contextWindow,
      license: data.license,
      paperUrl: data.paperUrl,
      repositoryUrl: data.repositoryUrl,
      apiUrl: data.apiUrl,
      createdAt: data.createdAt,
      paperCount: data.paperCount,
      citationCount: data.citationCount,
      githubStars: data.githubStars,
      trendingScore: data.trendingScore,
      papers: (data.papers ?? [])
        .map((item) => item?.paper || item)
        .filter((paper): paper is ModelPaper => Boolean(paper && paper.id && paper.title)),
      tasks: data.tasks ?? [],
    };

    saveCachedModelDetail(cleanSlug, detail);
    return detail;
  } catch (err) {
    if (cached) return cached;
    throw err;
  }
}

export function prefetchModelBySlug(slug: string): void {
  if (typeof window === 'undefined' || !slug) return;

  const cleanSlug = slug.toLowerCase().trim();

  if (!modelsCache.has(`model_detail_${cleanSlug}`)) {
    getModelBySlug(cleanSlug).catch(() => { });
  }

  getPapers({
    page: 1,
    model: cleanSlug,
    sort: 'popular',
    period: 'all',
  }).catch(() => { });
}

export * from './modelsData';
import { FRONTIER_MODELS_DATA, type EnrichedModel } from './modelsData';

function isNoisyCheckpoint(name: string, slug: string): boolean {
  const trimmed = (name || "").trim();
  const combined = `${name} ${slug}`.toLowerCase();

  // 1. Filter out pure numbers and table cell artifacts (e.g. "14", "16", "14)", "14+)")
  if (/^[\d\s\+\)\(\.\-]+$/.test(trimmed) || trimmed.length <= 2) {
    return true;
  }

  // 2. Filter out training epochs, checkpoints, and run dumps
  if (
    /^\d+\s*epoch/i.test(trimmed) ||
    combined.includes("spkl") ||
    combined.includes("checkpoint") ||
    combined.includes("_sft") ||
    combined.includes("/sft") ||
    combined.includes("e0_") ||
    combined.includes("e1_") ||
    combined.includes("e2_") ||
    combined.includes("e3_") ||
    combined.includes("e4_") ||
    combined.includes("e5_") ||
    combined.includes(".pt") ||
    combined.includes(".ckpt") ||
    combined.includes(".safetensors") ||
    combined.includes("convrot") ||
    combined.includes("10eros") ||
    combined.includes("illegal2024") ||
    combined.includes("entropy") ||
    combined.includes("temp_") ||
    combined.includes("test_") ||
    combined.includes("eval_") ||
    /_[0-9a-f]{6,}/i.test(combined) // e.g. _898ae6c6
  ) {
    return true;
  }

  // 3. Filter out raw nested file paths
  if ((name.match(/\//g) || []).length >= 2) {
    return true;
  }

  return false;
}

function formatCleanModelName(rawName: string, rawVendor?: string): string {
  let name = (rawName || "").trim();

  // Strip leading emojis and construction icons like 🚧
  name = name.replace(/^[\p{Extended_Pictographic}\p{Emoji}\u2000-\u3300\s]+/u, "").trim();

  // Remove org prefix if present
  if (name.includes("/")) {
    name = name.split("/").pop() || name;
  }

  name = name.replace(/\.(bin|safetensors|pt|ckpt)$/i, "");

  // Format into clean title
  name = name
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b([a-z])/g, (_, char) => char.toUpperCase())
    .replace(/\bHf\b/i, "")
    .replace(/\bChat\b/i, "Chat")
    .replace(/\bIt\b/i, "Instruct")
    .replace(/\bV(\d+)/i, "v$1")
    .trim();

  return name || rawName;
}

export async function getEnrichedModelsList(): Promise<EnrichedModel[]> {
  // Always start with verified, curated frontier models at the top
  const list: EnrichedModel[] = [...FRONTIER_MODELS_DATA];
  const seenSlugs = new Set<string>(list.map((m) => m.slug.toLowerCase()));
  const seenNames = new Set<string>(list.map((m) => m.name.toLowerCase()));

  try {
    const rawModels = await getModels();
    if (rawModels && Array.isArray(rawModels) && rawModels.length > 0) {
      for (const rm of rawModels) {
        if (!rm.name || isNoisyCheckpoint(rm.name, rm.slug || "")) {
          continue; // Skip training checkpoints like llama-apt3-13B/spkl...
        }

        const cleanName = formatCleanModelName(rm.name, rm.vendor);
        const rmSlug = (rm.slug || rm.id || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-")).toLowerCase();

        // If it's a frontier model, update its live citation/paper stats
        const existing = list.find(
          (m) =>
            m.slug.toLowerCase() === rmSlug ||
            m.name.toLowerCase() === cleanName.toLowerCase()
        );

        if (existing) {
          existing.paperCount = Math.max(existing.paperCount, rm.paperCount || 0);
          existing.citationCount = Math.max(existing.citationCount, rm.citationCount || 0);
          continue;
        }

        if (seenSlugs.has(rmSlug) || seenNames.has(cleanName.toLowerCase())) {
          continue;
        }

        seenSlugs.add(rmSlug);
        seenNames.add(cleanName.toLowerCase());

        const isReasoning = Boolean(
          rm.capabilities?.some((c) => c.toLowerCase().includes("reason"))
        );
        const isTools = Boolean(
          rm.capabilities?.some((c) => c.toLowerCase().includes("tool") || c.toLowerCase().includes("agent"))
        );

        let contextNum = 128000;
        if (rm.contextWindow) {
          const match = rm.contextWindow.replace(/,/g, "").match(/\d+/);
          if (match) contextNum = parseInt(match[0], 10);
        }

        list.push({
          id: rm.id,
          name: cleanName,
          slug: rm.slug || rmSlug,
          vendor: rm.vendor || "AI Lab",
          description: rm.description || "Open foundation model indexed on FrontierAtlas.",
          providersCount: 1,
          contextWindow: contextNum,
          maxOutputTokens: 8192,
          modalities: rm.modality?.toLowerCase().includes("multimodal")
            ? ["text", "image"]
            : ["text"],
          supportsReasoning: isReasoning,
          supportsTools: isTools,
          supportsStructured: true,
          supportsTemperature: true,
          weights: rm.opennessType?.toLowerCase().includes("open") ? "Open" : "Closed",
          license: rm.license || "Commercial",
          inputPricePerM: null,
          outputPricePerM: null,
          releaseDate: rm.releaseDate ? rm.releaseDate.split("T")[0] : "2024-01-01",
          updatedDate: "2024-01-01",
          parameterCount: rm.parameterCount || undefined,
          architecture: rm.architecture || undefined,
          paperCount: rm.paperCount || 0,
          citationCount: rm.citationCount || 0,
          githubStars: rm.githubStars || 0,
          trendingScore: rm.trendingScore || 0,
        });
      }
    }
  } catch (err) {
    console.warn("Failed to fetch models from API, using curated frontier models catalog:", err);
  }

  return list;
}

if (typeof window !== 'undefined') {
  const prefetchModels = async (): Promise<void> => {
    try {
      await Promise.all([
        getModels(),
        getModelFacets(),
        getTrendingModels(15),
      ]);
    } catch (e) {
      console.warn('Pre-warming models cache failed:', e);
    }
  };

  const win = window as unknown as { requestIdleCallback?: (cb: () => void) => void };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(() => setTimeout(prefetchModels, 100));
  } else {
    setTimeout(prefetchModels, 500);
  }
}