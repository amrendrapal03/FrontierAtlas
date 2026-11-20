"use client";

import { useEffect } from "react";
import { AlertCircle, RotateCcw, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { atlasUiFont } from "@/lib/fonts";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error caught by error boundary:", error);
  }, [error]);

  return (
    <div className={`${atlasUiFont.className} min-h-screen bg-[#F8F7F2] flex flex-col text-slate-800`}>
      <Navbar />
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in duration-500">
        <div className="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <AlertCircle size={32} className="text-[#F55036]" />
        </div>

        <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tight mb-4">
          Something Went Wrong
        </h1>

        <p className="text-lg text-gray-600 mb-8 max-w-md mx-auto leading-relaxed">
          We encountered an issue loading this page. You can try refreshing the data or return to the home page.
        </p>

        <div className="flex items-center gap-3">
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gray-900 text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors shadow-sm cursor-pointer"
          >
            <RotateCcw size={16} /> Try Again
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-white text-gray-900 border border-gray-300 text-sm font-semibold rounded-full hover:bg-gray-50 transition-colors shadow-sm cursor-pointer"
          >
            Go to Home <ArrowRight size={16} />
          </a>
        </div>
      </main>
    </div>
  );
}
