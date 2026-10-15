"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Code2,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  Lock,
} from "lucide-react";
import type { EnrichedModel } from "@/lib/modelsData";
import ModalityIcons from "./ModalityIcons";
import LabLogo from "./LabLogo";
import PaperBadge from "./PaperBadge";

interface ModelsCardGridProps {
  models: EnrichedModel[];
  onOpenCode: (model: EnrichedModel) => void;
}

export default function ModelsCardGrid({ models, onOpenCode }: ModelsCardGridProps) {
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const handleCopySlug = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(slug);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1800);
  };

  if (models.length === 0) {
    return (
      <div className="text-center py-16 bg-white border border-[#E5E5E0] rounded-xl text-[#777777]">
        No models match the selected filters.
      </div>
    );
  }

  return (
    // Strictly 4 cards in 1 row on desktop/large screens (lg:grid-cols-4)
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {models.map((model) => {
        const targetSlug = model.id || model.slug.split("/").pop() || model.slug;
        return (
          <div
            key={model.id}
            className="bg-white border border-[#E5E5E0] hover:border-[#EA580C]/50 rounded-xl p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
          >
            <div>
              {/* Top row: Lab logo & Weights badge */}
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="p-0.5 rounded bg-[#FAF9F5] border border-[#EBEBE5] shrink-0">
                    <LabLogo vendor={model.vendor} size={16} />
                  </div>
                  <span className="text-[12px] font-semibold text-[#444444] truncate">
                    {model.vendor}
                  </span>
                </div>

                <div className="shrink-0">
                  {model.weights === "Open" ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]">
                      <ShieldCheck size={10} />
                      <span>Open</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#F4F4F5] text-[#71717A] border border-[#E4E4E7]">
                      <Lock size={9} />
                      <span>Closed</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Title & Slug */}
              <Link
                href={`/models/${targetSlug}`}
                className="block text-[15px] font-bold text-[#111111] group-hover:text-[#EA580C] transition-colors no-underline mb-0.5 truncate"
              >
                {model.name}
              </Link>

              <div className="flex items-center gap-1 mb-2.5">
                <span className="font-mono text-[10.5px] text-[#888888] truncate">
                  {model.slug}
                </span>
                <button
                  type="button"
                  onClick={(e) => handleCopySlug(model.slug, e)}
                  title="Copy slug"
                  className="text-[#AAAAAA] hover:text-[#111111] p-0.5 cursor-pointer shrink-0"
                >
                  {copiedSlug === model.slug ? (
                    <Check size={10} className="text-emerald-600" />
                  ) : (
                    <Copy size={10} />
                  )}
                </button>
              </div>

              {/* Research Paper Pill */}
              <div className="mb-3 pt-2 border-t border-[#F0F0EB] flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider font-mono text-[#888888]">
                  Paper:
                </span>
                <PaperBadge
                  paper={model.paper}
                  paperCount={model.paperCount}
                  modelName={model.name}
                />
              </div>

              {/* Specs Grid */}
              <div className="grid grid-cols-2 gap-1.5 bg-[#FAF9F5] p-2.5 rounded-lg border border-[#EBEBE5] text-[11px] font-mono mb-3">
                <div>
                  <span className="text-[#888888] block text-[9.5px] uppercase">Context</span>
                  <span className="font-medium text-[#222222]">
                    {model.contextWindow >= 1000000
                      ? `${(model.contextWindow / 1000000).toFixed(1)}M`
                      : `${Math.round(model.contextWindow / 1000)}k`}
                  </span>
                </div>
                <div>
                  <span className="text-[#888888] block text-[9.5px] uppercase">Output</span>
                  <span className="font-medium text-[#222222]">
                    {model.maxOutputTokens >= 1000
                      ? `${Math.round(model.maxOutputTokens / 1000)}k`
                      : model.maxOutputTokens}
                  </span>
                </div>
                <div>
                  <span className="text-[#888888] block text-[9.5px] uppercase">Price / 1M</span>
                  <span className="font-medium text-[#222222] truncate block">
                    {model.inputPricePerM !== null
                      ? `$${model.inputPricePerM} / $${model.outputPricePerM}`
                      : "Open / Free"}
                  </span>
                </div>
                <div>
                  <span className="text-[#888888] block text-[9.5px] uppercase">Providers</span>
                  <span className="font-medium text-[#222222]">
                    {model.providersCount || 1}
                  </span>
                </div>
              </div>

              {/* Modalities & Capabilities */}
              <div className="flex items-center justify-between gap-1 mb-3">
                <ModalityIcons modalities={model.modalities} size={12} />

                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {model.supportsReasoning && (
                    <span className="text-[9.5px] font-semibold bg-[#FAF5FF] text-[#7E22CE] px-1.5 py-0.5 rounded border border-[#F3E8FF]">
                      Reasoning
                    </span>
                  )}
                  {model.supportsTools && (
                    <span className="text-[9.5px] font-semibold bg-[#ECFDF5] text-[#047857] px-1.5 py-0.5 rounded border border-[#D1FAE5]">
                      Tools
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-2.5 border-t border-[#F0F0EB] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenCode(model)}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-[#666666] hover:text-[#EA580C] px-2 py-1 rounded bg-[#FAF9F5] hover:bg-[#FFF7ED] border border-[#E5E5E0] transition-colors cursor-pointer"
              >
                <Code2 size={12} />
                <span>API Code</span>
              </button>

              <Link
                href={`/models/${targetSlug}`}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#EA580C] hover:text-[#C2410C] no-underline group-hover:translate-x-0.5 transition-transform"
              >
                <span>Details</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
