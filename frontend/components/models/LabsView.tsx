"use client";

import React from "react";
import type { EnrichedModel } from "@/lib/modelsData";
import LabLogo from "./LabLogo";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface LabsViewProps {
  models: EnrichedModel[];
  onSelectLab: (lab: string) => void;
}

export default function LabsView({ models, onSelectLab }: LabsViewProps) {
  // Group models by lab
  const labsMap = new Map<string, EnrichedModel[]>();

  for (const m of models) {
    const list = labsMap.get(m.vendor) || [];
    list.push(m);
    labsMap.set(m.vendor, list);
  }

  const sortedLabs = Array.from(labsMap.entries()).sort(
    (a, b) => b[1].length - a[1].length
  );

  return (
    // Strictly 4 cards in a row on desktop as requested: "and browse by lab will also be having 4 cards in a row"
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {sortedLabs.map(([vendor, labModels]) => {
        const totalPapers = labModels.reduce((acc, m) => acc + (m.paperCount || 0), 0);
        return (
          <div
            key={vendor}
            className="bg-white border border-[#E5E5E0] hover:border-[#EA580C]/50 rounded-xl p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
          >
            <div>
              {/* Lab Header */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-1 rounded-lg bg-[#FAF9F5] border border-[#EAE9E4]">
                    <LabLogo vendor={vendor} size={24} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#111111] group-hover:text-[#EA580C] transition-colors leading-tight">
                      {vendor}
                    </h3>
                    <p className="text-[11px] font-mono text-[#777777]">
                      {labModels.length} {labModels.length === 1 ? "Model" : "Models"}
                    </p>
                  </div>
                </div>

                <span className="text-[10px] font-mono font-medium text-[#EA580C] bg-[#FFF7ED] border border-[#FED7AA] px-1.5 py-0.5 rounded">
                  {totalPapers} {totalPapers === 1 ? "Paper" : "Papers"}
                </span>
              </div>

              {/* Models List Preview */}
              <div className="space-y-1.5 mb-3.5 pt-2 border-t border-[#F0F0EB]">
                {labModels.slice(0, 3).map((m) => {
                  const targetSlug = m.id || m.slug.split("/").pop() || m.slug;
                  return (
                    <Link
                      key={m.id}
                      href={`/models/${targetSlug}`}
                      className="flex items-center justify-between p-1.5 rounded-md hover:bg-[#FAF9F5] transition-colors group/item no-underline"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="text-[12px] font-semibold text-[#222222] group-hover/item:text-[#EA580C] truncate">
                          {m.name}
                        </div>
                        <div className="text-[10px] font-mono text-[#888888] truncate">
                          {m.contextWindow >= 1000000
                            ? `${(m.contextWindow / 1000000).toFixed(1)}M`
                            : `${Math.round(m.contextWindow / 1000)}k`} ctx · {m.weights}
                        </div>
                      </div>
                      {m.paper?.arxivId && (
                        <span className="text-[9.5px] font-mono text-[#EA580C] bg-[#FFF7ED] px-1 py-0.2 rounded shrink-0 border border-[#FED7AA]">
                          arXiv
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Card Footer Button */}
            <div className="pt-2.5 border-t border-[#F0F0EB]">
              <button
                type="button"
                onClick={() => onSelectLab(vendor)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11.5px] font-semibold text-[#EA580C] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] transition-colors cursor-pointer"
              >
                <span>View All {vendor} Models</span>
                <ArrowRight size={11} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
