export default function PageSkeleton() {
  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8F7F2] text-[#111111]">
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E0]">
        <div className="flex items-center gap-6">
          <div className="h-6 w-24 bg-[#E4E0D8] rounded animate-pulse" />
          <div className="hidden md:flex items-center gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-4 w-16 bg-[#E4E0D8] rounded animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-9 w-48 bg-[#E4E0D8] rounded-full animate-pulse" />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-[1600px] mx-auto space-y-6">
          <div className="h-4 w-48 bg-[#E4E0D8] rounded animate-pulse" />
          <div className="h-10 w-3/4 bg-[#E4E0D8] rounded animate-pulse" />
          <div className="space-y-3">
            <div className="h-4 w-full bg-[#E4E0D8] rounded animate-pulse" />
            <div className="h-4 w-5/6 bg-[#E4E0D8] rounded animate-pulse" />
            <div className="h-4 w-2/3 bg-[#E4E0D8] rounded animate-pulse" />
          </div>
          <div className="flex gap-4 mt-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 w-full bg-[#E4E0D8] rounded-lg animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
