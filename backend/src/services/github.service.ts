function formatDistanceToNow(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (seconds < 60) return rtf.format(-seconds, "second");
  if (seconds < 3600) return rtf.format(-Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return rtf.format(-Math.floor(seconds / 3600), "hour");
  if (seconds < 2592000) return rtf.format(-Math.floor(seconds / 86400), "day");
  if (seconds < 31536000) return rtf.format(-Math.floor(seconds / 2592000), "month");
  return rtf.format(-Math.floor(seconds / 31536000), "year");
}
// Unauthenticated search is capped at 10 req/min per IP, and Cloudflare's egress IPs are shared,
// so pass a token (GITHUB_TOKEN secret) whenever one is configured: that raises the cap to 30/min.
export const getGithubTrending = async (token?: string) => {
  const headers: Record<string, string> = {
    "User-Agent": "FrontierAtlas",
    Accept: "application/vnd.github+json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(
    `https://api.github.com/search/repositories?q=artificial-intelligence+language:Python+stars:>5000&sort=updated&order=desc&per_page=5`,
    { headers }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`GitHub search failed (${response.status}): ${error.slice(0, 200)}`);
  }
  const data = await response.json();
  if (!Array.isArray(data?.items)) return [];

  return data.items.map((repo: any) => ({
  platform: "github",
  source: repo.owner.login,
  time: formatDistanceToNow(new Date(repo.updated_at)),
  title: `${repo.name} has recent development activity`,
  description:
  repo.description ??
  "Open-source project currently trending on GitHub.",
  likes: repo.stargazers_count.toLocaleString(),
  comments: repo.forks_count.toLocaleString(),
    url: repo.html_url,
}));
};