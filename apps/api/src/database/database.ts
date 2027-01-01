import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { loadConfig } from '../config.js';

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool: Pool;
  readonly db: NodePgDatabase;

  constructor() {
    this.pool = new Pool({
      connectionString: loadConfig().DATABASE_URL,
      connectionTimeoutMillis: 3000,
    });
    // 待機中の接続が切れても、プロセスを落とさない
    this.pool.on('error', (e) => console.error('DB接続エラー:', e.message));
    this.db = drizzle(this.pool);
  }

  async ping(): Promise<void> {
    await this.pool.query('SELECT 1');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
