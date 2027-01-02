import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
/** A small stand-in for a private bucket: it refuses unsigned requests, and it starts without the bucket. */
const box = new Map<string, Buffer>(); let bucket = false, spoil = false, down = false, server: Server; const made: string[] = [];
server = createServer(async (req, res) => {
  const body: Buffer[] = []; for await (const c of req) body.push(c as Buffer); const u = new URL(req.url!, 'http://x'), key = decodeURIComponent(u.pathname.slice('/proofos/'.length)), say = (code: number, text: string | Buffer = '') => { res.writeHead(code).end(text); };
  if (!/^AWS4-HMAC-SHA256 Credential=key-id\//.test(req.headers.authorization ?? '')) return say(403, '<Code>AccessDenied</Code>'); if (down) return say(400, '<Code>Broken</Code>');
  if (u.pathname === '/proofos') { if (req.method === 'PUT') { bucket = true; made.push('bucket'); return say(200); } const all = [...box.keys()].filter(k => k.startsWith(u.searchParams.get('prefix') ?? '')).sort(), from = Number(u.searchParams.get('continuation-token') ?? 0), part = all.slice(from, from + 2); return say(200, `<R>${part.map(k => `<Contents><Key>${k}</Key></Contents>`).join('')}${from + 2 < all.length ? `<NextContinuationToken>${from + 2}</NextContinuationToken>` : ''}</R>`); }
  if (!bucket) return say(404, '<Code>NoSuchBucket</Code>');
  if (req.method === 'PUT') { box.set(key, Buffer.concat(body)); return say(200); } if (req.method === 'DELETE') { box.delete(key); return say(204); }
  const f = box.get(key); return f ? say(200, spoil ? Buffer.concat([f, Buffer.from('x')]) : f) : say(404, '<Code>NoSuchKey</Code>');
}); await new Promise<void>(r => server.listen(0, '127.0.0.1', r));
Object.assign(process.env, { PROOFOS_DATA: 'memory://', DATABASE_URL: '', SIGNUP_CODE: '', NEON_AUTH_BASE_URL: '', SPACE_PER_PERSON_MB: '1', AWS_ENDPOINT_URL_S3: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, AWS_ACCESS_KEY_ID: 'key-id', AWS_SECRET_ACCESS_KEY: 'secret', AWS_REGION: 'ap-southeast-1' });
const { q, migrate } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), B = await import('../lib/plans.ts'), P = await import('../lib/plan.ts'), S = await import('../lib/study.ts'), W = await import('../lib/partner.ts'), K = await import('../lib/backup.ts'), { openFile, list, moveOut, forgetKeys } = await import('../lib/store.ts'), L = await import('../lib/limits.ts'), { daily } = await import('../lib/daily.ts'), { shift, today } = await import('../lib/dates.ts');
const T = today(), join = async (name: string) => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code: '', ip: name })))!.id as string, task = (o = {}) => ({ title: 'Solve 20 numericals', category: 'academics', priority: 0, est_minutes: 60, ...o });
const png = (n: number, size = 0) => { const head = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); return new Uint8Array(Buffer.concat([head, Buffer.from(String(n)), Buffer.alloc(size)])); }, photo = (n: number, size = 0) => ({ name: `${n}.png`, bytes: png(n, size), thumb: null });
let u: string, v: string; before(async () => { u = await join('one'); v = await join('two'); }); after(() => { server.close(); });

test('a photo lives in the bucket, only a pointer is in the database, and both go together', async () => {
  await O.addEvidence(u, { kind: 'image', category: 'academics', description: 'Solved pages' }, photo(1)); assert.deepEqual(made, ['bucket']); const [f] = await q('select id, key, data, size from files where user_id = $1', [u]); assert.equal(f.data, null); assert.ok(f.key.startsWith(`u/${u}/`)); assert.deepEqual(new Uint8Array(box.get(f.key)!), png(1));
  assert.deepEqual(new Uint8Array((await openFile(u, f.id))!.data), png(1)); assert.equal(await openFile(v, f.id), null); await assert.rejects(O.addEvidence(u, { kind: 'image', category: 'academics', description: 'Again' }, photo(1)), /already in the vault/); assert.equal(box.size, 1);
  await assert.rejects(O.addEvidence(u, { kind: 'image', description: 'No area' }, photo(2)), /Choose an area/); assert.equal(box.size, 1); // what was refused leaves nothing behind
  const [e] = await q('select id from evidence where user_id = $1', [u]); await O.removeEvidence(u, e.id); assert.equal(box.size, 0); assert.equal((await q('select 1 from files where user_id = $1', [u])).length, 0);
});
test('pictures on a goal board live there too', async () => {
  const g = await O.saveGoal(u, { level: 'year', category: 'business', title: 'A brand', done_definition: 'Ten orders paid', due_date: shift(T, 90) }) as unknown as string ?? (await q('select id from goals where user_id = $1', [u]))[0].id, id = (await q('select id from goals where user_id = $1', [u]))[0].id; void g;
  await B.savePicture(u, id, 'pic', png(3)); await B.savePicture(u, id, 'pic', png(3)); assert.equal(box.size, 1); assert.deepEqual(new Uint8Array((await B.loadPicture(u, id, 'pic'))!.data), png(3)); assert.equal(await B.loadPicture(v, id, 'pic'), undefined);
  await q(`update plan_files set created_at = now() - interval '2 days'`); await B.savePlan(u, id, { base: 0, background: '#fff', grid: false, elements: [] }); assert.equal(box.size, 0);
});
test('contents from before move over, and stay in the database if they come back different', async () => {
  await q(`insert into files (user_id, name, mime, size, sha256, data) values ($1,'old.png','image/png',3,'x',$2)`, [u, png(4)]); spoil = true; await assert.rejects(moveOut(), /came back different/); spoil = false; assert.equal((await q('select data is not null as there from files where user_id = $1', [u]))[0].there, true); assert.equal(box.size, 0);
  assert.equal(await moveOut(), 1); assert.equal(await moveOut(), 0); const [f] = await q('select id, data from files where user_id = $1', [u]); assert.equal(f.data, null); assert.deepEqual(new Uint8Array((await openFile(u, f.id))!.data), png(4));
});
test('one person cannot use up the space, the uploads or the changes of everyone', async () => {
  await O.addEvidence(v, { kind: 'image', category: 'academics', description: 'Large' }, photo(5, 700_000)); const n = box.size; await assert.rejects(O.addEvidence(v, { kind: 'image', category: 'academics', description: 'Too much' }, photo(6, 700_000)), /already fill the 1 MB/); assert.equal(box.size, n); assert.ok(await L.spaceUsed(v) > 700_000);
  await q('update usage set uploads = $2 where user_id = $1', [v, L.UPLOADS]); await assert.rejects(O.addEvidence(v, { kind: 'image', category: 'academics', description: 'One more' }, photo(7)), /files a day/); await q('insert into usage (user_id, day, changes) values ($1,$2,$3) on conflict (user_id, day) do update set changes = $3', [v, T, L.CHANGES - 1]); await L.countChange(v); await assert.rejects(L.countChange(v), /limit/); await L.countChange(u);
});
test('a backup holds every record and can be read back into an empty database', async () => {
  for (const [i, t] of [task({ done_definition: 'All "twenty" \\ solved, गणित' }), task({ title: 'Call 2 suppliers', category: 'business', priority: 1, scheduled_time: '17:00' })].entries()) await P.repeat(u, await O.saveTask(u, T, t), 127 - i); await O.commitDay(u, T); const [a] = await O.dayTasks(u, T); await O.completeTask(u, a.id); await S.bringBack(u, a.id); await O.addEvidence(u, { kind: 'image', task_id: a.id, description: 'Pages' }, photo(8)); await O.logDistraction(u, { kind: 'distraction', what: 'Phone', minutes: 20, date: T, avoided_task_id: a.id });
  const [r] = await S.dueRevisits(u, shift(T, 2)); await S.planRevisit(u, r.id, shift(T, 2)); await S.saveExam(u, { title: 'Physics', date: shift(T, 30) }); const link = await W.addPartner(u, { name: 'Sita', files: true, areas: ['academics'] }), [e] = await q('select id from evidence where user_id = $1', [u]); await W.answer((await W.byLink(link))!, { evidence: e.id, verdict: 'agree' }); await O.closeDay(u, T, { sleep_hours: 7.5, distracted: 'Phone' });
  const tables = (await q<{ t: string }>(`select table_name as t from information_schema.tables where table_schema = 'public'`)).map(x => x.t).sort(); assert.deepEqual(tables, [...K.TABLES, ...K.LEFT_OUT].sort(), 'every table is either in the backup or left out on purpose');
  const { PGlite } = await import('@electric-sql/pglite'), lite = await PGlite.create('memory://', { parsers: { 1082: (x: string) => x } }), db = { q: async (sql: string, p?: unknown[]) => (await lite.query(sql, p as never[])).rows, exec: (sql: string) => lite.exec(sql), tx: (fn: (q: unknown) => unknown) => lite.transaction(t => fn(async (sql: string, p?: unknown[]) => (await t.query(sql, p as never[])).rows) as Promise<unknown>) } as never as Parameters<typeof migrate>[0];
  await migrate(db); const zip = await K.dump(); assert.ok(await K.restore(db, zip) > 20); const plain = (rows: object[]) => rows.map(x => JSON.stringify(x)).sort();
  for (const t of K.TABLES) { const skip = ['data', 'thumb'], cut = (rows: Record<string, unknown>[]) => plain(rows.map(x => Object.fromEntries(Object.entries(x).filter(([k]) => !skip.includes(k))))); assert.deepEqual(cut(await db.q(`select * from ${t}`)), cut(await q(`select * from ${t}`)), t); }
  await assert.rejects(K.restore(db, zip), /Only an empty one/); await lite.close();
});
test('the daily work keeps a copy, drops old ones, and tries again what could not be removed', async () => {
  const days = Array.from({ length: 420 }, (_, i) => `backups/${shift('2027-01-15', -i)}.jsonl.gz`), left = days.filter(k => !K.expired(days, '2027-01-15').includes(k)).map(k => k.slice(8, 18)); assert.equal(left.length, 15 + 11); assert.ok(left.includes('2027-01-01') && left.includes('2026-02-01') && !left.includes('2025-12-01') && !left.includes('2026-12-31'));
  box.set('u/gone/1', Buffer.from('x')); down = true; await forgetKeys(['u/gone/1']); down = false; assert.equal((await q(`select ref from leftovers`))[0].ref, 'u/gone/1'); await daily(); assert.ok(!box.has('u/gone/1')); assert.equal((await q('select 1 from leftovers')).length, 0); assert.ok(box.has(`backups/${T}.jsonl.gz`));
});
test('deleting an account needs the password and leaves nothing of the person', async () => {
  const before = (await list(`u/${u}/`)).length; assert.ok(before > 0); await assert.rejects(A.deleteAccount(u, 'wrong password'), /not right/); assert.equal((await list(`u/${u}/`)).length, before); await A.deleteAccount(u, 'correct horse'); assert.equal((await list(`u/${u}/`)).length, 0); assert.ok((await list(`u/${v}/`)).length > 0);
  for (const { t } of await q<{ t: string }>(`select table_name as t from information_schema.columns where table_schema = 'public' and column_name = 'user_id'`)) assert.equal((await q(`select 1 from ${t} where user_id = $1`, [u])).length, 0, t); assert.equal((await q('select 1 from users where id = $1', [u])).length, 0); assert.ok((await q('select 1 from users where id = $1', [v])).length);
});
