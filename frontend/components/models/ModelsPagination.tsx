"use client";

import React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

interface ModelsPaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export default function ModelsPagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: ModelsPaginationProps) {
  const isAll = pageSize >= totalItems && totalItems > 0;
  const totalPages = isAll ? 1 : Math.max(1, Math.ceil(totalItems / pageSize));

  if (totalItems === 0) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }

      if (currentPage < totalPages - 2) pages.push("...");
      if (!pages.includes(totalPages)) pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-[#EAE9E4] text-[13px] text-[#555555]">
      {/* Range Display */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-[#666666]">
          Showing{" "}
          <strong className="text-[#111111] font-semibold">
            {startItem}–{endItem}
          </strong>{" "}
          of <strong className="text-[#111111] font-semibold">{totalItems}</strong> models
        </span>

        {/* Page Size Selector */}
        <div className="flex items-center gap-1.5 ml-3 pl-3 border-l border-[#E5E5E0]">
          <span className="text-[12px] text-[#888888]">Per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 bg-white border border-[#DDDCD5] rounded-md text-[12px] font-mono text-[#222222] focus:outline-hidden focus:border-[#EA580C] cursor-pointer"
          >
            <option value={16}>16</option>
            <option value={24}>24</option>
            <option value={32}>32</option>
            <option value={48}>48</option>
            <option value={1000}>All</option>
          </select>
        </div>
      </div>

      {/* Page Navigation */}
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          {/* First Page */}
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
            title="First Page"
            className="p-1.5 rounded-md border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsLeft size={14} />
          </button>

          {/* Previous Page */}
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            title="Previous Page"
            className="p-1.5 rounded-md border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={14} />
          </button>

          {/* Numeric Page Buttons */}
          <div className="flex items-center gap-1 mx-1">
            {getPageNumbers().map((p, idx) => {
              if (p === "...") {
                return (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-2 py-1 text-[#888888] font-mono select-none"
                  >
                    ...
                  </span>
                );
              }
              const pageNum = p as number;
              const isActive = pageNum === currentPage;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => onPageChange(pageNum)}
                  className={`min-w-[32px] h-[32px] px-2 rounded-md font-mono text-[12px] transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#EA580C] text-white font-bold shadow-xs border border-[#EA580C]"
                      : "bg-white border border-[#E5E5E0] text-[#444444] hover:bg-[#FAF9F5] hover:border-[#CCCCCC] hover:text-[#111111]"
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>

          {/* Next Page */}
          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            title="Next Page"
            className="p-1.5 rounded-md border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight size={14} />
          </button>

          {/* Last Page */}
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
            title="Last Page"
            className="p-1.5 rounded-md border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
