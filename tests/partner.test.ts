import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
process.env.PROOFOS_DATA = 'memory://'; process.env.DATABASE_URL = ''; process.env.SIGNUP_CODE = ''; process.env.NEON_AUTH_BASE_URL = '';
const { q } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), W = await import('../lib/partner.ts'), Q = await import('../lib/queries.ts'), { saveDevice, wire } = await import('../lib/push.ts'), { openFile } = await import('../lib/store.ts'), { shift, today } = await import('../lib/dates.ts');
const T = today(), join = async (name: string) => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code: '', ip: name })))!.id as string, task = (o = {}) => ({ title: 'Solve 20 numericals', category: 'academics', priority: 0, est_minutes: 60, ...o });
const png = (n: number) => { const head = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); return new Uint8Array(Buffer.concat([head, Buffer.from(String(n))])); };
let u: string, v: string, all: string, few: string, photo: string, math: string; const real = wire.send, rung: string[] = [];
before(async () => {
  wire.send = (async (_s: unknown, p: string) => { rung.push(JSON.parse(p).title); return { statusCode: 201 }; }) as typeof wire.send; u = await join('owner'); v = await join('other');
  for (const t of [task(), task({ title: 'Workout at 6', category: 'health', priority: 1, self_report_ok: 'on' }), task({ title: 'Call 2 suppliers', category: 'business', priority: 1 })]) await O.saveTask(u, T, t); await O.commitDay(u, T); const [a, b] = await O.dayTasks(u, T);
  await O.saveNotes(u, a.id, { notes: 'A private note', obstacles: 'Tired', minutes: '' } as never); await O.addEvidence(u, { kind: 'image', task_id: a.id, complete: '1', description: 'Twenty solved pages' }, { name: 'p.png', bytes: png(1), thumb: null }); await O.addEvidence(u, { kind: 'text', task_id: a.id, description: 'What I learned', body: 'The secret of vectors. '.repeat(6) }, null); await O.addEvidence(u, { kind: 'manual', task_id: b.id, complete: '1', description: 'Workout', body: 'Push-ups 3 x 12 and a run' }, null);
  const rows = await q('select id, kind, file_id from evidence where user_id = $1', [u]); photo = rows.find(r => r.kind === 'image')!.file_id; math = rows.find(r => r.kind === 'image')!.id;
  all = await W.addPartner(u, { name: 'Sita', files: true, areas: ['academics', 'business', 'health', 'discipline'] }); few = await W.addPartner(u, { name: 'Teacher', files: false, areas: ['academics'] });
});
after(() => { wire.send = real; });

test('a link shows one week of tasks and proof, and nothing else', async () => {
  const p = (await W.byLink(all))!, w = await W.weekOf(p), said = JSON.stringify(w); assert.equal(p.owner, 'owner'); assert.deepEqual(w.tasks.map(t => t.title).sort(), ['Call 2 suppliers', 'Solve 20 numericals', 'Workout at 6']); assert.equal(w.proofs.length, 3); assert.match(said, /The secret of vectors/);
  for (const hidden of ['A private note', 'Tired', '@test.dev', 'score', 'sleep', 'outcomes', 'token']) assert.ok(!said.includes(hidden), hidden); assert.ok((await W.partners(u))[0].seen_at);
});
test('fewer areas and no files mean exactly that, for the files themselves too', async () => {
  const p = (await W.byLink(few))!, w = await W.weekOf(p); assert.deepEqual(w.tasks.map(t => t.title), ['Solve 20 numericals']); assert.deepEqual(w.proofs.map(e => [e.kind, e.body]), [['image', ''], ['text', '']]); assert.equal(await W.sharedFile(p, photo), false);
  const s = (await W.byLink(all))!; assert.equal(await W.sharedFile(s, photo), true); assert.equal((await openFile(u, photo))!.mime, 'image/png'); assert.equal(await openFile(v, photo), null); assert.equal(await W.sharedFile(s, '00000000-0000-4000-8000-000000000000'), false);
});
test('only the last seven days are shared', async () => {
  const s = (await W.byLink(all))!; await q('update evidence set date = $2 where id = $1', [math, shift(T, -7)]); await q('update evidence set task_id = null where id = $1', [math]); assert.equal(await W.sharedFile(s, photo), false); await assert.rejects(W.answer(s, { evidence: math, verdict: 'agree' }), /not shared/); await q('update evidence set date = $2 where id = $1', [math, T]); assert.equal(await W.sharedFile(s, photo), true);
});
test('an answer reaches the owner once, can be changed, and never touches the level or the score', async () => {
  const s = (await W.byLink(all))!, t = (await W.byLink(few))!; await saveDevice(u, { endpoint: 'https://fcm.googleapis.com/fcm/send/x', p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) });
  await W.answer(s, { evidence: math, verdict: 'agree' }); assert.deepEqual(rung, []); await W.answer(s, { evidence: math, verdict: 'question', note: 'Where is question 14?' }); await W.answer(t, { evidence: math, verdict: 'agree', note: 'ignored' }); assert.deepEqual(rung, ['Sita has a question']);
  assert.deepEqual((await W.unread(u)).map(c => [c.name, c.verdict, c.note]), [['Sita', 'question', 'Where is question 14?'], ['Teacher', 'agree', '']]); await W.markRead(u); assert.equal((await W.unread(u)).length, 0); const e = (await Q.findEvidence(u, {})).rows.find(r => r.id === math)!; assert.equal(e.status, 'attached'); assert.equal(e.checks.length, 2);
  const workout = (await q('select id from evidence where user_id = $1 and kind = \'manual\'', [u]))[0].id; await assert.rejects(W.answer(t, { evidence: workout, verdict: 'agree' }), /not shared/); await assert.rejects(W.answer(s, { evidence: math, verdict: 'great' }));
});
test('a link can be replaced or taken back, by its owner only, and a guess opens nothing', async () => {
  const [a, b] = await W.partners(u); await assert.rejects(W.renewPartner(v, a.id), /not be found/); await W.dropPartner(v, a.id); assert.ok(await W.byLink(all)); const again = await W.renewPartner(u, a.id); assert.equal(await W.byLink(all), undefined); assert.ok(await W.byLink(again)); await W.dropPartner(u, b.id); assert.equal(await W.byLink(few), undefined);
  for (const guess of ['', 'x', 'a'.repeat(32), again + 'x', again.slice(1), "' or 1=1 --"]) assert.equal(await W.byLink(guess), undefined); assert.ok(!JSON.stringify(await q('select * from partners')).includes(again)); // the secret itself is not kept
  await W.addPartner(u, { name: 'Two', files: true, areas: ['business'] }); await W.addPartner(u, { name: 'Three', files: true, areas: ['business'] }); await assert.rejects(W.addPartner(u, { name: 'Four', files: true, areas: ['business'] }), /limit/); await assert.rejects(W.addPartner(v, { name: 'Nobody', files: true, areas: [] }), /at least one/);
});
