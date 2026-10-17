"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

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
    <div className="flex flex-col items-center justify-center gap-2.5 mt-8 pt-5 pb-2 border-t border-[#EAE9E4]">
      {/* Centered Pagination Controls (aiorbit.club style) */}
      <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-3">
        {/* Previous Page Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          title="Previous Page"
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
        >
          <ChevronLeft size={15} />
        </button>

        {/* Numeric Page Buttons */}
        <div className="flex items-center gap-1">
          {getPageNumbers().map((p, idx) => {
            if (p === "...") {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-8 h-8 flex items-center justify-center text-[#888888] font-mono select-none text-[12px]"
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
                className={`w-8 h-8 rounded-lg font-mono text-[12.5px] transition-all cursor-pointer flex items-center justify-center ${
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

        {/* Next Page Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          title="Next Page"
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#E5E5E0] bg-white text-[#555555] hover:text-[#111111] hover:border-[#CCCCCC] disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shadow-2xs"
        >
          <ChevronRight size={15} />
        </button>

        {/* Page Size Selector */}
        <div className="ml-1">
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 px-2.5 bg-white border border-[#DDDCD5] rounded-lg text-[12px] font-mono text-[#222222] focus:outline-hidden focus:border-[#EA580C] cursor-pointer shadow-2xs"
          >
            <option value={16}>16 / page</option>
            <option value={24}>24 / page</option>
            <option value={32}>32 / page</option>
            <option value={48}>48 / page</option>
            <option value={1000}>All / page</option>
          </select>
        </div>
      </div>

      {/* Showing Count */}
      <div className="text-[12px] font-mono text-[#777777] text-center">
        Showing <strong className="text-[#222222] font-semibold">{startItem}–{endItem}</strong> of <strong className="text-[#222222] font-semibold">{totalItems}</strong> models
      </div>
    </div>
  );
}
