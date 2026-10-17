"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  Code2,
  ChevronRight,
  ShieldCheck,
  Lock,
} from "lucide-react";
import type { EnrichedModel } from "@/lib/modelsData";
import ModalityIcons from "./ModalityIcons";
import LabLogo from "./LabLogo";
import PaperBadge from "./PaperBadge";

interface ModelsTableProps {
  models: EnrichedModel[];
  onOpenCode: (model: EnrichedModel) => void;
  sortField: string;
  sortDirection: "asc" | "desc";
  onSort: (field: string) => void;
}

function formatTokens(val: number): string {
  if (!val) return "—";
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${Math.round(val / 1000)}k`;
  return val.toLocaleString();
}

function formatPrice(input: number | null, output: number | null): string {
  if (input === null || output === null) return "Open / Free";
  if (input === 0 && output === 0) return "Free";
  return `$${input.toFixed(2)} / $${output.toFixed(2)}`;
}

export default function ModelsTable({
  models,
  onOpenCode,
  sortField,
  sortDirection,
  onSort,
}: ModelsTableProps) {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const handleCopySlug = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(slug);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1800);
  };

  const renderSortIndicator = (field: string) => {
    if (sortField !== field) {
      return <ArrowUpDown size={11} className="opacity-30 text-[#8B8B8B]" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp size={11} className="text-[#EA580C]" />
    ) : (
      <ArrowDown size={11} className="text-[#EA580C]" />
    );
  };

  return (
    <div className="w-full overflow-hidden border border-[#E5E5E0] bg-white rounded-xl shadow-xs">
      {/* Table container: fits cleanly without forced horizontal scroll */}
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left border-collapse table-auto">
          <thead>
            <tr className="border-b border-[#EAE9E4] bg-[#FAF9F5] text-[11px] font-mono uppercase tracking-wider text-[#666666] select-none">
              {/* Model & Lab Column */}
              <th
                onClick={() => onSort("name")}
                className="py-3 px-3 sm:px-4 font-semibold hover:text-[#111111] cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span>Model & Lab</span>
                  {renderSortIndicator("name")}
                </div>
              </th>

              {/* Research Paper Column */}
              <th
                onClick={() => onSort("paper")}
                className="py-3 px-3 font-semibold hover:text-[#111111] cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[#EA580C]">
                  <span>Research Paper</span>
                  {renderSortIndicator("paper")}
                </div>
              </th>

              {/* Context / Output Column */}
              <th
                onClick={() => onSort("context")}
                className="py-3 px-3 font-semibold text-right hover:text-[#111111] cursor-pointer hidden sm:table-cell"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>Context / Max</span>
                  {renderSortIndicator("context")}
                </div>
              </th>

              {/* Price / 1M Column */}
              <th
                onClick={() => onSort("price")}
                className="py-3 px-3 font-semibold text-right hover:text-[#111111] cursor-pointer hidden md:table-cell"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>Price / 1M</span>
                  {renderSortIndicator("price")}
                </div>
              </th>

              {/* Modality / Capabilities Column */}
              <th className="py-3 px-3 font-semibold hidden lg:table-cell">
                <span>Modality & Reasoning</span>
              </th>

              {/* Weights Column */}
              <th
                onClick={() => onSort("weights")}
                className="py-3 px-3 font-semibold text-center hover:text-[#111111] cursor-pointer"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Weights</span>
                  {renderSortIndicator("weights")}
                </div>
              </th>

              {/* Action Column */}
              <th className="py-3 px-3 text-right font-semibold">
                <span>Actions</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0F0EB] text-[13px] text-[#222222]">
            {models.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-12 text-[#777777]">
                  No models match the selected filters.
                </td>
              </tr>
            ) : (
              models.map((model) => {
                const targetSlug = model.id || model.slug.split("/").pop() || model.slug;
                return (
                  <tr
                    key={model.id}
                    className="hover:bg-[#FFFBF9] transition-colors group"
                  >
                    {/* Model Name, Lab & Slug */}
                    <td className="py-3 px-3 sm:px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="shrink-0 p-1 rounded-md bg-[#FAF9F5] border border-[#EAE9E4]">
                          <LabLogo vendor={model.vendor} size={20} />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              href={`/models/${targetSlug}`}
                              className="font-semibold text-[#111111] group-hover:text-[#EA580C] transition-colors no-underline text-[13.5px] truncate"
                            >
                              {model.name}
                            </Link>

                            {model.parameterCount && (
                              <span className="text-[10px] font-mono text-[#777777] bg-[#F4F4F0] px-1.5 py-0.2 rounded shrink-0">
                                {model.parameterCount}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] font-semibold text-[#555555]">
                              {model.vendor}
                            </span>
                            <span className="text-[#CCCCCC]">·</span>
                            <span className="font-mono text-[10.5px] text-[#888888] truncate max-w-[150px] sm:max-w-[200px]">
                              {model.slug}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleCopySlug(model.slug, e)}
                              title="Copy model slug"
                              className="text-[#AAAAAA] hover:text-[#111111] p-0.5 rounded cursor-pointer transition-colors shrink-0"
                            >
                              {copiedSlug === model.slug ? (
                                <Check size={11} className="text-emerald-600" />
                              ) : (
                                <Copy size={11} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Research Paper Badge with arXiv ID + Preview */}
                    <td className="py-3 px-3">
                      <PaperBadge
                        paper={model.paper}
                        paperCount={model.paperCount}
                        modelName={model.name}
                      />
                    </td>

                    {/* Context / Max Output */}
                    <td className="py-3 px-3 text-right font-mono text-[12px] hidden sm:table-cell">
                      <div className="font-semibold text-[#111111]">
                        {formatTokens(model.contextWindow)}
                      </div>
                      <div className="text-[10.5px] text-[#888888]">
                        out: {formatTokens(model.maxOutputTokens)}
                      </div>
                    </td>

                    {/* Pricing */}
                    <td className="py-3 px-3 text-right font-mono text-[12px] hidden md:table-cell">
                      <div className="font-medium text-[#222222]">
                        {formatPrice(model.inputPricePerM, model.outputPricePerM)}
                      </div>
                      {model.providersCount > 1 && (
                        <div className="text-[10.5px] text-[#888888]">
                          {model.providersCount} providers
                        </div>
                      )}
                    </td>

                    {/* Modality & Capabilities */}
                    <td className="py-3 px-3 hidden lg:table-cell">
                      <div className="flex items-center gap-2">
                        <ModalityIcons modalities={model.modalities} size={13} />
                        {model.supportsReasoning && (
                          <span className="text-[10px] font-semibold bg-[#FAF5FF] text-[#7E22CE] px-1.5 py-0.5 rounded border border-[#F3E8FF]">
                            Reasoning
                          </span>
                        )}
                        {model.supportsTools && (
                          <span className="text-[10px] font-semibold bg-[#ECFDF5] text-[#047857] px-1.5 py-0.5 rounded border border-[#D1FAE5]">
                            Tools
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Weights Badge */}
                    <td className="py-3 px-3 text-center">
                      {model.weights === "Open" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                          <ShieldCheck size={11} />
                          <span>Open</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-medium bg-[#F4F4F5] text-[#71717A] border border-[#E4E4E7]">
                          <Lock size={10} />
                          <span>Closed</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenCode(model)}
                          title="Get API Code"
                          className="p-1.5 rounded-md hover:bg-[#F4F4F0] text-[#666666] hover:text-[#EA580C] transition-colors cursor-pointer"
                        >
                          <Code2 size={14} />
                        </button>

                        <Link
                          href={`/models/${targetSlug}`}
                          title="View Model & Papers"
                          className="p-1.5 rounded-md hover:bg-[#FFF7ED] text-[#888888] hover:text-[#EA580C] transition-colors inline-flex items-center"
                        >
                          <ChevronRight size={14} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
