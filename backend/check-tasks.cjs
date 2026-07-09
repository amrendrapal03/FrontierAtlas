const { PrismaClient } = require('./src/generated/prisma/client');
const { neon } = require('@neondatabase/serverless');
const { PrismaNeonHttp } = require('@prisma/adapter-neon');

const connectionString = 'postgresql://neondb_owner:npg_le9RfJEbAa7I@ep-odd-night-atgpapcg-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require';
const adapter = new PrismaNeonHttp(connectionString);
const prisma = new PrismaClient({ adapter });

async function main() {
  try {
    const papers = await prisma.paper.findMany({ select: { tasks: true }, take: 100 });
    const allTasks = new Set();
    papers.forEach(p => {
      if (Array.isArray(p.tasks)) p.tasks.forEach(t => allTasks.add(t));
    });
    console.log('Unique tasks in DB:', Array.from(allTasks));
  } catch (error) {
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}
main();
