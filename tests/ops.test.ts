import test, { before } from 'node:test';
import assert from 'node:assert/strict';
// Tests never touch DATABASE_URL. To run them on a real server, point TEST_DATABASE_URL at an empty, migrated database.
process.env.PROOFOS_DATA = 'memory://'; delete process.env.DATABASE_URL;
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { q } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), Q = await import('../lib/queries.ts');
const { today, shift } = await import('../lib/dates.ts'), { isPublicIp, isSignIn, parseLink } = await import('../lib/linkcheck.ts');

const T = today();
const task = (o = {}) => ({ title: 'Units and dimensions', done_definition: 'Solve 20 numericals and list mistakes', category: 'academics', priority: 0, est_minutes: 60, is_main: true, ...o });
const review = { sleep_hours: 8, distracted: 'Nothing', achievement: 'Finished the set', change: 'Start earlier', unfinished: 'Ran out of time' };
const png = (n: number) => ({ name: 'a.png', bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, n]) });
let a: string, b: string, c: string;
const join = async (name: string, code = '', ip = '0') => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code, ip })))!.id;
before(async () => {
  delete process.env.SIGNUP_CODE;
  a = await join('A'); b = await join('b'); await assert.rejects(join('B'), /already exists/); // anyone can create an account of their own, once per email
  process.env.SIGNUP_CODE = 'letmein';
  await assert.rejects(join('c'), /sign-up code/); c = await join('c', 'letmein');
});
test('without a sign-up code, one address cannot create accounts without end', async () => {
  delete process.env.SIGNUP_CODE;
  try { for (let i = 0; i < 8; i++) await join(`many${i}`, '', '8'); await assert.rejects(join('many8', '', '8'), /Too many/); await join('neighbour', '', '7'); }
  finally { process.env.SIGNUP_CODE = 'letmein'; }
});
test('a sign-up code cannot be guessed', async () => {
  for (let i = 0; i < 8; i++) await assert.rejects(join('d', 'guess', '9'), /not right/);
  await assert.rejects(join('d', 'letmein', '9'), /Too many/); await assert.rejects(join('a', 'letmein'), /already exists/);
});

test('login: right, wrong, locked out, signed out', async () => {
  const tok = await A.signIn({ email: 'a@TEST.dev', password: 'correct horse', ip: '1' }); assert.ok(await A.userForToken(tok));
  await A.signOut(tok); assert.equal(await A.userForToken(tok), null);
  for (let i = 0; i < 8; i++) await assert.rejects(A.signIn({ email: 'a@test.dev', password: 'nope', ip: '2' }), /do not match/);
  await assert.rejects(A.signIn({ email: 'a@test.dev', password: 'correct horse', ip: '2' }), /Too many/);
  await A.signIn({ email: 'a@test.dev', password: 'correct horse', ip: '3' });
});
test('a full day: plan, lock, work, prove, close, frozen', async () => {
  await assert.rejects(O.saveTask(a, T, task({ title: 'Study physics', done_definition: '' })), /hard to prove/);
  const id = await O.saveTask(a, T, task());
  await assert.rejects(O.startTask(a, id), /Lock/);
  await O.savePlan(a, T, { outcomes: ['Chapter 1 done', '', ''], commitments: '' });
  const two = await O.saveTask(a, T, task({ title: 'Call one supplier', category: 'business', priority: 1, is_main: false }));
  await O.commitDay(a, T);
  await assert.rejects(O.deleteTask(a, id), /locked/); await assert.rejects(O.saveTask(a, T, task(), id), /locked/);
  const late = await O.saveTask(a, T, task({ title: 'Extra', priority: 2 }));
  let ts = await O.dayTasks(a, T); assert.ok(ts.find(x => x.id === late)!.late); assert.equal(ts.filter(x => x.is_main).length, 1);
  await O.startTask(a, id); await O.startTask(a, two);
  assert.equal((await O.dayTasks(a, T)).filter(x => x.running_since).length, 1);
  await O.completeTask(a, id); assert.equal((await O.dayTasks(a, T)).find(x => x.id === id)!.level, 'none');
  const e = await O.addEvidence(a, { kind: 'image', task_id: id, description: 'Solved questions' }, png(1)); assert.match(e.code, /^EV-\d{4}-0001$/);
  await assert.rejects(O.addEvidence(a, { kind: 'image', task_id: two, description: 'Same photo again' }, png(1)), /already in the vault/);
  await assert.rejects(O.addEvidence(a, { kind: 'image', task_id: id, description: 'A script' }, { name: 'x.png', bytes: new TextEncoder().encode('<svg onload=1>') }), /JPEG/);
  const words = 'Resolving a vector means splitting it into parts along two axes, using sine and cosine of the angle.';
  await O.addEvidence(a, { kind: 'text', task_id: id, description: 'Summary in my words', body: words }); await assert.rejects(O.addEvidence(a, { kind: 'text', task_id: two, description: 'Same words again', body: words }), /exact text is already/);
  const s = await O.closeDay(a, T, review); assert.equal(s.outcome, 'partial');
  await assert.rejects(O.completeTask(a, two), /closed/); await assert.rejects(O.closeDay(a, T, review), /already closed/);
  const after = await O.addEvidence(a, { kind: 'manual', task_id: two, description: 'Called later', body: 'Called them at night' }); assert.ok(after.after);
  assert.equal((await O.dayTasks(a, T)).find(x => x.id === two)!.level, 'none');
  await O.saveSettings(a, { name: 'A', capacity: 300, priority: 100, academics: 0, business: 0, maintenance: 0, evidence: 0, planning: 0 });
  assert.equal((await q('select score from days where user_id=$1 and date=$2', [a, T]))[0].score.total, s.total);
  const [ev] = await q('select id from evidence where user_id=$1 and code=$2', [a, e.code]); await assert.rejects(O.removeEvidence(a, ev.id), /stays in the record/);
});
test('one person cannot reach another person\'s data', async () => {
  const [t] = await q('select id from tasks where user_id=$1 limit 1', [a]), [e] = await q('select id from evidence where user_id=$1 limit 1', [a]);
  for (const f of [() => O.completeTask(b, t.id), () => O.startTask(b, t.id), () => O.deleteTask(b, t.id), () => O.carryTask(b, t.id, T), () => O.removeEvidence(b, e.id), () => O.addEvidence(b, { kind: 'manual', task_id: t.id, description: 'Not mine', body: 'Not mine at all' }), () => O.logDistraction(b, { kind: 'distraction', what: 'Videos', minutes: 5, date: T, avoided_task_id: t.id })]) await assert.rejects(f);
  const g = await O.saveGoal(a, { level: 'year', category: 'academics', title: 'Top 10', done_definition: 'Rank 10 or better', due_date: '2027-12-31', metric_name: 'Rank', metric_start: 224, metric_target: 10 });
  await assert.rejects(O.saveGoal(b, { level: 'month', parent_id: g, category: 'academics', title: 'Sneaky', done_definition: 'Attach to A goal', due_date: '2027-01-31' }));
  await assert.rejects(O.updateGoalMetric(b, g, { value: 1, date: T })); await assert.rejects(O.saveTask(b, T, task({ goal_id: g })), /goal/);
  await assert.rejects(q('insert into evidence (user_id, code, task_id, date, category, kind, description, status) values ($1,$2,$3,$4,$5,$6,$7,$8)', [b, 'X', t.id, T, 'academics', 'text', 'x', 'attached']), /foreign key/);
});
test('daily limits force a choice', async () => {
  const d = shift(T, 2); await O.saveTask(b, d, task()); await O.saveTask(b, d, task({ is_main: false })); await assert.rejects(O.saveTask(b, d, task()), /limit/);
  await assert.rejects(O.saveTask(b, shift(T, -1), task()), /next seven/);
});
test('forgotten days are scored as they stand, and unfinished work can move once', async () => {
  const d = shift(T, -3);
  await q('insert into days (user_id, date, committed_at, outcomes) values ($1,$2,now(),$3)', [b, d, '["x"]']);
  const [o] = await q(`insert into tasks (user_id, date, category, priority, title, done_definition, est_minutes, is_main) values ($1,$2,'business',0,'Post one ad','Ad is live with a link',30,true) returning id`, [b, d]);
  await q(`insert into time_entries (user_id, task_id, started_at) values ($1,$2, now() - interval '3 days')`, [b, o.id]);
  await O.closeForgotten(b);
  const [day] = await q('select * from days where user_id=$1 and date=$2', [b, d]); assert.ok(day.auto_closed); assert.equal(day.outcome, 'missed');
  assert.equal((await O.dayTasks(b, d))[0].minutes, 0);
  await O.logDistraction(b, { kind: 'distraction', what: 'Reels', minutes: 30, date: d }); const [slip] = await q('select id from distractions where user_id = $1', [b]);
  await assert.rejects(O.removeDistraction(a, slip.id)); await q(`update distractions set created_at = now() - interval '2 hours' where id = $1`, [slip.id]);
  await assert.rejects(O.removeDistraction(b, slip.id), /stays in the record/); await q('update distractions set date = $2 where id = $1', [slip.id, T]); await O.removeDistraction(b, slip.id);
  await O.carryTask(b, o.id, T); assert.equal((await O.dayTasks(b, T))[0].carried, 1); await assert.rejects(O.carryTask(b, o.id, T), /already planned/);
});
test('only the latest attempt is offered again, and routines repeat instead of carrying over', async () => {
  const add = (back: number, title: string, category: string, status: string, routine = false) => q(`insert into tasks (user_id, date, category, priority, title, done_definition, est_minutes, status, self_report_ok) values ($1,$2,$3,2,$4,'Done the way it was written',20,$5,$6) returning id`, [c, shift(T, -back), category, title, status, routine]);
  for (const back of [1, 2, 3, 4]) await q('insert into days (user_id, date) values ($1,$2)', [c, shift(T, -back)]);
  await add(4, 'Post a listing', 'business', 'planned'); const [latest] = await add(2, 'post a listing', 'business', 'planned');
  await add(3, 'Solve paper one', 'academics', 'planned'); await add(1, 'Solve paper one', 'academics', 'completed');
  const [routine] = await add(1, 'Clean desk', 'discipline', 'planned', true);
  assert.deepEqual((await Q.unfinished(c, T)).map(t => t.id), [latest.id]);
  assert.deepEqual((await Q.repeatable(c, T)).map(t => t.title), ['Solve paper one', 'Clean desk']);
  await assert.rejects(O.repeatTask(a, routine.id, T), /cannot be repeated/);
  await O.repeatTask(c, routine.id, T); const [copy] = await O.dayTasks(c, T); assert.equal(copy.title, 'Clean desk'); assert.equal(copy.carried, 0); assert.equal(copy.self_report_ok, true);
  assert.deepEqual((await Q.repeatable(c, T)).map(t => t.title), ['Solve paper one']);
  await O.letGo(c, latest.id, 'Not worth the time now'); assert.equal((await Q.unfinished(c, T)).length, 0);
  assert.equal((await O.dayTasks(c, shift(T, -2))).length, 1);
});
test('a timer survives midnight, but one left on for hours counts as zero', async () => {
  const d = shift(T, -1);
  await q('insert into days (user_id, date, committed_at, outcomes) values ($1,$2,now(),$3)', [b, d, '["x"]']);
  const add = async (title: string, ago: string) => { const [o] = await q(`insert into tasks (user_id, date, category, priority, title, done_definition, est_minutes) values ($1,$2,'academics',1,$3,'Ten problems solved on paper',60) returning id`, [b, d, title]); await q('insert into time_entries (user_id, task_id, started_at) values ($1,$2, now() - $3::interval)', [b, o.id, ago]); return o.id as string; };
  const night = await add('Late study', '2 hours'); await O.closeForgotten(b);
  assert.equal((await O.runningTask(b))!.id, night); await O.pauseTask(b, night);
  const get = async (id: string) => (await O.dayTasks(b, d)).find(x => x.id === id)!;
  assert.equal(Math.round((await get(night)).minutes), 120); assert.equal(await O.runningTask(b), undefined);
  const left = await add('Left running', '6 hours'); await O.closeForgotten(b);
  const t = await get(left); assert.equal(t.minutes, 0); assert.ok(t.timer_forgotten); assert.ok(!t.running_since);
});
test('proving a task also finishes it, but only on a locked, open day', async () => {
  const u = await join('prover', 'letmein', '21'), words = (x: string) => `${x}: what I solved and understood today. `.repeat(4), prove = (task_id: string, x: string) => O.addEvidence(u, { kind: 'text', task_id, description: 'Worked solutions', body: words(x), complete: '1' }, null);
  const one = await O.saveTask(u, T, task({ cue: 'After dinner, at my desk' })), two = await O.saveTask(u, T, task({ title: 'Second set', is_main: false }));
  await prove(one, 'early'); assert.equal((await O.dayTasks(u, T)).find(t => t.id === one)!.status, 'planned'); // a draft is not a commitment yet
  await O.savePlan(u, T, { outcomes: ['Both sets done'], commitments: '' }); await O.commitDay(u, T); await O.startTask(u, two); await prove(two, 'now');
  const t = (await O.dayTasks(u, T)).find(t => t.id === two)!; assert.deepEqual([t.status, t.level, t.running_since], ['completed', 'attached', null]);
  assert.equal((await O.dayTasks(u, T)).find(t => t.id === one)!.cue, 'After dinner, at my desk');
  assert.equal((await Q.dayEntries(u, T)).length, 0); await q(`update time_entries set started_at = started_at - interval '5 minutes' where user_id = $1`, [u]); assert.equal((await Q.dayEntries(u, T)).length, 1); // a start taken back within a minute is not shown assert.equal((await Q.dayProofs(u, T)).length, 2);
});
test('search finds only your own tasks, goals and evidence, and treats % and _ as plain letters', async () => {
  const u = await join('finder', 'letmein', '22'); await O.saveTask(u, T, task({ title: 'Finish 100% of the optics set' })); await O.saveTask(b, T, task({ title: 'Someone else studies optics', priority: 2, is_main: false })).catch(() => {});
  assert.deepEqual((await Q.findAnything(u, 'OPTICS')).tasks.map(t => t.title), ['Finish 100% of the optics set']);
  assert.equal((await Q.findAnything(u, '100%')).tasks.length, 1); assert.equal((await Q.findAnything(u, '1_0')).tasks.length, 0); assert.equal((await Q.findAnything(u, '%')).evidence.length, 0);
  assert.equal((await Q.weekDays(u, shift(T, -3), shift(T, 3))).find(d => d.date === T)!.tasks, 1);
});
test('link checks refuse private addresses', () => {
  for (const ip of ['127.0.0.1', '10.1.1.1', '169.254.169.254', '192.168.0.1', '::1', 'fd00::1', '::ffff:10.0.0.1', '2002:7f00:1::']) assert.ok(!isPublicIp(ip), ip);
  assert.ok(isPublicIp('140.82.112.3')); assert.equal(parseLink('javascript:alert(1)'), null); assert.equal(parseLink('https://a:b@x.com'), null); assert.equal(parseLink('http://192.168.0.1/admin'), null); assert.equal(parseLink('http://[::1.2.3.4]/'), null); assert.ok(parseLink('https://github.com/a/b'));
  for (const s of ['https://accounts.google.com/v3/signin/identifier', 'https://www.instagram.com/accounts/login/?next=x', 'https://example.com/log-in']) assert.ok(isSignIn(new URL(s)), s);
  for (const s of ['https://zeyks.com/products/shirt', 'https://github.com/a/b', 'https://example.com/blog/authentic-design']) assert.ok(!isSignIn(new URL(s)), s);
});
