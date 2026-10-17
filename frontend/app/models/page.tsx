"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ModelsFilterHeader, { type SimpleFilterState } from "@/components/models/ModelsFilterHeader";
import ModelsTable from "@/components/models/ModelsTable";
import ModelsCardGrid from "@/components/models/ModelsCardGrid";
import ModelsPagination from "@/components/models/ModelsPagination";
import ModelCodeModal from "@/components/models/ModelCodeModal";
import LabsView from "@/components/models/LabsView";
import {
  getEnrichedModelsList,
  type EnrichedModel,
} from "@/lib/models";
import { FRONTIER_MODELS_DATA } from "@/lib/modelsData";
import {
  Sparkles,
  Database,
  Building2,
  FileText,
  SlidersHorizontal,
} from "lucide-react";

export default function ModelsPage() {
  // Initialize with curated frontier models immediately for 0ms initial load
  const [allModels, setAllModels] = useState<EnrichedModel[]>(FRONTIER_MODELS_DATA);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"catalog" | "labs">("catalog");
  const [viewMode, setViewMode] = useState<"table" | "grid">("grid"); // Default to 4-card grid
  const [selectedModelForCode, setSelectedModelForCode] = useState<EnrichedModel | null>(null);

  // Pagination state (default to 24 so all 19 frontier models fit comfortably without leaving 3 cards on page 2)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(24);

  // Simplified filter state matching models.dev simplicity
  const [filters, setFilters] = useState<SimpleFilterState>({
    search: "",
    category: "all",
    lab: "all",
  });

  const [sortField, setSortField] = useState<string>("trending");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  // Background sync models from API without blocking UI
  useEffect(() => {
    let isMounted = true;
    getEnrichedModelsList().then((data) => {
      if (isMounted && data && data.length > 0) {
        setAllModels(data);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Keyboard shortcut Ctrl+K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[placeholder*="Search models"]'
        );
        searchInput?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Reset page to 1 whenever filters or sorting changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filters, sortField, sortDirection]);

  // Compute unique labs for dropdown
  const vendors = useMemo(() => {
    const set = new Set<string>();
    for (const m of allModels) {
      if (m.vendor) set.add(m.vendor);
    }
    return Array.from(set).sort();
  }, [allModels]);

  // Handle column header sorting
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  // Filtered and sorted models
  const processedModels = useMemo(() => {
    let result = [...allModels];

    // Text search
    if (filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.slug.toLowerCase().includes(q) ||
          m.vendor.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          m.paper?.title.toLowerCase().includes(q) ||
          m.paper?.arxivId?.toLowerCase().includes(q)
      );
    }

    // Category pills filter
    if (filters.category === "reasoning") {
      result = result.filter((m) => m.supportsReasoning);
    } else if (filters.category === "open") {
      result = result.filter((m) => m.weights === "Open");
    } else if (filters.category === "paper") {
      result = result.filter((m) => Boolean(m.paper || m.paperCount > 0));
    } else if (filters.category === "multimodal") {
      result = result.filter((m) => m.modalities.length > 1);
    }

    // Lab dropdown filter
    if (filters.lab !== "all") {
      result = result.filter(
        (m) => m.vendor.toLowerCase() === filters.lab.toLowerCase()
      );
    }

    // Sorting
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "vendor":
          comparison = a.vendor.localeCompare(b.vendor);
          break;
        case "paper":
          comparison = (b.paper?.citations || b.paperCount || 0) - (a.paper?.citations || a.paperCount || 0);
          break;
        case "providers":
          comparison = (a.providersCount || 0) - (b.providersCount || 0);
          break;
        case "context":
          comparison = (a.contextWindow || 0) - (b.contextWindow || 0);
          break;
        case "output":
          comparison = (a.maxOutputTokens || 0) - (b.maxOutputTokens || 0);
          break;
        case "price":
          comparison = (a.inputPricePerM || 0) - (b.inputPricePerM || 0);
          break;
        case "releaseDate":
          comparison = (a.releaseDate || "").localeCompare(b.releaseDate || "");
          break;
        case "reasoning":
          comparison = (a.supportsReasoning ? 1 : 0) - (b.supportsReasoning ? 1 : 0);
          break;
        case "tools":
          comparison = (a.supportsTools ? 1 : 0) - (b.supportsTools ? 1 : 0);
          break;
        case "weights":
          comparison = (a.weights || "").localeCompare(b.weights || "");
          break;
        case "trending":
        default:
          comparison = (b.trendingScore || 0) - (a.trendingScore || 0);
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  }, [allModels, filters, sortField, sortDirection]);

  // Paginated models for display
  const paginatedModels = useMemo(() => {
    if (pageSize >= processedModels.length) {
      return processedModels;
    }
    const start = (currentPage - 1) * pageSize;
    return processedModels.slice(start, start + pageSize);
  }, [processedModels, currentPage, pageSize]);

  // Handle page change with smooth scroll to top of catalog
  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    const element = document.getElementById("models-catalog-container");
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  // Aggregate statistics for the hero
  const stats = useMemo(() => {
    const total = allModels.length;
    const openCount = allModels.filter((m) => m.weights === "Open").length;
    const papersCount = allModels.filter((m) => Boolean(m.paper || m.paperCount > 0)).length;
    const openPct = total > 0 ? Math.round((openCount / total) * 100) : 0;
    const uniqueLabs = new Set(allModels.map((m) => m.vendor)).size;

    return {
      total,
      openCount,
      openPct,
      papersCount,
      uniqueLabs,
    };
  }, [allModels]);

  return (
    <div className="min-h-screen bg-[#F8F7F2] flex flex-col text-[#111111]">
      <Navbar />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Simple Header */}
        <div className="mb-6">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[#EAE9E4]">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase tracking-wider bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] mb-2">
                <Sparkles size={11} />
                <span>Frontier Models & Research Papers</span>
              </div>

              <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight text-[#111111] leading-tight">
                AI Models Database
              </h1>

              <p className="mt-1 text-[14px] text-[#666666] max-w-xl">
                Open specifications, pricing, token windows, and connected research papers for all leading frontier models.
              </p>
            </div>

            {/* Quick KPI stats */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap">
              <div className="bg-white border border-[#E5E5E0] px-3.5 py-2 rounded-lg shadow-xs">
                <div className="text-[10px] font-mono uppercase text-[#888888]">Indexed Models</div>
                <div className="text-[18px] font-bold text-[#111111]">{stats.total}</div>
              </div>

              <div className="bg-white border border-[#E5E5E0] px-3.5 py-2 rounded-lg shadow-xs">
                <div className="text-[10px] font-mono uppercase text-[#888888]">Research Labs</div>
                <div className="text-[18px] font-bold text-[#111111]">{stats.uniqueLabs}</div>
              </div>

              <div className="bg-white border border-[#E5E5E0] px-3.5 py-2 rounded-lg shadow-xs">
                <div className="text-[10px] font-mono uppercase text-[#888888]">Open Weights</div>
                <div className="text-[18px] font-bold text-[#047857]">{stats.openPct}%</div>
              </div>

              <div className="bg-white border border-[#E5E5E0] px-3.5 py-2 rounded-lg shadow-xs">
                <div className="text-[10px] font-mono uppercase text-[#888888]">Mapped Papers</div>
                <div className="text-[18px] font-bold text-[#EA580C]">{stats.papersCount}</div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs (Catalog vs Browse by Labs) */}
          <div className="flex items-center gap-4 mt-4">
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "catalog"
                  ? "border-[#EA580C] text-[#EA580C]"
                  : "border-transparent text-[#666666] hover:text-[#111111]"
              }`}
            >
              <Database size={15} />
              <span>Models Directory</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("labs")}
              className={`pb-2.5 text-[14px] font-semibold border-b-2 transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "labs"
                  ? "border-[#EA580C] text-[#EA580C]"
                  : "border-transparent text-[#666666] hover:text-[#111111]"
              }`}
            >
              <Building2 size={15} />
              <span>Browse by Labs</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Catalog */}
        {activeTab === "catalog" && (
          <div id="models-catalog-container" className="scroll-mt-6">
            {/* Simple Filter Header */}
            <ModelsFilterHeader
              filters={filters}
              setFilters={setFilters}
              viewMode={viewMode}
              setViewMode={setViewMode}
              vendors={vendors}
              totalCount={allModels.length}
              filteredCount={processedModels.length}
            />

            {/* Content: Table or 4-Card Grid */}
            {loading ? (
              <div className="py-20 text-center bg-white border border-[#E5E5E0] rounded-xl shadow-xs">
                <div className="inline-block animate-spin rounded-full h-7 w-7 border-b-2 border-[#EA580C] mb-2" />
                <p className="text-[13px] text-[#666666] font-mono">
                  Loading frontier models database...
                </p>
              </div>
            ) : viewMode === "table" ? (
              <>
                <ModelsTable
                  models={paginatedModels}
                  onOpenCode={(model) => setSelectedModelForCode(model)}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onSort={handleSort}
                />
                <ModelsPagination
                  currentPage={currentPage}
                  totalItems={processedModels.length}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              </>
            ) : (
              <>
                <ModelsCardGrid
                  models={paginatedModels}
                  onOpenCode={(model) => setSelectedModelForCode(model)}
                />
                <ModelsPagination
                  currentPage={currentPage}
                  totalItems={processedModels.length}
                  pageSize={pageSize}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                />
              </>
            )}
          </div>
        )}

        {/* Tab 2: Labs (Strictly 4 cards in a row) */}
        {activeTab === "labs" && (
          <LabsView
            models={allModels}
            onSelectLab={(lab) => {
              setFilters((prev) => ({ ...prev, lab }));
              setActiveTab("catalog");
            }}
          />
        )}
      </main>

      {/* Code Snippet Modal */}
      <ModelCodeModal
        model={selectedModelForCode}
        isOpen={Boolean(selectedModelForCode)}
        onClose={() => setSelectedModelForCode(null)}
      />

      <Footer />
    </div>
  );
}