const { PrismaClient } = require('./src/generated/prisma/client');
const { neon } = require('@neondatabase/serverless');
const { PrismaNeonHttp } = require('@prisma/adapter-neon');

const connectionString = 'postgresql://neondb_owner:npg_le9RfJEbAa7I@ep-odd-night-atgpapcg-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
const sql = neon(connectionString);
const adapter = new PrismaNeonHttp(sql);
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    const papers = await prisma.paper.findMany({ take: 5 });
    console.log('Papers found:', papers.length);
  } catch (error) {
    console.error('Prisma Error:', error);
  }
}
main().finally(() => prisma.$disconnect());
