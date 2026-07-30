import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { neonConfig } from "@neondatabase/serverless";

import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

neonConfig.webSocketConstructor = WebSocket;

const connectionString = process.env.DATABASE_URL!;
const isNeon = connectionString.includes("neon.tech");

let prisma: PrismaClient;

if (isNeon) {
  const adapter = new PrismaNeon({ connectionString });
  prisma = new PrismaClient({ adapter });
} else {
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  prisma = new PrismaClient({ adapter });
}

const BATCH_SIZE = 1000;
const REQUEST_DELAY_MS = 2000;

const rl = readline.createInterface({
  input,
  output,
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  let skip = 0;

  while (true) {
    const papers = await prisma.paper.findMany({
      skip,
      take: BATCH_SIZE,
      select: {
        id: true,
        huggingface_url: true,
        hfUrl: true,
      },
    });

    if (papers.length === 0) {
      console.log("\n🎉 No more papers left to process.");
      break;
    }

    console.log("\n=======================================");
    console.log(`Processing Batch ${skip + 1} - ${skip + papers.length}`);
    console.log("=======================================\n");

    let checked = 0;
    let valid = 0;
    let broken = 0;
    let updated = 0;
    let skipped = 0;

    for (const paper of papers) {
      if (!paper.huggingface_url?.trim()) {
        skipped++;
        continue;
      }

      // Skip already-fixed URLs
      if (paper.huggingface_url === "https://huggingface.co/papers") {
        skipped++;
        continue;
      }

      checked++;

      console.log(
        `[${checked}/${papers.length}] ${paper.huggingface_url}`
      );

      try {
        const response = await fetch(paper.huggingface_url, {
          method: "GET",
          redirect: "follow",
        });

        if (response.status === 404) {
          broken++;

          console.log("❌ 404 Found");

          await prisma.paper.update({
            where: {
              id: paper.id,
            },
            data: {
              huggingface_url: "https://huggingface.co/papers",
              hfUrl: "https://huggingface.co/papers",
            },
          });

          updated++;

          console.log("✅ Database Updated");
        } else if (response.ok) {
          valid++;
          console.log("✅ Valid");
        } else if (response.status === 429) {
    console.log("⏳ Rate Limited. Waiting 60 seconds and retrying...");
    await sleep(60000);
    continue;
}else {
          skipped++;
          console.log(`⚠️ Status ${response.status} (Skipped)`);
        }
      } catch (err) {
        skipped++;
        console.log("⚠️ Network Error (Skipped)");
      }

      // Wait 1 second before next request
      await sleep(REQUEST_DELAY_MS);
    }

    console.log("\n========== BATCH SUMMARY ==========");
    console.log(`Checked : ${checked}`);
    console.log(`Valid   : ${valid}`);
    console.log(`Broken  : ${broken}`);
    console.log(`Updated : ${updated}`);
    console.log(`Skipped : ${skipped}`);

    const answer = await rl.question(
      "\nProceed to next 1000 papers? (y/n): "
    );

    if (answer.trim().toLowerCase() !== "y") {
      console.log("\nStopping script.");
      break;
    }

    skip += BATCH_SIZE;
  }

  rl.close();
}

main()
  .catch((err) => {
    console.error("Script failed:", err);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });