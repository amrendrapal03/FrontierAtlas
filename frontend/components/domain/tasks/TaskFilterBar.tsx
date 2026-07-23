"use client";

import { TrendingUp, Clock3, Star } from "lucide-react";
interface Props {
  selectedSort: "popular" | "latest" | "citations";

onSortChange: (
  sort: "popular" | "latest" | "citations"
) => void;
}

export default function TaskFilterBar({
  selectedSort,
  onSortChange,
}: Props) {
  return (
    <div className="w-full max-w-full overflow-x-auto flex flex-wrap items-center bg-white rounded-xl border border-gray-200 px-3 py-2 sm:px-5 sm:py-3 mb-5 gap-2">
      {/* SORT */}
      <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
        <span className="text-[10px] font-semibold tracking-widest text-gray-400 uppercase shrink-0">
          Sort
        </span>

        <div className="flex rounded-lg bg-gray-100 p-0.5">

          <button
            onClick={() => onSortChange("popular")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full

            ${
              selectedSort === "popular"
                ? "bg-white shadow"
                : ""
            }`}
          >
            <TrendingUp size={13} />
            Popular
          </button>

          <button
            onClick={() => onSortChange("latest")}
            className={`flex items-center gap-2 px-5 py-2 rounded-full

            ${
              selectedSort === "latest"
                ? "bg-white shadow"
                : ""
            }`}
          >
            <Clock3 size={15} />
            Recent
          </button>

          <button
            onClick={() => onSortChange("citations")}
            className={`flex items-center gap-2 px-5 py-2 rounded-full

            ${
              selectedSort === "citations"
                ? "bg-white shadow"
                : ""
            }`}
          >
            <Star size={15} />
            Citations
          </button>

        </div>
      </div>

    </div>
  );
}