import { ArrowLeft, AlertCircle, BookOpen } from "lucide-react";
import Link from "next/link";
import { getPaperBySlug } from "@/lib/papers";
import PaperDetail from "@/components/PaperDetail";
import Navbar from "@/components/Navbar";
import type { Metadata } from "next";

export const runtime = "edge";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { slug } = await params;
    const paper = await getPaperBySlug(slug);
    return {
      title: `${paper.title} | Frontier Atlas`,
      description: paper.abstract || paper.tlDr || `Details and insights about ${paper.title}`,
    };
  } catch (e) {
    return {
      title: "Paper | Frontier Atlas",
    };
  }
}

export default async function PaperPage({ params }: Props) {
  const { slug } = await params;
  let paper = null;
  let error = null;
  let notFound = false;

  try {
    paper = await getPaperBySlug(slug);
  } catch (err: any) {
    if (err?.message?.includes("404")) {
      notFound = true;
    } else {
      error = "Failed to load paper. Please try again later.";
    }
  }

  let content = null;

  if (notFound) {
    content = (
      <div className="w-full max-w-7xl mx-auto px-5 lg:px-6 py-6 lg:py-8">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link href="/" className="hover:text-gray-800 transition-colors no-underline">Home</Link>
          <span>›</span>
          <span className="text-gray-900 font-medium">{slug}</span>
        </nav>

        <div className="max-w-md mx-auto flex flex-col items-center justify-center py-24 gap-5 text-center">
          <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-2">
            <BookOpen size={32} className="text-gray-400" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">Paper not found</h2>
          <p className="text-sm text-gray-500">
            The paper you are looking for does not exist or may have been removed.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-full text-sm font-semibold transition-colors mt-4"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>
      </div>
    );
  } else if (error) {
    content = (
      <div className="w-full max-w-7xl mx-auto px-5 lg:px-6 py-6 lg:py-8">
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-8">
          <Link href="/" className="hover:text-gray-800 transition-colors no-underline">Home</Link>
          <span>›</span>
          <span className="text-gray-900 font-medium">{slug}</span>
        </nav>

        <div className="max-w-md mx-auto flex flex-col items-center justify-center py-24 gap-5 text-center">
          <div className="w-20 h-20 rounded-full bg-red-50 flex items-center justify-center mb-2">
            <AlertCircle size={32} className="text-red-500" />
          </div>
          <h2 className="text-2xl font-bold text-red-600">Something went wrong</h2>
          <p className="text-sm text-gray-500">{error}</p>
        </div>
      </div>
    );
  } else if (paper) {
    content = <PaperDetail paper={paper} />;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8F7F2] text-[#111111]">
      <style>{`body { overflow: hidden !important; }`}</style>
      <Navbar />
      <div id="scroll-container" className="flex-1 overflow-y-auto overflow-x-hidden hide-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {content}
      </div>
    </div>
  );
}
