import HomeContent from "@/components/HomeContent";
import { getPapers, type GetPapersResult } from "@/lib/paperApi";

export const runtime = "edge";
export const dynamic = 'force-dynamic';

const FALLBACK_PAPERS: GetPapersResult = {
  papers: [],
  total: 0,
  page: 1,
  hasMore: false,
};

export default async function PapersPage() {
  try {
    const initialPapers = await getPapers({ page: 1, sort: "latest", period: "today" });
    return <HomeContent initialPapers={initialPapers} initialPeriod="Latest" />;
  } catch (error) {
    console.error("Failed to load initial papers:", error);
    return (
      <HomeContent
        initialPapers={FALLBACK_PAPERS}
        initialPeriod="Today"
        initialError="Failed to load papers. Please try again later."
      />
    );
  }
}
