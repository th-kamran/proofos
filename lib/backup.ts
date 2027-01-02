// A copy of every record once a day, kept in the bucket next to the files. Without the contents of files: those are in the bucket already.
import { gunzipSync, gzipSync } from 'node:zlib';
import { q, type Db, type Row } from './db.ts';
import { shift, today } from './dates.ts';
import { drop, list, put, remote } from './store.ts';

/** Parents first, so that reading it back never points at something that is not there yet. */
export const TABLES = ['users', 'app_keys', 'goals', 'goal_updates', 'goal_plans', 'plan_files', 'plan_library', 'days', 'routines', 'tasks', 'revisits', 'time_entries', 'files', 'evidence', 'distractions', 'coach_reports', 'exams', 'push_subscriptions', 'reminders', 'partners', 'checks'] as const;
/** Columns that point forwards or at their own table. They are filled in at the end. */
const LATER: Partial<Record<typeof TABLES[number], string[]>> = { goals: ['parent_id'], tasks: ['revisit_id', 'origin_id'] };
/** Nothing lasting: who is signed in, attempts, counters, and the log. */
export const LEFT_OUT = ['sessions', 'login_attempts', 'arrivals', 'usage', 'leftovers', 'problems', 'schema_migrations'];

export async function dump(): Promise<Uint8Array> {
  const out: string[] = []; for (const t of TABLES) for (const r of await q(`select * from ${t}`)) { for (const k of ['data', 'thumb']) if (r[k] != null) { if (k === 'thumb' || r.key) delete r[k]; else r[k] = { base64: Buffer.from(r[k]).toString('base64') }; } out.push(JSON.stringify([t, r])); }
  return gzipSync(out.join('\n'));
}
/** Reads a copy into an empty database that has the same tables. */
export async function restore(db: Db, zipped: Uint8Array) {
  const rows = gunzipSync(zipped).toString().split('\n').filter(Boolean).map(l => JSON.parse(l) as [typeof TABLES[number], Row]); if ((await db.q('select 1 from users limit 1')).length) throw new Error('This database already has accounts in it. Only an empty one can take a backup.');
  await db.tx(async t => {
    const json = new Set((await t<{ c: string }>(`select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public' and data_type in ('json','jsonb')`)).map(r => r.c)), last: [string, string[], Row][] = [];
    for (const [table, r] of rows) {
      const cols = Object.keys(r), wait = (LATER[table] ?? []).filter(c => r[c] != null); if (wait.length) last.push([table, wait, r]);
      await t(`insert into ${table} (${cols.join(',')}) values (${cols.map((_, i) => `$${i + 1}`).join(',')})`, cols.map(c => wait.includes(c) ? null : r[c]?.base64 ? Buffer.from(r[c].base64, 'base64') : json.has(`${table}.${c}`) && r[c] != null ? JSON.stringify(r[c]) : r[c]));
    }
    for (const [table, cols, r] of last) await t(`update ${table} set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1`, [r.id, ...cols.map(c => r[c])]);
  });
  return rows.length;
}
const FOLDER = 'backups/', dayOfKey = (k: string) => k.slice(FOLDER.length, FOLDER.length + 10);
/** One copy a day for two weeks, and the first of every month for a year. */
export const expired = (keys: string[], now = today()) => keys.filter(k => { const d = dayOfKey(k); return d < shift(now, -14) && !(d.endsWith('-01') && d >= shift(now, -366)); });
export async function backUp() { if (!remote()) return ''; const key = `${FOLDER}${today()}.jsonl.gz`; await put(key, await dump(), 'application/gzip'); await drop(expired(await list(FOLDER))); return key; }
