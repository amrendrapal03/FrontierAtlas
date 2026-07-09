const { PrismaClient } = require('./generated/prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

const pool = new Pool({ connectionString: 'postgresql://neondb_owner:npg_le9RfJEbAa7I@ep-odd-night-atgpapcg-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require' });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const paper = await prisma.paper.findUnique({
    where: { slug: 'insight-self-guided-skill-acquisition-via-steerable-vlas-2606-24884' }
  });
  console.log(paper);
}
main().finally(() => prisma.$disconnect());
