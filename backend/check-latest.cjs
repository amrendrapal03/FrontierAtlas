const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
  datasourceUrl: "postgresql://neondb_owner:npg_le9RfJEbAa7I@ep-odd-night-atgpapcg-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function main() {
  const latest = await prisma.paper.findMany({
    where: {},
    orderBy: [
      { publicationDate: "desc" },
      { githubStars: "desc" },
      { slug: "asc" }
    ],
    take: 5,
  });
  console.log("LATEST COUNT:", latest.length);
  
  const trending = await prisma.paper.findMany({
    where: {},
    orderBy: [
      { githubStars: "desc" },
      { citationCount: "desc" },
      { publicationDate: "desc" },
      { slug: "asc" }
    ],
    take: 5,
  });
  console.log("TRENDING COUNT:", trending.length);
}

main().catch(console.error).finally(() => prisma.$disconnect());
