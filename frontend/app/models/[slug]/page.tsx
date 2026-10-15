"use client";

import React, { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Github,
  Layers3,
  Sparkles,
  Terminal,
  Copy,
  Check,
  FileText,
  ShieldCheck,
  Cpu,
} from "lucide-react";
import {
  type ModelDetail,
  type ModelItem,
  getCachedModelBySlug,
  getModelBySlug,
} from "@/lib/models";
import { FRONTIER_MODELS_DATA, type EnrichedModel } from "@/lib/modelsData";
import { getPapers, type GetPapersResult } from "@/lib/paperApi";
import PaperList from "@/components/PaperFeed";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import TaskFilterBar from "@/components/domain/tasks/TaskFilterBar";
import PaperTabs from "@/components/PaperTabs";
import ModalityIcons from "@/components/models/ModalityIcons";
import LabLogo from "@/components/models/LabLogo";
import ModelProvidersTable from "@/components/models/ModelProvidersTable";

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string) {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is string => typeof item === "string" && item.trim().length > 0
    );
  }
  if (typeof value === "string" && value.trim().length > 0) {
    return [value];
  }
  return [];
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-1 text-[12px] font-medium text-[#555555]">
      {children}
    </span>
  );
}

function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value === null || value === undefined || value === "") return null;

  return (
    <div className="rounded-[8px] border border-[#E5E5E0] bg-[#FAFAF8] px-3 py-3">
      <div className="text-[11px] uppercase tracking-[0.08em] text-[#8B8B8B] font-mono">
        {label}
      </div>
      <div className="mt-1 text-[15px] font-semibold text-[#111111]">
        {value}
      </div>
    </div>
  );
}

function SidebarRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  if (!value) return null;

  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-[#F0F0EC] last:border-b-0">
      <dt className="text-[12px] text-[#8B8B8B]">{label}</dt>
      <dd className="text-[12px] font-medium text-[#222222] text-right">{value}</dd>
    </div>
  );
}

export default function ModelDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = use(params);
  const rawSlug = resolvedParams?.slug ? resolvedParams.slug.toLowerCase().trim() : "";

  // Check enriched static models database first for high-fidelity specs
  const enrichedStatic = useMemo(() => {
    return FRONTIER_MODELS_DATA.find(
      (m) =>
        m.slug.toLowerCase() === rawSlug ||
        m.id.toLowerCase() === rawSlug ||
        m.slug.toLowerCase().endsWith(rawSlug)
    );
  }, [rawSlug]);

  const [model, setModel] = useState<ModelItem | ModelDetail | null>(() => {
    if (enrichedStatic) {
      return {
        id: enrichedStatic.id,
        name: enrichedStatic.name,
        slug: enrichedStatic.slug,
        vendor: enrichedStatic.vendor,
        vendorLogoUrl: enrichedStatic.vendorLogoUrl,
        releaseDate: enrichedStatic.releaseDate,
        parameterCount: enrichedStatic.parameterCount || null,
        modality: enrichedStatic.modalities.join(", "),
        accessType: enrichedStatic.weights === "Open" ? "Open Weights" : "Closed API",
        opennessType: enrichedStatic.weights,
        description: enrichedStatic.description,
        benchmarkScore: enrichedStatic.benchmarkScore || null,
        modelFamily: enrichedStatic.vendor,
        category: "Large Language Model",
        capabilities: [
          ...(enrichedStatic.supportsReasoning ? ["Reasoning"] : []),
          ...(enrichedStatic.supportsTools ? ["Tool Calling"] : []),
          ...(enrichedStatic.supportsStructured ? ["Structured Outputs"] : []),
        ],
        researchAreas: ["Natural Language Processing", "Artificial Intelligence"],
        architecture: enrichedStatic.architecture || null,
        contextWindow: enrichedStatic.contextWindow.toLocaleString(),
        license: enrichedStatic.license,
        paperUrl: enrichedStatic.paper?.arxivUrl || null,
        repositoryUrl: enrichedStatic.githubUrl || null,
        apiUrl: enrichedStatic.apiUrl || null,
        createdAt: enrichedStatic.releaseDate,
        paperCount: enrichedStatic.paperCount,
        citationCount: enrichedStatic.citationCount,
        githubStars: enrichedStatic.githubStars,
        trendingScore: enrichedStatic.trendingScore,
        latestPaperDate: null,
        latestPaperTitle: enrichedStatic.paper?.title || null,
        latestPaperSlug: enrichedStatic.paper?.slug || null,
        tasks: [],
      };
    }
    return rawSlug ? getCachedModelBySlug(rawSlug) : null;
  });

  const [initialPapers, setInitialPapers] = useState<GetPapersResult | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !model && !enrichedStatic);
  const [paperSort, setPaperSort] = useState<"popular" | "latest" | "citations">("popular");
  const [period, setPeriod] = useState<string>("All time");
  const [activeMainTab, setActiveMainTab] = useState<"papers" | "providers" | "benchmarks">("papers");
  const [codeTab, setCodeTab] = useState<"openai" | "litellm" | "curl">("openai");
  const [copiedCode, setCopiedCode] = useState(false);

  const mappedPeriod = {
    Today: "today",
    "This Week": "week",
    "This Month": "month",
    "All time": "all",
  }[period] || "all";

  useEffect(() => {
    window.scrollTo(0, 0);
    setInitialPapers(null);

    if (!rawSlug) return;

    Promise.allSettled([
      getModelBySlug(rawSlug),
      getPapers({
        page: 1,
        model: rawSlug,
        sort: "popular",
        period: "all",
      }),
    ]).then(([modelResult, papersResult]) => {
      if (modelResult.status === "fulfilled" && modelResult.value) {
        setModel(modelResult.value);
      }
      if (papersResult.status === "fulfilled") {
        setInitialPapers(papersResult.value);
      }
      setLoading(false);
    });
  }, [rawSlug]);

  const benchmarkArray = useMemo(() => {
    const scores = enrichedStatic?.benchmarkScore || model?.benchmarkScore;
    if (!scores) return [];
    return Object.entries(scores)
      .map(([name, value]) => ({
        name,
        score: typeof value === "number" ? value.toFixed(1) : String(value),
      }))
      .filter((b) => Number(b.score) > 0 || isNaN(Number(b.score)));
  }, [model, enrichedStatic]);

  const metaTags = useMemo(() => {
    if (!model) return [];
    return Array.from(
      new Set(
        [
          model.accessType,
          model.opennessType,
          ...toStringArray(model.capabilities),
          ...toStringArray(model.researchAreas),
        ].filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      )
    );
  }, [model]);

  const overviewRows = useMemo(() => {
    if (!model) return [];
    return [
      { label: "Lab / Vendor", value: model.vendor },
      { label: "Model Family", value: model.modelFamily },
      { label: "Modality", value: model.modality },
      { label: "Architecture", value: model.architecture },
      { label: "Parameters", value: model.parameterCount },
      { label: "Context Window", value: model.contextWindow },
      {
        label: "Max Output",
        value: enrichedStatic?.maxOutputTokens ? enrichedStatic.maxOutputTokens.toLocaleString() : undefined,
      },
      {
        label: "Input / Output Price",
        value: enrichedStatic?.inputPricePerM !== null && enrichedStatic?.outputPricePerM !== null
          ? `$${enrichedStatic?.inputPricePerM} / $${enrichedStatic?.outputPricePerM} per 1M`
          : undefined,
      },
      { label: "License", value: model.license },
    ].filter((row) => row.value);
  }, [model, enrichedStatic]);

  const codeSnippets = useMemo(() => {
    const slug = model?.slug || rawSlug;
    return {
      openai: `from openai import OpenAI

client = OpenAI(
    api_key="YOUR_API_KEY",
)

response = client.chat.completions.create(
    model="${slug}",
    messages=[{"role": "user", "content": "Explain this research paper."}],
)
print(response.choices[0].message.content)`,
      litellm: `import litellm

response = litellm.completion(
    model="${slug}",
    messages=[{"role": "user", "content": "Summarize model capabilities."}]
)
print(response.choices[0].message.content)`,
      curl: `curl https://api.openai.com/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"model": "${slug}", "messages": [{"role": "user", "content": "Hello"}]}'`,
    };
  }, [model, rawSlug]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(codeSnippets[codeTab]);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (loading && !model && !enrichedStatic) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] pb-24">
        <Navbar />
        <div className="w-full max-w-[1370px] mx-auto px-6 pt-16 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#EA580C] mb-3" />
          <p className="text-[14px] text-[#666666]">Loading model details...</p>
        </div>
      </div>
    );
  }

  if (!model && !enrichedStatic) {
    return (
      <div className="min-h-screen bg-[#F8F7F2] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5E5E0] rounded-[12px] p-10 max-w-md w-full text-center shadow-sm">
          <div className="w-16 h-16 bg-[#FFF6F3] text-[#EA580C] rounded-full flex items-center justify-center mx-auto mb-5 border border-[#FFEDD5]">
            <Sparkles size={32} />
          </div>
          <h1 className="text-2xl font-extrabold text-[#111111] mb-3 tracking-tight">
            Model Profile Not Found
          </h1>
          <p className="text-base text-[#555555] mb-8 leading-relaxed font-medium">
            We couldn&apos;t find an indexed model matching <code className="text-[#EA580C] font-mono">{rawSlug}</code>.
          </p>
          <Link
            href="/models"
            className="flex items-center justify-center gap-2 w-full p-3.5 bg-[#111111] hover:bg-[#222222] text-white rounded-[8px] transition-colors font-bold text-sm no-underline shadow-sm"
          >
            <ArrowLeft size={16} />
            <span>Return to Models Catalog</span>
          </Link>
        </div>
      </div>
    );
  }

  const activeModel = model!;
  const fallbackTitle = ('latestPaperTitle' in activeModel && activeModel.latestPaperTitle)
    ? activeModel.latestPaperTitle
    : `${activeModel.name} Research Paper`;
  const foundationalPaper = enrichedStatic?.paper || (activeModel.paperUrl ? {
    title: fallbackTitle,
    arxivId: activeModel.paperUrl.includes("arxiv.org") ? activeModel.paperUrl.split("/").pop()?.replace(".pdf", "") : undefined,
    arxivUrl: activeModel.paperUrl,
    pdfUrl: activeModel.paperUrl.endsWith(".pdf") ? activeModel.paperUrl : `${activeModel.paperUrl}.pdf`,
    citations: activeModel.citationCount || 0,
    authors: [activeModel.vendor],
    abstract: activeModel.description || "",
  } : null);

  return (
    <div className="min-h-screen bg-[#F8F7F2] pb-24 text-[#111111]">
      <Navbar />

      <div className="w-full max-w-[1370px] mx-auto px-4 sm:px-6 md:px-10 lg:px-16 pt-4 sm:pt-6 pb-12">
        {/* Breadcrumb */}
        <nav className="flex flex-wrap items-center gap-2 text-[12px] sm:text-[13px] text-[#8B8B8B] mb-5 sm:mb-6 font-mono">
          <Link href="/" className="hover:text-[#EA580C] transition-colors no-underline">
            Home
          </Link>
          <span>/</span>
          <Link href="/models" className="hover:text-[#EA580C] transition-colors no-underline">
            Models
          </Link>
          <span>/</span>
          <span className="text-[#333333] font-medium break-all">{activeModel.name}</span>
        </nav>

        <div className="space-y-8">
          {/* Header Card */}
          <section className="rounded-xl border border-[#E5E5E0] bg-white p-4 sm:p-6 md:p-8 shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8 items-start">
              <div className="min-w-0">
                <div className="flex items-start gap-3 sm:gap-4 mb-4">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 rounded-xl border border-[#E5E5E0] bg-[#FAF9F5] flex items-center justify-center p-2 sm:p-2.5 shadow-xs">
                    <LabLogo vendor={activeModel.vendor || "AI"} size={30} />
                  </div>

                  <div className="min-w-0">
                    <h1 className="text-[24px] sm:text-[30px] md:text-[36px] leading-tight font-extrabold tracking-tight text-[#111111] break-words">
                      {activeModel.name}
                    </h1>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[12px] sm:text-[13px] font-mono text-[#666666]">
                      <span className="font-semibold text-[#333333]">{activeModel.vendor}</span>
                      <span>·</span>
                      <span className="text-[#888888] break-all">{activeModel.slug}</span>
                    </div>
                  </div>
                </div>

                {activeModel.description && (
                  <p className="max-w-3xl text-[15px] leading-relaxed text-[#4B5563] mb-5">
                    {activeModel.description}
                  </p>
                )}

                {metaTags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-6">
                    {metaTags.map((tag, index) => (
                      <Tag key={`${tag}-${index}`}>{tag}</Tag>
                    ))}
                  </div>
                )}

                {/* KPI Metric Stats */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <Stat label="Context" value={activeModel.contextWindow || "128K"} />
                  <Stat
                    label="Output Limit"
                    value={
                      enrichedStatic?.maxOutputTokens
                        ? enrichedStatic.maxOutputTokens.toLocaleString()
                        : "8,192"
                    }
                  />
                  <Stat
                    label="Linked Papers"
                    value={formatNumber(activeModel.paperCount) ?? "1"}
                  />
                  <Stat
                    label="Citations"
                    value={formatNumber(activeModel.citationCount) ?? "0"}
                  />
                  <Stat label="Release Date" value={formatDate(activeModel.releaseDate)} />
                </div>
              </div>

              {/* Sidebar Overview */}
              <div className="min-w-0">
                <div className="rounded-xl border border-[#E5E5E0] bg-[#FAF9F5] p-5 shadow-xs">
                  <h2 className="text-[13px] font-mono uppercase tracking-wider text-[#777777] mb-3">
                    Model Specifications
                  </h2>
                  <dl>
                    {overviewRows.map((row) => (
                      <SidebarRow key={row.label} label={row.label} value={row.value} />
                    ))}
                  </dl>
                </div>
              </div>
            </div>
          </section>

          {/* Main Navigation Tabs (Papers vs Providers vs API) */}
          <div className="flex items-center gap-4 sm:gap-6 border-b border-[#E5E5E0] pt-2 overflow-x-auto scrollbar-none whitespace-nowrap -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setActiveMainTab("papers")}
              className={`pb-3.5 text-[14px] font-semibold border-b-2 transition-all cursor-pointer inline-flex items-center gap-2 shrink-0 ${
                activeMainTab === "papers"
                  ? "border-[#EA580C] text-[#EA580C]"
                  : "border-transparent text-[#666666] hover:text-[#111111]"
              }`}
            >
              <BookOpen size={16} />
              <span>Research & Papers</span>
              <span className={`px-2 py-0.5 text-[11px] font-mono rounded-full border ${
                activeMainTab === "papers"
                  ? "bg-[#FFF6F3] border-[#FFEDD5] text-[#EA580C] font-bold"
                  : "bg-[#FAF9F5] border-[#E5E5E0] text-[#777777]"
              }`}>
                {formatNumber(activeModel.paperCount) || "1"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab("providers")}
              className={`pb-3.5 text-[14px] font-semibold border-b-2 transition-all cursor-pointer inline-flex items-center gap-2 shrink-0 ${
                activeMainTab === "providers"
                  ? "border-[#EA580C] text-[#EA580C]"
                  : "border-transparent text-[#666666] hover:text-[#111111]"
              }`}
            >
              <Cpu size={16} />
              <span>Providers & Pricing</span>
              <span className={`px-2 py-0.5 text-[11px] font-mono rounded-full border ${
                activeMainTab === "providers"
                  ? "bg-[#FFF6F3] border-[#FFEDD5] text-[#EA580C] font-bold"
                  : "bg-[#FAF9F5] border-[#E5E5E0] text-[#777777]"
              }`}>
                {enrichedStatic?.providersCount || (enrichedStatic?.providers?.length || 5)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveMainTab("benchmarks")}
              className={`pb-3.5 text-[14px] font-semibold border-b-2 transition-all cursor-pointer inline-flex items-center gap-2 shrink-0 ${
                activeMainTab === "benchmarks"
                  ? "border-[#EA580C] text-[#EA580C]"
                  : "border-transparent text-[#666666] hover:text-[#111111]"
              }`}
            >
              <Terminal size={16} />
              <span>API & Benchmarks</span>
              {benchmarkArray.length > 0 && (
                <span className={`px-2 py-0.5 text-[11px] font-mono rounded-full border ${
                  activeMainTab === "benchmarks"
                    ? "bg-[#FFF6F3] border-[#FFEDD5] text-[#EA580C] font-bold"
                    : "bg-[#FAF9F5] border-[#E5E5E0] text-[#777777]"
                }`}>
                  {benchmarkArray.length}
                </span>
              )}
            </button>
          </div>

          {/* TAB 1: RESEARCH & PAPERS */}
          {activeMainTab === "papers" && (
            <div className="space-y-8">
              {/* Foundational Research Paper Card (FrontierAtlas Special) */}
              {foundationalPaper ? (
                <section className="rounded-xl border-2 border-[#FED7AA] bg-[#FFFBF7] p-6 md:p-8 shadow-xs">
                  <div className="flex flex-col md:flex-row items-start justify-between gap-4 mb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2 rounded-lg bg-[#EA580C] text-white">
                        <BookOpen size={18} />
                      </span>
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#EA580C] font-bold">
                          Foundational Research Paper
                        </span>
                        <h2 className="text-[20px] font-bold text-[#111111] leading-snug">
                          {foundationalPaper.title}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {foundationalPaper.arxivUrl && (
                        <a
                          href={foundationalPaper.arxivUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#E5E5E0] bg-white text-[12.5px] font-mono text-[#444444] hover:text-[#EA580C] hover:border-[#EA580C] transition-colors no-underline shadow-xs"
                        >
                          <span>arXiv:{foundationalPaper.arxivId}</span>
                          <ExternalLink size={12} />
                        </a>
                      )}

                      <Link
                        href={`/papers?search=${encodeURIComponent(foundationalPaper.title)}`}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#EA580C] text-white text-[12.5px] font-semibold hover:bg-[#C2410C] transition-colors no-underline shadow-xs"
                      >
                        <span>Read on FrontierAtlas</span>
                        <Sparkles size={12} />
                      </Link>
                    </div>
                  </div>

                  {foundationalPaper.authors && (
                    <p className="text-[13px] text-[#666666] mb-3">
                      <strong>Authors:</strong> {foundationalPaper.authors.join(", ")}
                    </p>
                  )}

                  {foundationalPaper.abstract && (
                    <div className="p-4 rounded-lg bg-white border border-[#F3E8E2] text-[13px] leading-relaxed text-[#555555]">
                      <strong className="block text-[11px] uppercase tracking-wider text-[#888888] font-mono mb-1">
                        Abstract
                      </strong>
                      {foundationalPaper.abstract}
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-xl border border-[#FED7AA] bg-[#FFFBF7] p-5 shadow-xs">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="p-2 rounded-lg bg-[#EA580C] text-white">
                        <BookOpen size={18} />
                      </span>
                      <div>
                        <h3 className="text-[16px] font-bold text-[#111111]">
                          Research Papers for {activeModel.name}
                        </h3>
                        <p className="text-[13px] text-[#666666]">
                          Search academic evaluations, empirical benchmarks, and publications citing {activeModel.name}.
                        </p>
                      </div>
                    </div>
                    <Link
                      href={`/papers?search=${encodeURIComponent(activeModel.name)}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#EA580C] text-white text-[12.5px] font-semibold hover:bg-[#C2410C] transition-colors no-underline shadow-xs shrink-0"
                    >
                      <Sparkles size={12} />
                      <span>Search All {activeModel.name} Papers</span>
                    </Link>
                  </div>
                </section>
              )}

              {/* Papers Feed Section */}
              <section className="rounded-xl border border-[#E5E5E0] bg-white p-6 md:p-8 shadow-xs">
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-1">
                    <BookOpen size={18} className="text-[#EA580C]" />
                    <h2 className="text-[18px] font-bold text-[#111111]">
                      Citing & Evaluation Papers
                    </h2>
                  </div>
                  <p className="text-[13px] text-[#666666] ml-6.5">
                    Scientific research papers evaluating, fine-tuning, or comparing {activeModel.name}.
                  </p>
                </div>

                <TaskFilterBar
                  selectedSort={paperSort}
                  onSortChange={setPaperSort}
                />

                <PaperTabs
                  selectedPeriod={period}
                  onPeriodSelect={setPeriod}
                />

                <PaperList
                  filterParams={{
                    model: rawSlug,
                    sort: paperSort,
                  }}
                  period={mappedPeriod}
                  initialPapers={initialPapers}
                />
              </section>
            </div>
          )}

          {/* TAB 2: PROVIDERS & PRICING (models.dev style) */}
          {activeMainTab === "providers" && (
            <div className="space-y-8">
              <ModelProvidersTable
                model={activeModel}
                onSelectProviderSnippet={() => setActiveMainTab("benchmarks")}
              />
            </div>
          )}

          {/* TAB 3: API & BENCHMARKS */}
          {activeMainTab === "benchmarks" && (
            <div className="space-y-8">
              {/* Developer API Code Snippets */}
              <section className="rounded-xl border border-[#E5E5E0] bg-white p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Terminal size={18} className="text-[#EA580C]" />
                    <h2 className="text-[17px] font-bold text-[#111111]">
                      API Integration Code
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {(["openai", "litellm", "curl"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setCodeTab(t)}
                        className={`px-3 py-1 rounded text-[12px] font-medium font-mono transition-colors cursor-pointer ${
                          codeTab === t
                            ? "bg-[#EA580C] text-white"
                            : "bg-[#F4F4F0] text-[#666666] hover:text-[#111111]"
                        }`}
                      >
                        {t.toUpperCase()}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 text-[11.5px] font-mono px-2.5 py-1 rounded bg-[#F4F4F0] hover:bg-[#EAE9E4] text-[#444444] border border-[#DDDCD5] cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check size={12} className="text-emerald-600" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-[#18181B] rounded-lg text-[#E4E4E7] font-mono text-[12.5px] leading-relaxed overflow-x-auto">
                  <pre>{codeSnippets[codeTab]}</pre>
                </div>
              </section>

              {/* Benchmarks Section */}
              {benchmarkArray.length > 0 && (
                <section className="rounded-xl border border-[#E5E5E0] bg-white p-6 shadow-xs">
                  <div className="flex items-center gap-2 mb-4">
                    <Layers3 size={18} className="text-[#EA580C]" />
                    <h2 className="text-[18px] font-bold text-[#111111]">
                      Benchmark Evaluations
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {benchmarkArray.map((b) => (
                      <div
                        key={b.name}
                        className="p-3.5 rounded-lg border border-[#E5E5E0] bg-[#FAF9F5]"
                      >
                        <div className="text-[11px] font-mono uppercase text-[#888888] truncate">
                          {b.name}
                        </div>
                        <div className="text-[18px] font-extrabold text-[#111111] mt-0.5">
                          {b.score}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
}
