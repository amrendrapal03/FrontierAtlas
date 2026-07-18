"use client";

import { useState, useEffect } from "react";
import { getPapers } from "@/lib/paperApi";

export default function TaskPaperCount({ slug, displayName }: { slug: string; displayName: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPapers({ page: 1, task: slug }).then(r => {
      if (!cancelled) setCount(r.total);
    }).catch(() => {
      if (!cancelled) setCount(0);
    });
    return () => { cancelled = true; };
  }, [slug]);

  return (
    <div className="flex items-end gap-2">
      <span className="text-[13px] font-bold text-[#111] tabular-nums">
        {count ?? "—"}{" "}
        <span className="uppercase tracking-[0.18em] text-[#7B736A] ml-2">
          Papers
        </span>
      </span>
    </div>
  );
}