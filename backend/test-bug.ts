import { config } from "dotenv";
config();
import { QueryRouter } from "./src/routing/QueryRouter";
import { getPaperBySlug } from "./src/services/paper.service";

async function main() {
  const router = new QueryRouter();
  try {
    const slug = "beyond-trajectory-imitation-strategy-guided-policy-optimization-for-llm-reasoning-2606-24064";
    console.log("Fetching", slug);
    const paper = await getPaperBySlug(router, slug);
    console.log("Success!", paper?.title);
  } catch (err) {
    console.error("Error:", err);
  }
}

main();
