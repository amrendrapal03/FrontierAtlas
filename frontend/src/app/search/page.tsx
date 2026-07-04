"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Search, X, Github } from "lucide-react";
import { getPapers, getSearchSuggestions, type Paper, type SearchSuggestion } from "@/lib/paperApi";
import { fetchApi } from "@/lib/api";

interface FilterOption {
  name: string;
  slug: string;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function SearchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") || "";

  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [results, setResults] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);

  const [tasks, setTasks] = useState<FilterOption[]>([]);
  const [methods, setMethods] = useState<FilterOption[]>([]);
  const [selectedTask, setSelectedTask] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [period, setPeriod] = useState<string>("all");

  const debouncedInput = useDebounce(inputValue, 250);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Fetch filter options once
  useEffect(() => {
    async function loadFilters() {
      try {
        const [taskRes, methodRes] = await Promise.all([
          fetchApi<{ data: FilterOption[] }>("/api/v1/tasks"),
          fetchApi<{ data: FilterOption[] }>("/api/v1/methods"),
        ]);
        setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
        setMethods(Array.isArray(methodRes.data) ? methodRes.data : []);
      } catch (err) {
        console.error("Failed to load filters", err);
      }
    }
    loadFilters();
  }, []);

  // Autocomplete suggestions
  useEffect(() => {
    if (!debouncedInput.trim() || debouncedInput === activeQuery) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    getSearchSuggestions(debouncedInput).then((data) => {
      if (!cancelled) setSuggestions(data);
    });
    return () => {
      cancelled = true;
    };
  }, [debouncedInput, activeQuery]);

  // Close suggestions on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch results whenever query or filters change
  useEffect(() => {
    async function runSearch() {
      setLoading(true);
      try {
        const result = await getPapers({
          search: activeQuery || undefined,
          task: selectedTask || undefined,
          method: selectedMethod || undefined,
          period: period !== "all" ? period : undefined,
          limit: 20,
        });
        setResults(result.papers);
        setTotal(result.total);
      } catch (err) {
        console.error("Search failed", err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }
    runSearch();
  }, [activeQuery, selectedTask, selectedMethod, period]);

  const submitSearch = useCallback(
    (value: string) => {
      setActiveQuery(value);
      setShowSuggestions(false);
      const params = new URLSearchParams();
      if (value) params.set("q", value);
      router.push(`/search?${params.toString()}`);
    },
    [router]
  );

  const handleSuggestionClick = (suggestion: SearchSuggestion) => {
    setInputValue(suggestion.title);
    submitSearch(suggestion.title);
  };

  const clearFilters = () => {
    setSelectedTask(null);
    setSelectedMethod(null);
    setPeriod("all");
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 py-8">
      {/* Search bar */}
      <div ref={searchBoxRef} className="relative max-w-2xl mx-auto mb-8">
        <div className="flex items-center border border-[#E5E5E0] rounded-full px-4 py-3 bg-white shadow-sm focus-within:border-[#F55036] transition-colors">
          <Search size={18} className="text-[#8B8B8B] mr-3 shrink-0" />
          <input
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitSearch(inputValue);
            }}
            placeholder="Search papers by title or abstract..."
            className="flex-1 outline-none text-[15px] text-[#2D2D2D] placeholder:text-[#ADADAD] bg-transparent"
          />
          {inputValue && (
            <button
              onClick={() => {
                setInputValue("");
                submitSearch("");
              }}
              className="text-[#8B8B8B] hover:text-[#2D2D2D] transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Autocomplete dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full mt-2 w-full bg-white border border-[#E5E5E0] rounded-xl shadow-lg overflow-hidden z-20">
            {suggestions.map((s) => (
              <button
                key={s.slug}
                onClick={() => handleSuggestionClick(s)}
                className="w-full text-left px-4 py-3 text-[14px] text-[#2D2D2D] hover:bg-[#F8F7F2] transition-colors border-b border-[#F0F0EC] last:border-b-0 line-clamp-1"
              >
                {s.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Filters sidebar */}
        <aside className="w-full md:w-[220px] shrink-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#8B8B8B]">
              Filters
            </h3>
            {(selectedTask || selectedMethod || period !== "all") && (
              <button
                onClick={clearFilters}
                className="text-[12px] text-[#F55036] hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="mb-6">
            <h4 className="text-[12px] font-semibold text-[#555] mb-2">Date</h4>
            <div className="flex flex-col gap-1">
              {["all", "today", "week", "month"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`text-left text-[13px] px-2 py-1.5 rounded-md transition-colors ${
                    period === p
                      ? "bg-[#F55036]/10 text-[#F55036] font-medium"
                      : "text-[#555] hover:bg-[#F8F7F2]"
                  }`}
                >
                  {p === "all" ? "All time" : p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-[12px] font-semibold text-[#555] mb-2">Tasks</h4>
            <div className="flex flex-col gap-1 max-h-[220px] overflow-y-auto pr-1">
              {tasks.map((t) => (
                <button
                  key={t.slug}
                  onClick={() =>
                    setSelectedTask(selectedTask === t.slug ? null : t.slug)
                  }
                  className={`text-left text-[13px] px-2 py-1.5 rounded-md transition-colors truncate ${
                    selectedTask === t.slug
                      ? "bg-[#F55036]/10 text-[#F55036] font-medium"
                      : "text-[#555] hover:bg-[#F8F7F2]"
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-[12px] font-semibold text-[#555] mb-2">Methods</h4>
            <div className="flex flex-col gap-1 max-h-[220px] overflow-y-auto pr-1">
              {methods.map((m) => (
                <button
                  key={m.slug}
                  onClick={() =>
                    setSelectedMethod(selectedMethod === m.slug ? null : m.slug)
                  }
                  className={`text-left text-[13px] px-2 py-1.5 rounded-md transition-colors truncate ${
                    selectedMethod === m.slug
                      ? "bg-[#F55036]/10 text-[#F55036] font-medium"
                      : "text-[#555] hover:bg-[#F8F7F2]"
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Results */}
        <div className="flex-1 min-w-0">
          {activeQuery && (
            <p className="text-[14px] text-[#8B8B8B] mb-4">
              {loading ? "Searching..." : `${total} result${total !== 1 ? "s" : ""} for "${activeQuery}"`}
            </p>
          )}

          {loading && (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F55036]" />
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="text-center py-16 text-[#8B8B8B] text-[14px]">
              {activeQuery || selectedTask || selectedMethod
                ? "No papers found matching your criteria."
                : "Start typing to search papers."}
            </div>
          )}

          {!loading && results.length > 0 && (
            <div className="flex flex-col gap-4">
              {results.map((paper) => (
                <Link
                  key={paper.slug}
                  href={`/papers/${paper.slug}`}
                  className="flex gap-4 p-4 border border-[#E5E5E0] rounded-xl hover:shadow-md transition-shadow bg-white no-underline"
                >
                  <div className="w-[100px] h-[80px] shrink-0 bg-[#F8F7F2] rounded-md overflow-hidden relative border border-[#E5E5E0]">
                    {paper.thumbnail ? (
                      <Image
                        src={paper.thumbnail}
                        alt={paper.title}
                        fill
                        className="object-cover"
                        sizes="100px"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] font-medium text-[#2D2D2D] line-clamp-2 mb-1">
                      {paper.title}
                    </h3>
                    <p className="text-[12px] text-[#8B8B8B] truncate mb-1">
                      {paper.authors} · {paper.date}
                    </p>
                    <p className="text-[13px] text-[#555] line-clamp-2">
                      {paper.description}
                    </p>
                  </div>
                  {paper.githubUrl && (
                    <div className="flex items-center gap-1 shrink-0 text-[#8B8B8B] text-[12px]">
                      <Github size={14} />
                      {paper.upvotes}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}