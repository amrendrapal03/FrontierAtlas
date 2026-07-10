import { PrismaClient } from "../generated/prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { neonConfig } from "@neondatabase/serverless";

export enum ShardId {
  SHARD_1 = 1,
  SHARD_2 = 2,
  SHARD_3 = 3,
  SHARD_4 = 4,
  SHARD_5 = 5,
}

export interface DatabaseUrls {
  SHARD_1_DATABASE_URL: string;
  SHARD_2_DATABASE_URL: string;
  SHARD_3_DATABASE_URL: string;
  SHARD_4_DATABASE_URL: string;
  SHARD_5_DATABASE_URL: string;
}

// Module-scoped global caches to persist database connections across Worker invocations
const globalPools = new Map<ShardId, Pool>();
const globalClients = new Map<ShardId, PrismaClient>();

export class DatabaseManager {
  private readonly urls: DatabaseUrls;

  constructor(urls: DatabaseUrls) {
    this.urls = urls;

    neonConfig.webSocketConstructor = WebSocket;
  }

  private getConnectionString(shard: ShardId): string {
    switch (shard) {
      case ShardId.SHARD_1:
        return this.urls.SHARD_1_DATABASE_URL;

      case ShardId.SHARD_2:
        return this.urls.SHARD_2_DATABASE_URL;

      case ShardId.SHARD_3:
        return this.urls.SHARD_3_DATABASE_URL;

      case ShardId.SHARD_4:
        return this.urls.SHARD_4_DATABASE_URL;

      case ShardId.SHARD_5:
        return this.urls.SHARD_5_DATABASE_URL;

      default:
        throw new Error(`Invalid shard: ${shard}`);
    }
  }

  public getShardUrl(shard: ShardId): string {
    return this.getConnectionString(shard);
  }

  public getClient(shard: ShardId): PrismaClient {
    let client = globalClients.get(shard);
    if (client) {
      return client;
    }

    const connectionString = this.getConnectionString(shard);
    const isNeon = connectionString.includes("neon.tech");

    if (isNeon) {
      const adapter = new PrismaNeon({ connectionString });
      client = new PrismaClient({ adapter });
    } else {
      let pool = globalPools.get(shard);
      if (!pool) {
        pool = new Pool({ connectionString });
        globalPools.set(shard, pool);
      }
      const adapter = new PrismaPg(pool);
      client = new PrismaClient({ adapter });
    }
    
    globalClients.set(shard, client);
    return client;
  }

  public async checkShard(shard: ShardId): Promise<boolean> {
    const prisma = this.getClient(shard);

    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  public async getHealthStatus() {
    return {
      shard1: await this.checkShard(ShardId.SHARD_1),
      shard2: await this.checkShard(ShardId.SHARD_2),
      shard3: await this.checkShard(ShardId.SHARD_3),
      shard4: await this.checkShard(ShardId.SHARD_4),
      shard5: await this.checkShard(ShardId.SHARD_5),
    };
  }

  public async disconnect(client: PrismaClient): Promise<void> {
    await client.$disconnect();
  }

  public async disconnectAll(): Promise<void> {
    for (const client of globalClients.values()) {
      await client.$disconnect();
    }
    globalClients.clear();
    
    for (const pool of globalPools.values()) {
      await pool.end();
    }
    globalPools.clear();
  }
}