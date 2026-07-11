import { PrismaClient } from "../generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { neonConfig } from "@neondatabase/serverless";

interface DatabaseUrls {
  DATABASE_URL: string;
}

// Module-scoped global caches to persist database connections across Worker invocations
let globalPool: Pool | null = null;
let globalClient: PrismaClient | null = null;

export class DatabaseManager {
  private readonly urls: DatabaseUrls;

  constructor(urls: DatabaseUrls) {
    this.urls = urls;

    neonConfig.webSocketConstructor = WebSocket;
  }

  public getClient(): PrismaClient {
    if (globalClient) {
      return globalClient;
    }

    const connectionString = this.urls.DATABASE_URL;
    const isNeon = connectionString.includes("neon.tech");

    if (isNeon) {
      const adapter = new PrismaNeon({ connectionString });
      globalClient = new PrismaClient({ adapter });
    } else {
      if (!globalPool) {
        globalPool = new Pool({ connectionString });
      }

      const adapter = new PrismaPg(globalPool);
      globalClient = new PrismaClient({ adapter });
    }

    return globalClient;
  }

  public async checkDatabase(): Promise<boolean> {
    const prisma = this.getClient();

    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  public async getHealthStatus() {
    return {
      database: await this.checkDatabase(),
    };
  }

  public async disconnectAll(): Promise<void> {
    if (globalClient) {
      await globalClient.$disconnect();
      globalClient = null;
    }

    if (globalPool) {
      await globalPool.end();
      globalPool = null;
    }
  }
}