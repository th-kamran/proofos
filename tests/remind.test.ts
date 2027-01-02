import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { createRequire } from 'node:module';
process.env.PROOFOS_DATA = 'memory://'; process.env.DATABASE_URL = ''; process.env.SIGNUP_CODE = ''; process.env.NEON_AUTH_BASE_URL = '';
const { getDb, q } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), R = await import('../lib/remind.ts'), { saveDevice, devices, dropDevice, push, publicKey, wire } = await import('../lib/push.ts'), P = await import('../lib/plan.ts'), S = await import('../lib/study.ts');
const { at, shift, today, weekday } = await import('../lib/dates.ts'), { generateRequestDetails } = await import('web-push');
const T = today(), N = shift(T, 1), b64 = (b: Buffer) => b.toString('base64url'), phone = () => { const k = createECDH('prime256v1'); k.generateKeys(); const auth = randomBytes(16); return { endpoint: `https://fcm.googleapis.com/fcm/send/${b64(randomBytes(12))}`, p256dh: b64(k.getPublicKey()), auth: b64(auth), k, secret: auth }; };
const join = async (name: string) => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code: '', ip: name })))!.id as string, task = (o = {}) => ({ title: 'Solve 20 numericals', category: 'academics', priority: 0, est_minutes: 60, ...o });
type Got = { to: string; title: string; body: string; url: string; tag: string }; const got: Got[] = [], real = wire.send; let answer: number | null = null;
before(() => { wire.send = (async (s: { endpoint: string }, p: string) => { if (answer) throw Object.assign(new Error('refused'), { statusCode: answer }); got.push({ to: s.endpoint, ...JSON.parse(p) }); return { statusCode: 201 }; }) as typeof wire.send; });
after(async () => { wire.send = real; });
const note = (uid: string, kind: 'plan' | 'review' | 'task', time: string, date = T, id?: string) => ({ uid, kind, date, time, ...(id && { task: id }) }), on = (time: string, date = T, late = 0) => new Date(+at(date, time) + late * 60_000), last = () => got.at(-1)!;

test('only the push services of browsers are accepted as an address', async () => {
  const u = await join('a'), good = phone(); await saveDevice(u, good); assert.equal(await devices(u), 1);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://localhost/x', 'https://169.254.169.254/x', 'https://evil.example/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.example/x', 'https://notfcm.googleapis.com/x', 'nonsense', '']) await assert.rejects(saveDevice(u, { ...good, endpoint }), /cannot receive/, endpoint);
  await saveDevice(u, { ...phone(), endpoint: 'https://wns2-sg2p.notify.windows.com/w/?token=abc' }); assert.equal(await devices(u), 2);
  const v = await join('b'); await dropDevice(v, good.endpoint); assert.equal(await devices(u), 2); await saveDevice(v, good); assert.deepEqual([await devices(u), await devices(v)], [1, 1]); // a shared phone belongs to whoever is signed in on it
});
test('what is sent can only be read by the device, and is signed by this app', async () => {
  const d = phone(), pub = await publicKey(), [{ value }] = await q<{ value: { publicKey: string; privateKey: string } }>(`select value from app_keys where name = 'push'`), r = generateRequestDetails({ endpoint: d.endpoint, keys: d }, '{"title":"Plan today"}', { vapidDetails: { subject: 'https://localhost', ...value }, TTL: 60 });
  const ece = createRequire(import.meta.url)('http_ece'); assert.equal(ece.decrypt(r.body, { version: 'aes128gcm', privateKey: d.k, authSecret: d.secret }).toString(), '{"title":"Plan today"}'); assert.ok(!r.body.includes('Plan'));
  const [, jwt] = /t=([^,]+)/.exec(String(r.headers.Authorization))!, [h, c, s] = jwt.split('.'), raw = Buffer.from(pub, 'base64url'), key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64(raw.subarray(1, 33)), y: b64(raw.subarray(33)) }, format: 'jwk' });
  assert.ok(verify('sha256', Buffer.from(`${h}.${c}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'))); assert.equal(JSON.parse(Buffer.from(c, 'base64url').toString()).aud, 'https://fcm.googleapis.com');
});
test('the morning reminder says what is waiting, once, and stays away when there is a plan', async () => {
  const u = await join('c'); await saveDevice(u, phone()); await q('update users set seen_on = $2 where id = $1', [u, T]); await assert.rejects(R.saveReminder(u, 'plan', '25:00'), /Choose a time/); await R.saveReminder(u, 'plan', '07:00'); await q('update reminders set sent_on = null where user_id = $1', [u]);
  assert.equal(await R.deliver(note(u, 'plan', '06:30'), on('06:30')), 'changed'); assert.equal(await R.deliver(note(u, 'plan', '07:00'), on('07:00', T, 90)), 'late'); assert.equal(await R.deliver(note(u, 'plan', '07:00'), on('07:00')), 'sent');
  assert.deepEqual([last().title, last().body, last().url], ['Plan today', 'One line for each task.', '/?plan=today']); assert.equal(await R.deliver(note(u, 'plan', '07:00'), on('07:00', T, 1)), 'changed'); // delivered twice, shown once
  await S.saveExam(u, { title: 'Physics', date: shift(N, 12) }); await O.saveTask(u, N, task()); assert.equal(await R.deliver(note(u, 'plan', '07:00', N), on('07:00', N)), 'sent'); assert.equal(last().body, '1 task is in the draft already. Physics in 12 days.');
  await O.commitDay(u, N); await q('update reminders set sent_on = null where user_id = $1', [u]); assert.equal(await R.deliver(note(u, 'plan', '07:00', N), on('07:00', N)), 'nothing to say');
  const w = shift(T, 2); await q('update reminders set sent_on = null where user_id = $1', [u]); await P.saveDaysOff(u, [weekday(w)]); assert.equal(await R.deliver(note(u, 'plan', '07:00', w), on('07:00', w)), 'nothing to say'); // a day off is a day off
  await R.saveReminder(u, 'plan', ''); assert.deepEqual(await R.reminders(u), {}); assert.equal(await R.deliver(note(u, 'plan', '07:00', shift(T, 3)), on('07:00', shift(T, 3))), 'changed');
});
test('the evening reminder counts what is verified, and asks for a plan when there was none', async () => {
  const u = await join('d'); await saveDevice(u, phone()); await R.saveReminder(u, 'review', '21:00'); await q('update reminders set sent_on = null where user_id = $1', [u]); const fresh = () => q('update reminders set sent_on = null where user_id = $1', [u]);
  assert.equal(await R.deliver(note(u, 'review', '21:00'), on('21:00')), 'sent'); assert.deepEqual([last().title, last().body], ['Plan tomorrow', 'Nothing was planned today. One line is enough for tomorrow.']); await fresh();
  await O.saveTask(u, T, task()); await O.saveTask(u, T, task({ title: 'Call the supplier', category: 'business', priority: 1 })); await O.commitDay(u, T); const [a] = await O.dayTasks(u, T); await O.completeTask(u, a.id);
  assert.equal(await R.deliver(note(u, 'review', '21:00'), on('21:00')), 'sent'); assert.deepEqual([last().title, last().body, last().url], ['Close today', '0 of 2 tasks verified. 1 still needs proof.', `/missions/review?date=${T}`]); await fresh();
  await q('update reminders set time = \'00:30\' where user_id = $1', [u]); assert.equal(await R.deliver(note(u, 'review', '00:30', N), on('00:30', N)), 'sent'); assert.match(last().title, /^Close \w+day$/); await fresh(); // after midnight it is about the day before
  await O.closeDay(u, T, {}); assert.equal(await R.deliver(note(u, 'review', '00:30', N), on('00:30', N)), 'nothing to say');
});
test('a task with a start time rings once, unless it was started, moved or finished', async () => {
  const u = await join('e'); await saveDevice(u, phone()); await R.saveReminder(u, 'task', 'on'); for (const [title, scheduled_time] of [['Solve 20 numericals', '16:00'], ['Write 1 page', '17:00']]) await O.saveTask(u, T, task({ title, scheduled_time, priority: title.startsWith('S') ? 0 : 1, cue: 'At my desk' })); const [a, b] = await O.dayTasks(u, T);
  assert.equal(await R.deliver(note(u, 'task', '16:00', T, a.id), on('16:00')), 'changed'); await O.commitDay(u, T); assert.equal(await R.deliver(note(u, 'task', '15:00', T, a.id), on('15:00')), 'changed'); assert.equal(await R.deliver(note(u, 'task', '16:00', T, a.id), on('16:00')), 'sent');
  assert.deepEqual([last().title, last().body, last().url], ['Solve 20 numericals', '1\u00a0h, planned for now. At my desk.', `/missions?task=${a.id}`]); assert.equal(await R.deliver(note(u, 'task', '16:00', T, a.id), on('16:00')), 'changed'); await O.startTask(u, b.id); assert.equal(await R.deliver(note(u, 'task', '17:00', T, b.id), on('17:00')), 'changed');
});
test('a device that is gone is forgotten, and a push service that is down is tried again', async () => {
  const u = await join('f'); await saveDevice(u, phone()); await R.saveReminder(u, 'plan', '07:00'); await q('update reminders set sent_on = null where user_id = $1', [u]); answer = 503; await assert.rejects(R.deliver(note(u, 'plan', '07:00'), on('07:00')), /refused/); answer = null;
  assert.equal(await R.deliver(note(u, 'plan', '07:00'), on('07:00', T, 2)), 'sent'); answer = 410; assert.equal(await push(u, { title: 'x', body: '', url: '/', tag: 'x' }), 0); answer = null; assert.equal(await devices(u), 0);
});
test('after a week without a visit the last reminder says so, and then it is quiet', async () => {
  const u = await join('g'); await saveDevice(u, phone()); await R.saveReminder(u, 'plan', '07:00'); await q('update reminders set sent_on = null where user_id = $1', [u]); await q('update users set seen_on = $2 where id = $1', [u, shift(T, -7)]);
  assert.equal(await R.deliver(note(u, 'plan', '07:00'), on('07:00')), 'sent'); assert.match(last().body, /^You have not opened ProofOS for 7 days, so this is the last reminder\./); void getDb;
});
