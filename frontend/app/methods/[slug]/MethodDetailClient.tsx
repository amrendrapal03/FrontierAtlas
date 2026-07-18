"use client";

import * as React from "react";
import { useState, useEffect } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { getMethodBySlug } from "@/lib/methods";
import type { MethodDetail } from "@/lib/methods";
import MethodFilteredPapers from "@/components/domain/methods/MethodFilteredPapers";

const ICON_MAP: Record<string, string> = {
  "General": "Settings",
  "Language": "MessageSquare",
  "Vision": "Eye",
  "Audio & Speech": "Mic",
  "Agents": "Bot",
  "Reasoning": "Brain",
  "Training": "Dumbbell",
  "Optimization": "LineChart",
  "Inference": "Zap",
  "Retrieval": "Search",
  "Reinforcement Learning": "Gamepad2",
  "Diffusion & Generation": "Wand2",
  "Multimodal": "Layers",
  "Architectures": "Cpu",
  "Evaluation": "CheckSquare",
  "Embeddings": "Binary"
};

function SkeletonFallback() {
  return (
    <div className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden hide-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <div className="flex flex-col items-start gap-4 p-6">
        <div className="h-4 w-48 bg-[#E4E0D8] rounded animate-pulse" />
        <div className="h-10 w-3/4 bg-[#E4E0D8] rounded animate-pulse" />
        <div className="space-y-2 w-full">
          <div className="h-4 w-full bg-[#E4E0D8] rounded animate-pulse" />
          <div className="h-4 w-5/6 bg-[#E4E0D8] rounded animate-pulse" />
        </div>
        <div className="h-16 w-64 bg-[#E4E0D8] rounded animate-pulse mt-4" />
        <div className="space-y-3 w-full mt-6">
          {[1,2,3,4].map(i => <div key={i} className="h-24 bg-[#E4E0D8] rounded-lg animate-pulse" />)}
        </div>
      </div>
    </div>
  );
}

export default function MethodDetailClient({ slug }: { slug: string }) {
  const [methodDetail, setMethodDetail] = useState<MethodDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getMethodBySlug(slug)
      .then((data) => {
        if (!cancelled) {
          setMethodDetail(data);
          setLoading(false);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          console.error("Error fetching method:", err);
          setError("Method not found. Please try another one.");
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [slug]);

  if (loading) return <SkeletonFallback />;

  if (error || !methodDetail) {
    return (
      <div className="flex-1 overflow-y-auto overflow-x-hidden hide-scroll">
        <div className="p-12 text-center text-slate-900 mt-20">
          {error || "Method not found. Please try another one."}
        </div>
      </div>
    );
  }

  const categoryName = methodDetail.category || methodDetail.categoryName || "Methods";
  const actualPaperCount = methodDetail.paperCount ?? methodDetail.papers?.length ?? 0;
  const iconName = ICON_MAP[categoryName] || "FileText";
  const DynamicIcon = LucideIcons[iconName as keyof typeof LucideIcons] as React.ElementType || FileText;

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden hide-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <main className="max-w-7xl mx-auto px-5 lg:px-6 py-5 lg:py-6 w-full">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs lg:text-sm text-gray-500 mb-4 lg:mb-6">
          <Link href="/" className="hover:text-gray-800">Home</Link>
          <span>›</span>
          <Link href="/methods" className="hover:text-gray-800">Methods</Link>
          <span>›</span>
          <span className="text-orange-600 font-medium">{methodDetail.name}</span>
        </nav>

        <section className="mb-8 lg:mb-10">
          <div className="w-full max-w-4xl">
            <h1 className="text-3xl lg:text-5xl font-bold mb-3 lg:mb-4 text-slate-800 leading-tight">
              {methodDetail.name}
            </h1>

            <p className="text-sm lg:text-lg text-gray-500 leading-relaxed mb-5 lg:mb-6">
              {methodDetail.description || `${methodDetail.name} is an advanced artificial intelligence system that learns to process human language by being trained on vast amounts of text data.`}
            </p>

            <div className="inline-flex items-center gap-4 bg-white border border-gray-100 rounded-none p-4 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
              <div className="bg-orange-50 p-3 rounded-none mr-2 lg:mr-0">
                <DynamicIcon className="w-6 h-6 lg:w-8 lg:h-8 text-orange-500" strokeWidth={1.5} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Papers Using</div>
                <div className="text-2xl lg:text-3xl font-bold text-orange-600">{actualPaperCount.toLocaleString()}</div>
              </div>
            </div>
          </div>
        </section>

        <MethodFilteredPapers
          papers={methodDetail.papers ?? []}
          methodName={methodDetail.name}
        />
      </main>
    </div>
  );
}