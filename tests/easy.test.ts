import test, { before } from 'node:test';
import assert from 'node:assert/strict';
process.env.PROOFOS_DATA = 'memory://'; process.env.DATABASE_URL = ''; process.env.SIGNUP_CODE = ''; process.env.NEON_AUTH_BASE_URL = '';
const { q } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), P = await import('../lib/plan.ts'), S = await import('../lib/study.ts');
const { today, shift, weekday } = await import('../lib/dates.ts'), { areaOf, goalOf, isVague } = await import('../lib/words.ts'), { fromBS, niceBS, toBS } = await import('../lib/bs.ts'), { consistency } = await import('../lib/consistency.ts'), { findPatterns } = await import('../lib/insights.ts'), Q = await import('../lib/queries.ts');
const T = today(), N = shift(T, 1), task = (o = {}) => ({ title: 'Solve 20 numericals', category: 'academics', priority: 0, est_minutes: 60, ...o }), day = (uid: string, d = T) => O.dayTasks(uid, d); let u: string, v: string;
const join = async (name: string) => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code: '', ip: name })))!.id as string;
before(async () => { u = await join('one'); v = await join('two'); });

test('a title says enough by itself, unless nobody could tell when it is finished', () => {
  for (const [t, a] of [['Solve 20 numericals on vectors', 'academics'], ['Message two customers', 'business'], ['Post the hoodie sample photos', 'business'], ['Workout: push day', 'health'], ['No phone before school', 'discipline'], ['Write the English essay draft', 'academics'], ['Exercise 4.2', 'academics'], ['Something else', null]] as const) assert.equal(areaOf(t), a, t);
  for (const t of ['Study physics', 'Work on the brand', 'Physics', 'revise notes', 'Read biology', 'Prepare for the test', 'Study for the exam', 'Continue the essay']) assert.ok(isVague(t, 'academics'), t); for (const t of ['Solve 20 numericals', 'Read the whole chapter', 'Read the next chapter', 'Do homework', 'Revise the vectors chapter', 'Write the essay draft', 'Call the supplier', 'Revise 3 chapters']) assert.ok(!isVague(t, 'academics'), t); assert.ok(!isVague('Rest', 'health'));
  const goals = [{ label: 'Quarter: Win the first paying Zeyks customers', id: 1 }, { label: 'Year: Reach the top 10', id: 2 }]; assert.equal(goalOf('Write the zeyks offer', goals)?.id, 1); assert.equal(goalOf('Win at football', goals), undefined);
});
test('one line is a plan: no outcome, no main mission and no definition have to be written first', async () => {
  await O.saveTask(u, T, task()); await O.saveTask(u, T, task({ title: 'Workout', category: 'health', priority: 1, est_minutes: 40, self_report_ok: 'on' }));
  await assert.rejects(O.saveTask(u, T, task({ title: 'Study physics', priority: 1 })), /hard to prove/); await O.saveTask(u, T, task({ title: 'Study physics', priority: 1, done_definition: 'Two pages of notes' }));
  await O.commitDay(u, T); const ts = await day(u); assert.deepEqual(ts.map(t => [t.title, t.is_main, t.done_definition]), [['Solve 20 numericals', true, ''], ['Workout', false, ''], ['Study physics', false, 'Two pages of notes']]);
});
test('a locked plan can be taken back for ten minutes, but not once work has started', async () => {
  assert.ok(await P.canUnlock(u, T)); await P.unlockDay(u, T); await O.saveTask(u, T, task({ title: 'Call the supplier', category: 'business', priority: 1 })); await O.commitDay(u, T);
  await q(`update days set committed_at = now() - interval '11 minutes' where user_id = $1 and date = $2`, [u, T]); await assert.rejects(P.unlockDay(u, T), /10 minutes/);
  await q(`update days set committed_at = now() where user_id = $1 and date = $2`, [u, T]); await O.startTask(u, (await day(u))[0].id); assert.ok(!await P.canUnlock(u, T)); await assert.rejects(P.unlockDay(u, T), /nothing was started/); await assert.rejects(P.unlockDay(v, T), /10 minutes/);
});
test('a repeating task is in the draft by itself, once, on its days', async () => {
  const id = await O.saveTask(v, T, task({ title: 'Workout', category: 'health', priority: 1, est_minutes: 40, self_report_ok: 'on' })), on = 1 << weekday(N);
  await P.repeat(v, id, on | 1 << weekday(T)); await P.fillDraft(v, N); await P.fillDraft(v, N); let t = await day(v, N); assert.deepEqual([t.length, t[0].title, t[0].est_minutes, t[0].self_report_ok], [1, 'Workout', 40, true]);
  await O.deleteTask(v, t[0].id); await P.fillDraft(v, N); assert.equal((await day(v, N)).length, 0); // what you take out stays out
  const far = shift(T, 2); await P.fillDraft(v, far); assert.equal((await day(v, far)).length, 0); await P.repeat(v, id, 0); assert.equal((await P.routines(v)).length, 0); await assert.rejects(P.repeat(u, id, 127), /could not be found/);
});
test('the last plan, leftovers and tests from memory come back with one tap', async () => {
  const old = shift(T, -2); await q('insert into days (user_id, date, committed_at, closed_at, outcome) values ($1,$2,now(),now(),\'partial\')', [v, old]);
  await q(`insert into tasks (user_id, date, title, category, priority, est_minutes, status) values ($1,$2,'Derive 3 formulas','academics',1,30,'completed'),($1,$2,'Cost sheet for 1 hoodie','business',1,45,'planned')`, [v, old]);
  assert.equal((await P.lastPlan(v, N))!.n, 2); assert.equal(await P.samePlan(v, old, N), 2); assert.equal(await P.samePlan(v, old, N), 0); // never twice
  const [done, left] = (await q('select id, title from tasks where user_id = $1 and date = $2 order by title desc', [v, old])); await P.carry(v, left.id, shift(T, 3)); await assert.rejects(P.carry(v, left.id, shift(T, 3)), /already planned/); assert.equal((await day(v, shift(T, 3)))[0].carried, 1);
  await S.bringBack(v, done.id); await assert.rejects(S.bringBack(v, left.id), /study work/); assert.equal((await S.dueRevisits(v, N)).length, 0); const soon = shift(T, 2), [r] = await S.dueRevisits(v, soon); assert.equal(r.title, 'Derive 3 formulas');
  await S.planRevisit(v, r.id, soon); assert.equal((await S.dueRevisits(v, soon)).length, 0); const [x] = await day(v, soon); assert.match(x.title, /^Test yourself: Derive/);
  await q('update days set committed_at = now() where user_id = $1 and date = $2', [v, soon]); await q('update tasks set date = $3 where user_id = $1 and id = $2', [v, x.id, (await q('insert into days (user_id, date, committed_at) values ($1,$2,now()) on conflict (user_id, date) do update set committed_at = now() returning date', [v, T]))[0].date]);
  await O.completeTask(v, x.id); const next = async () => (await q('select step, due from revisits where user_id = $1', [v]))[0]; assert.deepEqual(await next(), { step: 1, due: shift(T, 7) }); await O.completeTask(v, x.id, false); assert.equal((await next()).step, 0);
  const more = await P.known(v, T); assert.ok(more.some(k => k.title === 'Workout') && !more.some(k => /^Test yourself/.test(k.title)));
});
test('the night review needs nothing written, and reasons stay with their task', async () => {
  assert.equal((await Q.unfinished(u, N)).length, 0); // today is still going on, so nothing is left over from it
  const id = (await day(u)).find(t => t.title === 'Workout')!.id; const s = await O.closeDay(u, T, { sleep_hours: '', reasons: JSON.stringify({ [id]: 'Too tired' }) }); assert.ok(s.total >= 0);
  const [d] = await q('select review, sleep_hours from days where user_id = $1 and date = $2', [u, T]); assert.equal(d.sleep_hours, null); assert.ok((await Q.unfinished(u, N)).some(t => t.title === 'Study physics')); assert.equal(d.review.unfinished, 'Workout: Too tired'); assert.equal((await day(u)).find(t => t.id === id)!.obstacles, 'Too tired');
});
test('days off are declared, shown, and neither count nor end a row', async () => {
  const w = await join('three'); await P.setRest(w, N, shift(T, 3), 'exam'); await assert.rejects(P.setRest(w, shift(T, -2), '', 'sick'), /next day/); await assert.rejects(P.setRest(w, T, shift(T, 90), 'holiday'), /60 days/); await assert.rejects(P.setRest(u, T, '', 'sick'), /locked plan/);
  assert.equal((await q('select count(*)::int as n from days where user_id = $1 and rest = \'exam\'', [w]))[0].n, 3); await O.saveTask(w, N, task()); assert.equal((await q('select rest from days where user_id = $1 and date = $2', [w, N]))[0].rest, null); // planning something ends the day off
  await P.saveDaysOff(w, ['6']); assert.deepEqual(P.daysOff((await q('select settings from users where id = $1', [w]))[0].settings), [6]); await assert.rejects(P.saveDaysOff(w, [0, 1, 2, 3]), /Three/);
  const row = (o: object) => ({ committed_at: 'x', outcome: 'victory', auto_closed: false, rest: null, total: 80, ...o }), now = '2027-03-10', of = (l: object[], off: number[] = []) => consistency(l as never, '2027', now, '2027-01-01', off);
  const rest = of([row({ date: '2027-03-05' }), row({ date: '2027-03-06' }), { date: '2027-03-07', rest: 'sick' }, row({ date: '2027-03-08' }), row({ date: '2027-03-09' })]); assert.deepEqual([rest.streak, rest.longest, rest.rests, rest.away], [4, 4, 1, 0]); assert.equal(rest.days.find(d => d.date === '2027-03-07')!.mark, 'rest');
  assert.equal(of([row({ date: '2027-03-05' }), row({ date: '2027-03-07' }), row({ date: '2027-03-08' }), row({ date: '2027-03-09' })], [6]).streak, 4); // 6 March 2027 is a Saturday
  assert.equal(of([row({ date: '2027-03-01' })]).away, 8); // eight days without a plan: time for a small start
});
test('exams take a date in either calendar', async () => {
  for (const [ad, y, m, d] of [['2026-04-27', 2083, 1, 14], ['2025-05-04', 2082, 1, 21], ['2027-04-14', 2084, 1, 1], ['2024-04-13', 2081, 1, 1]] as const) { assert.deepEqual(toBS(ad), { y, m, d }); assert.equal(fromBS({ y, m, d }), ad); } // dates from newspapers and school calendars
  assert.equal(niceBS('2027-01-02'), '18 Poush 2083'); assert.equal(fromBS({ y: 2084, m: 1, d: 33 }), null); for (let k = '2026-01-01'; k < '2031-01-01'; k = shift(k, 1)) assert.equal(fromBS(toBS(k)!), k);
  await S.saveExam(u, { title: 'Physics', calendar: 'bs', bs_y: '2090', bs_m: '1', bs_d: '5', expected: 'on' }); await assert.rejects(S.saveExam(u, { title: 'Maths', calendar: 'bs', bs_y: '2084', bs_m: '2', bs_d: '40' }), /does not exist/); await assert.rejects(S.saveExam(u, { title: 'Old', date: shift(T, -1) }), /still to come/);
  const [e] = await S.exams(u, T); assert.deepEqual([e.title, e.expected], ['Physics', true]); await S.deleteExam(v, e.id); assert.equal((await S.exams(u, T)).length, 1); await S.deleteExam(u, e.id); assert.equal((await S.exams(u, T)).length, 0);
});
test('one-tap answers of the review become patterns, once they are common enough', () => {
  const at = (i: number) => shift('2027-03-01', i), days = (n: number) => Array.from({ length: n }, (_, i) => ({ date: at(i), closed_at: 'x', committed_at: 'x', outcome: 'partial', review: { distracted: i % 2 ? 'Phone, Friends' : 'Phone' } })), left = (n: number) => Array.from({ length: n }, (_, i) => ({ date: at(i), title: 'A', category: 'academics', priority: 2, est_minutes: 30, minutes: 0, carried: 0, status: 'planned', obstacles: i ? 'Ran out of time, Too tired' : 'Forgot' }));
  const find = (n: number) => findPatterns({ days: days(n), tasks: left(n), committed: left(n), settled: left(n), topDistractions: [], distractions: [], sleep: null } as never, 360).map(f => `${f.title} ${f.fact}`);
  assert.deepEqual(find(2), []); const seen = find(5).join(' | '); assert.match(seen, /What stops you most often: ran out of time You gave this reason for 4 of 5 unfinished tasks\./); assert.match(seen, /What pulls you away most often: Phone You named it in 5 of 5 reviews\./);
});
