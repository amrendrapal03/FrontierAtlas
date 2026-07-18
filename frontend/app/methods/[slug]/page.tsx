export const runtime = "edge";
import Navbar from "@/components/Navbar";
import MethodDetailClient from "./MethodDetailClient";

export default async function MethodDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#fafafa] text-slate-900 antialiased" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`body { overflow: hidden !important; }`}</style>
      <Navbar />
      <MethodDetailClient slug={slug} />
    </div>
  );
}

