"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { BookOpen, ExternalLink, FileText, Sparkles, X } from "lucide-react";
import type { ConnectedPaper } from "@/lib/modelsData";

interface PaperBadgeProps {
  paper?: ConnectedPaper;
  paperCount?: number;
  modelName: string;
}

export default function PaperBadge({ paper, paperCount = 0, modelName }: PaperBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  if (!paper && paperCount === 0) {
    return (
      <span className="text-[12px] text-[#A3A39F] font-mono select-none">
        —
      </span>
    );
  }

  return (
    <div className="relative inline-block" ref={popoverRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-medium font-mono transition-all border border-[#FED7AA] bg-[#FFF7ED] text-[#EA580C] hover:bg-[#FFEDD5] hover:border-[#FDBA74] shadow-xs cursor-pointer select-none"
        title="View linked research paper on FrontierAtlas"
      >
        <BookOpen size={12} className="text-[#EA580C] shrink-0" />
        <span className="truncate max-w-[110px]">
          {paper?.arxivId ? `arXiv:${paper.arxivId}` : `${paperCount} ${paperCount === 1 ? 'Paper' : 'Papers'}`}
        </span>
        {paper?.citations ? (
          <span className="text-[10px] text-[#C2410C] font-semibold bg-[#FFEDD5] px-1 py-0.2 rounded-xs">
            {paper.citations > 1000 ? `${(paper.citations / 1000).toFixed(1)}k` : paper.citations}
          </span>
        ) : null}
      </button>

      {/* Interactive Paper Preview Popover */}
      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute z-50 left-0 top-full mt-2 w-[340px] sm:w-[420px] bg-white rounded-lg shadow-xl border border-[#E5E5E0] p-4 text-left animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#F0F0EC] pb-2.5 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FFF7ED] text-[#EA580C]">
                <FileText size={13} />
              </span>
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#EA580C] font-semibold">
                Foundational Paper
              </span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-[#999999] hover:text-[#111111] p-1 rounded-sm hover:bg-[#F4F4F0] transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          {paper ? (
            <div>
              <h4 className="text-[14px] font-semibold text-[#111111] leading-snug line-clamp-2 mb-2">
                {paper.title}
              </h4>

              {paper.authors && paper.authors.length > 0 && (
                <p className="text-[12px] text-[#666666] mb-2 font-normal line-clamp-1">
                  By {paper.authors.slice(0, 3).join(", ")}
                  {paper.authors.length > 3 ? " et al." : ""}
                </p>
              )}

              {paper.abstract && (
                <p className="text-[12px] leading-relaxed text-[#555555] line-clamp-3 mb-3 bg-[#FAF9F5] p-2.5 rounded border border-[#EFEFEA]">
                  {paper.abstract}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#F0F0EC]">
                <div className="flex items-center gap-3 text-[11px] text-[#777777] font-mono">
                  {paper.citations ? (
                    <span>★ {paper.citations.toLocaleString()} citations</span>
                  ) : null}
                  {paper.year ? <span>{paper.year}</span> : null}
                </div>

                <div className="flex items-center gap-2">
                  {paper.arxivUrl && (
                    <a
                      href={paper.arxivUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#666666] hover:text-[#EA580C] px-2 py-1 rounded hover:bg-[#FFF7ED] transition-colors"
                    >
                      <span>arXiv</span>
                      <ExternalLink size={11} />
                    </a>
                  )}

                  <Link
                    href={`/papers?search=${encodeURIComponent(paper.title)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium bg-[#EA580C] text-white px-2.5 py-1 rounded-[4px] hover:bg-[#C2410C] transition-colors shadow-xs no-underline"
                  >
                    <span>Read on Atlas</span>
                    <Sparkles size={11} />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-[13px] text-[#555555] mb-3">
                {paperCount} research papers cite or benchmark <strong>{modelName}</strong>.
              </p>
              <Link
                href={`/models/${encodeURIComponent(modelName.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}#papers`}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#EA580C] hover:underline"
              >
                <span>View all research papers</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
