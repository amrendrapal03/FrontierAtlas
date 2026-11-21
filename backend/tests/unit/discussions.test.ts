import test, { describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { getDiscussions } from "../../src/services/discussion.service.js";

const realFetch = globalThis.fetch;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const hnStory = { id: 1, title: "HN story", by: "pg", time: Math.floor(Date.now() / 1000), score: 10, descendants: 2, url: "https://example.com" };
const ghRepo = { name: "repo", owner: { login: "o" }, updated_at: new Date().toISOString(), description: "d", stargazers_count: 6000, forks_count: 10, html_url: "https://github.com/o/repo" };

function mockFetch(opts: { githubStatus?: number; hnDown?: boolean; seen?: Request[] }) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    opts.seen?.push(req);
    if (req.url.includes("api.github.com")) {
      return opts.githubStatus && opts.githubStatus !== 200
        ? new Response("API rate limit exceeded", { status: opts.githubStatus })
        : json({ items: [ghRepo] });
    }
    if (opts.hnDown) return new Response("down", { status: 503 });
    if (req.url.endsWith("topstories.json")) return json([1]);
    return json(hnStory);
  }) as typeof fetch;
}

describe("getDiscussions", () => {
  afterEach(() => { globalThis.fetch = realFetch; });

  test("returns both sources when both succeed", async () => {
    mockFetch({});
    const { items, partial } = await getDiscussions();
    assert.equal(partial, false);
    assert.deepEqual(items.map((i) => i.platform).sort(), ["github", "hackernews"]);
  });

  test("still returns Hacker News when GitHub rate-limits us (no throw)", async () => {
    mockFetch({ githubStatus: 403 });
    const { items, partial } = await getDiscussions();
    assert.equal(partial, true);
    assert.ok(items.length > 0);
    assert.ok(items.every((i) => i.platform !== "github"));
  });

  test("returns an empty partial list when every source fails", async () => {
    mockFetch({ githubStatus: 403, hnDown: true });
    const { items, partial } = await getDiscussions();
    assert.equal(partial, true);
    assert.deepEqual(items, []);
  });

  test("sends the GitHub token when one is configured", async () => {
    const seen: Request[] = [];
    mockFetch({ seen });
    await getDiscussions({ githubToken: "tkn" });
    const gh = seen.find((r) => r.url.includes("api.github.com"));
    assert.equal(gh?.headers.get("authorization"), "Bearer tkn");
  });
});
