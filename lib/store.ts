// Where the contents of files are kept: in a private bucket online, in the database otherwise. The small previews always stay in the database, so lists stay quick.
import { randomUUID } from 'node:crypto';
import { AwsClient } from 'aws4fetch';
import { q } from './db.ts';

const env = process.env, BUCKET = () => env.STORAGE_BUCKET || 'proofos';
/** Any storage that speaks the S3 protocol. Without these three settings files stay in the database. */
export const remote = () => !!(env.AWS_ENDPOINT_URL_S3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY);
let client: AwsClient | undefined;
async function call(method: string, path: string, body?: Uint8Array, type?: string): Promise<Response> {
  client ??= new AwsClient({ accessKeyId: env.AWS_ACCESS_KEY_ID!, secretAccessKey: env.AWS_SECRET_ACCESS_KEY!, region: env.AWS_REGION || 'auto', service: 's3', retries: 3 });
  return client.fetch(`${env.AWS_ENDPOINT_URL_S3!.replace(/\/+$/, '')}/${BUCKET()}${path}`, { method, ...(body && { body: body as BodyInit }), ...(type && { headers: { 'Content-Type': type } }), signal: AbortSignal.timeout(25_000) });
}
const failed = async (r: Response, what: string) => new Error(`Storage refused to ${what}: ${r.status} ${(await r.text()).match(/<Code>(.*?)<\/Code>/)?.[1] ?? ''}`);

export async function put(key: string, bytes: Uint8Array, mime: string) {
  let r = await call('PUT', `/${key}`, bytes, mime);
  if (r.status === 404) { const made = await call('PUT', ''); if (!made.ok && made.status !== 409) throw await failed(made, 'make the bucket'); r = await call('PUT', `/${key}`, bytes, mime); } // the first file ever
  if (!r.ok) throw await failed(r, 'keep a file');
}
export async function get(key: string): Promise<Uint8Array | null> { const r = await call('GET', `/${key}`); if (r.status === 404) return null; if (!r.ok) throw await failed(r, 'open a file'); return new Uint8Array(await r.arrayBuffer()); }
export async function list(prefix: string): Promise<string[]> {
  const keys: string[] = []; let next = '';
  do {
    const r = await call('GET', `?list-type=2&prefix=${encodeURIComponent(prefix)}${next && `&continuation-token=${encodeURIComponent(next)}`}`); if (r.status === 404) return []; if (!r.ok) throw await failed(r, 'list files');
    const xml = await r.text(); keys.push(...[...xml.matchAll(/<Key>(.*?)<\/Key>/g)].map(m => m[1])); next = xml.match(/<NextContinuationToken>(.*?)<\/NextContinuationToken>/)?.[1] ?? '';
  } while (next);
  return keys;
}
export async function drop(keys: string[]) { for (let i = 0; i < keys.length; i += 8) await Promise.all(keys.slice(i, i + 8).map(async k => { const r = await call('DELETE', `/${k}`); if (!r.ok && r.status !== 404) throw await failed(r, 'delete a file'); })); }

/** Everything of one person starts with this, so it can be found and removed together. */
export const folder = (uid: string) => `u/${uid}/`;
/** Keeps the contents and says what belongs into the row: a place in the bucket, or the bytes themselves. */
export async function keepBytes(uid: string, bytes: Uint8Array, mime: string): Promise<{ key: string | null; data: Uint8Array | null }> {
  if (!remote()) return { key: null, data: bytes }; const key = folder(uid) + randomUUID(); await put(key, bytes, mime); return { key, data: null };
}
/** For a place nobody needs any more. If it cannot be removed now, the daily clean-up tries again. */
export async function forgetKeys(keys: (string | null | undefined)[]) { const list = keys.filter(k => !!k) as string[]; if (list.length) await drop(list).catch(async e => { console.error('Files were not removed:', e); await q(`insert into leftovers (kind, ref) select 'files', unnest($1::text[]) on conflict do nothing`, [list]); }); }
const bytesOf = async (r: { key?: string | null; data?: Uint8Array | null }) => r.data ?? (r.key ? await get(r.key) : null);

export type Opened = { name: string; mime: string; data: Uint8Array };
/** A file of one person, or its small preview. */
export async function openFile(uid: string, id: string, thumb = false): Promise<Opened | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [f] = await q(thumb ? `select name, case when thumb is null then mime else 'image/jpeg' end as mime, coalesce(thumb, data) as data, key from files where user_id = $1 and id = $2` : 'select name, mime, data, key from files where user_id = $1 and id = $2', [uid, id]);
  const data = f && await bytesOf(f as { key: string; data: Uint8Array }); return data ? { name: f.name, mime: f.mime, data } : null;
}
export async function openPicture(uid: string, goal: string, id: string) { const [f] = await q('select mime, data, key from plan_files where user_id = $1 and goal_id = $2 and id = $3', [uid, goal, id]), data = f && await bytesOf(f as { key: string; data: Uint8Array }); return data ? { mime: f.mime as string, data } : undefined; }

/** Moves contents out of the database, a few at a time. Each one is read back and compared before the copy in the database goes. */
export async function moveOut(most = 40) {
  if (!remote()) return 0; let n = 0;
  for (const [table, id] of [['files', 'id'], ['plan_files', 'goal_id::text || id']] as const) for (const r of await q(`select user_id, ${id} as ref, mime, data from ${table} where key is null and data is not null limit ${most}`)) {
    const { key } = await keepBytes(r.user_id, r.data, r.mime), back = await get(key!); if (!back || Buffer.compare(Buffer.from(back), Buffer.from(r.data))) { await forgetKeys([key]); throw new Error('A file came back different from storage, so it stays in the database.'); }
    await q(`update ${table} set key = $2, data = null where ${id} = $1 and key is null`, [r.ref, key]); n++;
  }
  return n;
}
