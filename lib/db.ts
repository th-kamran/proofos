// One small query interface over Postgres. Production uses DATABASE_URL; without it, development uses an embedded Postgres saved in .data/.
import { readdir, readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { attachDatabasePool } from '@vercel/functions/db-connections';
import pg from 'pg';
import { claim } from './claim.ts';

export type Row = Record<string, any>;
export type Q = <T = Row>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Db = { q: Q; tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T>; exec: (sql: string) => Promise<unknown> };

const DATE = 1082, keep = (v: string) => v;

async function connect(): Promise<Db> {
  // The driver already checks the server's certificate for these modes. Saying so keeps a later version from weakening it.
  const url = process.env.DATABASE_URL?.replace(/([?&]sslmode=)(prefer|require|verify-ca)\b/, '$1verify-full');
  if (url) {
    pg.types.setTypeParser(DATE, keep);
    const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 15_000, allowExitOnIdle: true });
    attachDatabasePool(pool); // On Vercel this closes idle connections before the function is paused. Elsewhere it does nothing.
    pool.on('error', e => console.error('Database connection dropped:', e.message));
    return {
      q: async (sql, params) => (await pool.query(sql, params)).rows as any,
      exec: sql => pool.query(sql),
      tx: async fn => {
        const c = await pool.connect();
        try { await c.query('begin'); const r = await fn(async (sql, params) => (await c.query(sql, params)).rows as any); await c.query('commit'); return r; }
        catch (e) { await c.query('rollback').catch(() => {}); throw e; }
        finally { c.release(); }
      },
    };
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL is not set. See README.md, "Put it online".');
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.PROOFOS_DATA ?? '.data/pg';
  const saved = dir !== 'memory://';
  if (saved) await mkdir(dir, { recursive: true });
  const release = saved ? await claim(dir) : () => {};
  let opened: { close: () => Promise<void> } | undefined;
  try {
    const lite = opened = await PGlite.create(dir, { parsers: { [DATE]: keep } });
    const db: Db = {
      q: async (sql, params) => (await lite.query(sql, params as any[])).rows as any,
      exec: sql => lite.exec(sql),
      tx: fn => lite.transaction(t => fn(async (sql, params) => (await t.query(sql, params as any[])).rows as any)) as any,
    };
    await migrate(db);
    return db;
  } catch (e) { await opened?.close().catch(() => {}); release(); throw e; }
}

export async function migrate(db: Db) {
  await db.exec('create table if not exists schema_migrations (name text primary key, at timestamptz not null default now())');
  const done = new Set((await db.q('select name from schema_migrations')).map(r => r.name));
  const dir = join(process.cwd(), 'migrations'), applied: string[] = [];
  for (const name of (await readdir(dir)).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    await db.exec(`begin;\n${await readFile(join(dir, name), 'utf8')}\ninsert into schema_migrations (name) values ('${name.replace(/'/g, "''")}');\ncommit;`);
    applied.push(name);
  }
  return applied;
}

const g = globalThis as unknown as { __db?: Promise<Db> };
export const getDb = () => (g.__db ??= connect().catch(e => { g.__db = undefined; throw e; }));
export const q: Q = async (sql, params) => (await getDb()).q(sql, params) as any;
export const tx = async <T>(fn: (q: Q) => Promise<T>) => (await getDb()).tx(fn);
