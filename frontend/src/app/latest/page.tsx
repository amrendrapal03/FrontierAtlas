async function getLatestPapers() {
  const res = await fetch("http://127.0.0.1:8787/api/v1/research-papers", {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error("Failed to fetch papers");
  }
  const json = await res.json();
  return json.data;
}

export default async function LatestPage() {
  const papers = await getLatestPapers();

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Latest Papers</h1>
      <div className="flex flex-col gap-4">
        {papers.map((paper: {
  id: string;
  title: string;
  citationCount: number;
  createdAt: string;
  paperUrl?: string;
}) => (
      
          <div key={paper.id} className="border border-gray-200 rounded-lg p-4">
            <h2 className="font-semibold text-lg">{paper.title}</h2>
            <p className="text-sm text-gray-500 mt-1">
              {paper.citationCount} citations · {new Date(paper.createdAt).toLocaleDateString()}
            </p>
            {paper.paperUrl && (
              <a href={paper.paperUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline mt-2 inline-block">
                View Paper
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
