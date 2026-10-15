"use client";

import React from "react";
import {
  Search,
  LayoutGrid,
  Table as TableIcon,
  X,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Eye,
} from "lucide-react";

export interface SimpleFilterState {
  search: string;
  category: "all" | "reasoning" | "open" | "multimodal" | "paper";
  lab: string;
}

interface ModelsFilterHeaderProps {
  filters: SimpleFilterState;
  setFilters: React.Dispatch<React.SetStateAction<SimpleFilterState>>;
  viewMode: "table" | "grid";
  setViewMode: (mode: "table" | "grid") => void;
  vendors: string[];
  totalCount: number;
  filteredCount: number;
}

export default function ModelsFilterHeader({
  filters,
  setFilters,
  viewMode,
  setViewMode,
  vendors,
  totalCount,
  filteredCount,
}: ModelsFilterHeaderProps) {
  const isFiltered = filters.search || filters.category !== "all" || filters.lab !== "all";

  return (
    <div className="bg-white border border-[#E5E5E0] rounded-xl p-3 sm:p-4 shadow-xs mb-5 space-y-3">
      {/* Main Single Row: Search + Counter + View Switcher */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B8B8B]"
          />
          <input
            type="text"
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            placeholder="Search models, labs, or arXiv papers..."
            className="w-full pl-9 pr-14 py-2 bg-[#FAF9F5] border border-[#E0DED7] rounded-lg text-[13px] text-[#111111] placeholder-[#888888] focus:outline-hidden focus:border-[#EA580C] focus:bg-white transition-all font-sans"
          />
          {filters.search ? (
            <button
              onClick={() => setFilters((prev) => ({ ...prev, search: "" }))}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#888888] hover:text-[#111111] p-0.5 cursor-pointer"
            >
              <X size={14} />
            </button>
          ) : (
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium text-[#999999] bg-white border border-[#E5E5E0] rounded shadow-2xs select-none">
              Ctrl K
            </kbd>
          )}
        </div>

        {/* View Switcher & Counter */}
        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
          <span className="text-[12px] font-mono text-[#666666]">
            <strong className="text-[#111111] font-semibold">{filteredCount}</strong> / {totalCount} models
          </span>

          <div className="flex items-center rounded-lg bg-[#FAF9F5] p-0.5 border border-[#E5E5E0]">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                viewMode === "table"
                  ? "bg-white text-[#EA580C] shadow-xs font-semibold"
                  : "text-[#666666] hover:text-[#111111]"
              }`}
            >
              <TableIcon size={13} />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white text-[#EA580C] shadow-xs font-semibold"
                  : "text-[#666666] hover:text-[#111111]"
              }`}
            >
              <LayoutGrid size={13} />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Streamlined Filter Pills (Simple like models.dev) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F5F5F0]">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "all", label: "All Models" },
            { key: "reasoning", label: "Reasoning", icon: Sparkles },
            { key: "open", label: "Open Weights", icon: ShieldCheck },
            { key: "paper", label: "Has Research Paper", icon: BookOpen },
            { key: "multimodal", label: "Multimodal", icon: Eye },
          ].map((pill) => {
            const isActive = filters.category === pill.key;
            const Icon = pill.icon;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    category: pill.key as any,
                  }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium transition-all cursor-pointer select-none ${
                  isActive
                    ? "bg-[#EA580C] text-white shadow-xs font-semibold"
                    : "bg-[#FAF9F5] text-[#555555] hover:bg-[#F0EFEA] hover:text-[#111111] border border-[#E5E5E0]"
                }`}
              >
                {Icon && <Icon size={12} />}
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Simple Lab Selector */}
        <div className="flex items-center gap-2">
          <select
            value={filters.lab}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, lab: e.target.value }))
            }
            className="px-2.5 py-1 bg-[#FAF9F5] border border-[#E0DED7] rounded-md text-[12px] font-mono text-[#333333] hover:bg-white transition-colors cursor-pointer focus:outline-hidden focus:border-[#EA580C]"
          >
            <option value="all">All AI Labs</option>
            {vendors.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {isFiltered && (
            <button
              onClick={() =>
                setFilters({ search: "", category: "all", lab: "all" })
              }
              className="text-[11.5px] text-[#EA580C] hover:underline font-medium px-1 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
