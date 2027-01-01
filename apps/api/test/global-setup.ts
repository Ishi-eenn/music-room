import { randomBytes } from 'node:crypto';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';

// 開発用のデータに触れないよう、テスト専用のDBを毎回作って最後に消す
export default async function setup() {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('DATABASE_URLが必要です');
  const name = `e2e_${randomBytes(6).toString('hex')}`;
  const url = new URL(base);
  url.pathname = `/${name}`;

  const admin = new Client({ connectionString: base });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const teardown = async () => {
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.end();
  };

  const pool = new Pool({ connectionString: url.href });
  try {
    await migrate(drizzle(pool), { migrationsFolder: './drizzle' });
  } catch (e) {
    await pool.end();
    await teardown();
    throw e;
  }
  await pool.end();

  process.env.DATABASE_URL = url.href;
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  return teardown;
}
