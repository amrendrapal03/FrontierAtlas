const { PrismaClient } = require('./generated/prisma/client');
const { Pool, neonConfig } = require('@neondatabase/serverless');
const { PrismaNeon } = require('@prisma/adapter-neon');
const WebSocket = require('ws');

neonConfig.webSocketConstructor = WebSocket;
const pool = new Pool({ connectionString: 'postgresql://neondb_owner:npg_le9RfJEbAa7I@ep-odd-night-atgpapcg-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require' });
const adapter = new PrismaNeon(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const papers = await prisma.paper.findMany({ take: 5 });
  console.log('Papers:', papers.length);
}
main().catch(console.error).finally(() => prisma.$disconnect());
