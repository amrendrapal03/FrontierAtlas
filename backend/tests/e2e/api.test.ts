// Runs against a live backend: start `npm run dev` first, then `npm run test:e2e`.
// Point at another instance with API_URL=https://... npm run test:e2e
import test, { describe } from "node:test";
import assert from "node:assert/strict";

const API_BASE = process.env.API_URL || "http://127.0.0.1:8787";
const TIMEOUT = { timeout: 15000 };

describe("E2E: Research Papers API", () => {
  test("GET /api/v1/research-papers returns 200 with papers", TIMEOUT, async () => {
    const res = await fetch(`${API_BASE}/api/v1/research-papers`);
    assert.equal(res.status, 200);
    const json = (await res.json()) as any;
    assert.equal(json.status, "success");
    assert.ok(Array.isArray(json.data));
    assert.ok(json.data.length > 0);
  });

  test("GET /api/v1/research-papers returns correct paper fields", TIMEOUT, async () => {
    const res = await fetch(`${API_BASE}/api/v1/research-papers`);
    const json = (await res.json()) as any;
    const paper = json.data[0];
    for (const field of ["id", "title", "slug", "createdAt"]) {
      assert.ok(field in paper, `paper is missing "${field}"`);
    }
  });

  test("GET /api/v1/research-papers returns max 50 papers", TIMEOUT, async () => {
    const res = await fetch(`${API_BASE}/api/v1/research-papers`);
    const json = (await res.json()) as any;
    assert.ok(json.data.length <= 50);
  });

  test("GET /api/v1/discussions never 500s when a source is down", TIMEOUT, async () => {
    const res = await fetch(`${API_BASE}/api/v1/discussions`);
    assert.notEqual(res.status, 500);
  });
});
