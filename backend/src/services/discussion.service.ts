import { getGithubTrending } from "./github.service.js";
import { getHackerNewsTrending } from "./hackernews.service.js";

export type DiscussionsResult = {
  items: any[];
  // True when at least one source failed; callers should cache this briefly, not for the full TTL.
  partial: boolean;
};

// Each source fails independently (GitHub rate-limits our shared Cloudflare egress IPs often), so
// one failing source degrades the list instead of turning the whole page into a 500.
export const getDiscussions = async (opts: { githubToken?: string } = {}): Promise<DiscussionsResult> => {
  const [github, hackernews] = await Promise.allSettled([
    getGithubTrending(opts.githubToken),
    getHackerNewsTrending(),
  ]);

  const items: any[] = [];
  let partial = false;
  for (const [name, result] of [["github", github], ["hackernews", hackernews]] as const) {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    } else {
      partial = true;
      console.error(`Discussions: ${name} source failed:`, result.reason);
    }
  }

  // Fisher-Yates shuffle (sort with a random comparator is biased)
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  return { items, partial };
};
