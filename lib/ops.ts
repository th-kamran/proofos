// Every change to the data goes through here. The first argument is always the signed-in user's id, and every query is limited to it.
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { q, tx, type Q, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { isDay, shift, today } from './dates.ts';
import { computeScore, DEFAULT_WEIGHTS, type ScoreTask, type Weights } from './score.ts';
import { IMAGE, MAX_FILE, sniff } from './files.ts';
import { LIMITS } from './labels.ts';
import { mayUpload } from './limits.ts';
import { checkLink, parseLink } from './linkcheck.ts';
import { moveRevisit } from './revisits.ts';
import { forgetKeys, keepBytes } from './store.ts';
import { isVague } from './words.ts';

export const text = (max: number, min = 0, msg?: string) => z.string().trim().min(min, msg).max(max, `Keep this under ${max} characters.`);
export const Id = z.uuid('That item could not be found.');
export const OptId = z.preprocess(v => v || null, Id.nullable());
export const Cat = z.enum(['academics', 'business', 'health', 'discipline'], 'Choose an area.');
export const Day = z.custom<string>(isDay, 'Choose a valid date.');
const Flag = z.preprocess(v => v === true || v === 'on' || v === 'true', z.boolean());
const Num = (min: number, max: number, msg: string) => z.coerce.number(msg).min(min, msg).max(max, msg);
const OptNum = z.preprocess(v => v === '' || v == null ? null : v, z.coerce.number('Enter a number.').nullable());

export { LIMITS };
export const weightsOf = (settings: Row): Weights => ({ ...DEFAULT_WEIGHTS, ...settings?.weights });
export const capacityOf = (settings: Row): number => settings?.capacity ?? 360;

export const TASKS = `select t.*, coalesce(ro.days, 0) as repeats, exists (select 1 from revisits rv where rv.user_id = t.user_id and rv.task_id = t.id and rv.ended_at is null) as back, coalesce(e.level, 'none') as level, coalesce(e.n, 0)::int as evidence_count,
    coalesce(m.minutes, 0)::float8 as minutes, coalesce(m.forgotten, false) as timer_forgotten, r.started_at as running_since
  from tasks t
  left join routines ro on ro.user_id = t.user_id and ro.id = t.routine_id and ro.ended_at is null
  left join lateral (select count(*) as n, case max(case status when 'independently_verifiable' then 3 when 'attached' then 2 else 1 end) when 3 then 'independently_verifiable' when 2 then 'attached' when 1 then 'self_reported' end as level
    from evidence where user_id = t.user_id and task_id = t.id and not after_close) e on true
  left join lateral (select sum(case when auto_stopped then 0 when manual_minutes is not null then manual_minutes else extract(epoch from coalesce(ended_at, now()) - started_at) / 60 end) as minutes, bool_or(auto_stopped) as forgotten from time_entries where user_id = t.user_id and task_id = t.id) m on true
  left join lateral (select started_at from time_entries where user_id = t.user_id and task_id = t.id and ended_at is null) r on true`;
const ORDER = ' order by t.is_main desc, t.priority, t.scheduled_time nulls last, t.created_at';
export const dayTasks = (uid: string, date: string, run: Q = q) => run(`${TASKS} where t.user_id = $1 and t.date = $2 and t.drop_reason is null${ORDER}`, [uid, date]);

export async function lockDay(t: Q, uid: string, date: string) {
  await t('insert into days (user_id, date) values ($1, $2) on conflict do nothing', [uid, date]);
  return (await t('select * from days where user_id = $1 and date = $2 for update', [uid, date]))[0];
}
/** The task and its day, locked, and only while that day can still change. */
async function openTask(t: Q, uid: string, id: unknown) {
  const [task] = await t('select * from tasks where user_id = $1 and id = $2', [uid, Id.parse(id)]);
  if (!task) throw new UserError('That task could not be found.');
  const day = await lockDay(t, uid, task.date);
  if (day.closed_at) throw new UserError('This day is closed, so its record cannot be changed.');
  return { task, day };
}

/* Planning */
const TaskInput = z.object({
  title: text(140, 3, 'Name the task.'), done_definition: text(600).optional().default(''),
  category: Cat, priority: Num(0, 2, 'Choose a priority.'), est_minutes: Num(5, 600, 'Estimate between 5 and 600 minutes.').pipe(z.number().int()),
  scheduled_time: z.preprocess(v => v || null, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid time.').nullable()),
  cue: text(120).optional().default(''), goal_id: OptId, is_main: Flag, self_report_ok: Flag,
  routine_id: OptId.optional(), revisit_id: OptId.optional(),
});

export async function saveTask(uid: string, date: unknown, input: unknown, id?: unknown) {
  const d = Day.parse(date), v = TaskInput.parse(input), now = today();
  if (d < now || d > shift(now, 7)) throw new UserError('Tasks can be planned for today or the next seven days.');
  // Academic and business work must be provable. Hygiene and similar routines can honestly be self-reported.
  if (v.category === 'academics' || v.category === 'business') v.self_report_ok = false;
  if (v.done_definition.toLowerCase() === v.title.toLowerCase()) v.done_definition = '';
  if (!v.done_definition && isVague(v.title, v.category)) throw new UserError(`“${v.title}” is hard to prove. Say what will be finished, for example “10 problems solved”.`);
  return tx(async t => {
    const day = await lockDay(t, uid, d);
    if (day.closed_at) throw new UserError('This day is closed, so its record cannot be changed.');
    if (id && day.committed_at) throw new UserError('The plan is locked. Finish this task or leave it unfinished; it cannot be reworded.');
    if (day.rest) await t('update days set rest = null where user_id = $1 and date = $2', [uid, d]); // planning something ends the day off
    if (v.goal_id && !(await t('select 1 from goals where user_id = $1 and id = $2', [uid, v.goal_id])).length) throw new UserError('That goal could not be found.');
    const [{ n }] = await t('select count(*)::int as n from tasks where user_id = $1 and date = $2 and priority = $3 and drop_reason is null and id is distinct from $4', [uid, d, v.priority, id ?? null]);
    if (n >= LIMITS[v.priority]) throw new UserError(`You already have ${n} ${['critical', 'important', 'optional'][v.priority]} tasks, the limit for one day. Lower the importance of something or leave it out.`);
    const late = !!day.committed_at;
    if (late) v.is_main = false;
    if (v.is_main) await t('update tasks set is_main = false where user_id = $1 and date = $2', [uid, d]);
    const vals = [v.title, v.done_definition, v.category, v.priority, v.est_minutes, v.scheduled_time, v.goal_id, v.is_main, v.self_report_ok, v.cue];
    if (id) {
      const r = await t(`update tasks set title=$4, done_definition=$5, category=$6, priority=$7, est_minutes=$8, scheduled_time=$9, goal_id=$10, is_main=$11, self_report_ok=$12, cue=$13 where user_id=$1 and date=$2 and id=$3 returning id`, [uid, d, Id.parse(id), ...vals]);
      if (!r.length) throw new UserError('That task could not be found.');
      return r[0].id as string;
    }
    return (await t(`insert into tasks (user_id, date, late, title, done_definition, category, priority, est_minutes, scheduled_time, goal_id, is_main, self_report_ok, cue, routine_id, revisit_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`, [uid, d, late, ...vals, v.routine_id ?? null, v.revisit_id ?? null]))[0].id as string;
  });
}
export const deleteTask = (uid: string, id: unknown) => tx(async t => {
  const { task, day } = await openTask(t, uid, id);
  if (day.committed_at) throw new UserError('The plan is locked. A commitment cannot be deleted after the fact.');
  await t('delete from tasks where user_id = $1 and id = $2', [uid, task.id]);
});
/** A new copy of an earlier task. A goal that has been closed since then is left out. */
export const copyTo = (uid: string, date: string, old: Record<string, unknown>) => saveTask(uid, date, { ...old, is_main: false, goal_id: old.goal_status === 'active' ? old.goal_id : null });
export const EARLIER = `select t.*, d.closed_at, g.status as goal_status from tasks t join days d on d.user_id = t.user_id and d.date = t.date left join goals g on g.id = t.goal_id where t.user_id = $1 and t.id = $2`;
/** Plans an earlier task again, for routines and work that comes back every day. */
export async function repeatTask(uid: string, id: unknown, date: unknown) {
  const d = Day.parse(date), [old] = await q(EARLIER, [uid, Id.parse(id)]);
  if (!old || old.date >= d) throw new UserError('That task cannot be repeated on this day.');
  await copyTo(uid, d, old);
}
/** Copies an unfinished task from an earlier day into an open plan and remembers how often it has moved. */
export async function carryTask(uid: string, id: unknown, date: unknown) {
  const d = Day.parse(date), [old] = await q(EARLIER, [uid, Id.parse(id)]);
  if (!old || old.status === 'completed' || old.date >= d) throw new UserError('That task cannot be moved.');
  if ((await q('select 1 from tasks where user_id = $1 and origin_id = $2', [uid, old.id])).length) throw new UserError('That task is already planned again.');
  const next = await copyTo(uid, d, old);
  await q('update tasks set origin_id = $3, carried = $4 where user_id = $1 and id = $2', [uid, next, old.id, old.carried + 1]);
}
/** Lets go of an unfinished task for good. The day it was missed keeps its record. */
export async function letGo(uid: string, id: unknown, reason: unknown = '') {
  const why = text(300).parse(reason ?? '') || 'Dropped';
  const r = await q(`insert into tasks (user_id, date, origin_id, carried, category, priority, title, done_definition, est_minutes, late, drop_reason)
    select user_id, date, id, carried, category, priority, title, done_definition, est_minutes, true, $3 from tasks where user_id = $1 and id = $2 and status = 'planned' and date < $4 and not exists (select 1 from tasks x where x.user_id = $1 and x.origin_id = $2) returning id`, [uid, Id.parse(id), why, today()]);
  if (!r.length) throw new UserError('That task cannot be let go.');
}
export async function savePlan(uid: string, date: unknown, input: { outcomes: unknown; commitments: unknown }) {
  const d = Day.parse(date), outcomes = z.array(text(200)).max(3).parse(input.outcomes).filter(Boolean), commitments = text(1000).parse(input.commitments ?? '');
  if (d < today() || d > shift(today(), 7)) throw new UserError('Plans can be written for today or the next seven days.');
  await tx(async t => {
    const day = await lockDay(t, uid, d);
    if (day.committed_at) throw new UserError('The plan is already locked.');
    await t('update days set outcomes = $3, commitments = $4 where user_id = $1 and date = $2', [uid, d, JSON.stringify(outcomes), commitments]);
  });
}
export const commitDay = (uid: string, date: unknown) => tx(async t => {
  const d = Day.parse(date);
  if (d !== today() && d !== shift(today(), 1)) throw new UserError('You can lock the plan for today or tomorrow.');
  const day = await lockDay(t, uid, d);
  if (day.committed_at) throw new UserError('The plan is already locked.');
  const tasks = await dayTasks(uid, d, t);
  if (!tasks.length) throw new UserError('Add a task first.');
  if (!tasks.some(x => x.is_main)) await t('update tasks set is_main = true where user_id = $1 and id = $2', [uid, tasks[0].id]); // without a choice, the most important one comes first
  await t('update days set committed_at = now(), rest = null where user_id = $1 and date = $2', [uid, d]);
});

/* Execution */
const stop = (t: Q, uid: string) => t('update time_entries set ended_at = now() where user_id = $1 and ended_at is null', [uid]);
export const startTask = (uid: string, id: unknown) => tx(async t => {
  const { task, day } = await openTask(t, uid, id);
  if (task.date !== today()) throw new UserError('Timers only run on today\'s tasks.');
  if (!day.committed_at) throw new UserError('Lock today\'s plan before you start.');
  if (task.status === 'completed') throw new UserError('This task is already complete.');
  await stop(t, uid); // one thing at a time
  await t('insert into time_entries (user_id, task_id) values ($1, $2)', [uid, task.id]);
});
export const pauseTask = (uid: string, id: unknown) => q('update time_entries set ended_at = now() where user_id = $1 and task_id = $2 and ended_at is null', [uid, Id.parse(id)]);
export const completeTask = (uid: string, id: unknown, done = true) => tx(async t => {
  const { task, day } = await openTask(t, uid, id);
  if (!day.committed_at) throw new UserError('Lock the plan before completing tasks.');
  if (task.date > today()) throw new UserError('That day has not started yet.');
  if (done) await t('update time_entries set ended_at = now() where user_id = $1 and task_id = $2 and ended_at is null', [uid, task.id]);
  await t(`update tasks set status = $3, completed_at = case when $3 = 'completed' then now() end where user_id = $1 and id = $2`, [uid, task.id, done ? 'completed' : 'planned']);
  if (done !== (task.status === 'completed')) await moveRevisit(t, uid, task.revisit_id, done);
});
export const saveNotes = (uid: string, id: unknown, input: { notes: unknown; obstacles: unknown; minutes: unknown }) => tx(async t => {
  const { task } = await openTask(t, uid, id), m = OptNum.pipe(z.number().int().min(1, 'Enter 1 to 600 minutes.').max(600, 'Enter 1 to 600 minutes.').nullable()).parse(input.minutes);
  await t('update tasks set notes = $3, obstacles = $4 where user_id = $1 and id = $2', [uid, task.id, text(2000).parse(input.notes ?? ''), text(1000).parse(input.obstacles ?? '')]);
  if (m) await t('insert into time_entries (user_id, task_id, ended_at, manual_minutes) values ($1, $2, now(), $3)', [uid, task.id, m]);
});

/* Evidence */
const EvidenceInput = z.object({ kind: z.enum(['text', 'image', 'document', 'link', 'manual']), task_id: OptId, category: Cat.optional(), description: text(300, 3, 'Say what this shows.'), body: text(20000).optional().default(''), url: z.string().max(2000).optional().default(''), complete: z.preprocess(v => v === '1' || v === true, z.boolean()) });
export type Upload = { name: string; bytes: Uint8Array; thumb?: Uint8Array | null };
export async function addEvidence(uid: string, input: unknown, file?: Upload | null) {
  const v = EvidenceInput.parse(input);
  let status = 'attached', note = '', url: string | null = null, mime = '';
  if (v.kind === 'manual') { status = 'self_reported'; note = 'Your own record, with nothing attached to back it up.'; if (v.body.length < 10) throw new UserError('Write what you did.'); }
  if (v.kind === 'text') { note = 'Your own written work or summary.'; if (v.body.length < 80) throw new UserError('Write at least 80 characters, enough to show the work or what you understood.'); }
  if (v.kind === 'link') {
    const u = parseLink(v.url); if (!u) throw new UserError('Enter a full link that starts with https://.');
    url = u.href; const c = await checkLink(u); if (c.dead) throw new UserError(c.note);
    note = c.note; status = c.ok ? 'independently_verifiable' : 'self_reported';
  }
  if (v.kind === 'image' || v.kind === 'document') {
    if (!file?.bytes.length) throw new UserError('Choose a file.');
    if (file.bytes.length > MAX_FILE) throw new UserError('Files can be up to 4 MB.');
    mime = sniff(file.bytes) ?? '';
    if (!mime) throw new UserError('That file type is not supported. Use a photo, PDF, Office document or text file.');
    if (v.kind === 'image' && !IMAGE.includes(mime)) throw new UserError('Use a JPEG, PNG or WebP image.');
    note = 'File stored as submitted. Nobody has checked its contents.';
    if (file.thumb && (v.kind !== 'image' || file.thumb.length > 80_000 || !IMAGE.includes(sniff(file.thumb) ?? ''))) file.thumb = null;
  }
  const sha = mime && file ? createHash('sha256').update(file.bytes).digest('hex') : '', twice = async (run: Q) => { const [dup] = await run('select e.code from files f join evidence e on e.user_id = f.user_id and e.file_id = f.id where f.user_id = $1 and f.sha256 = $2 limit 1', [uid, sha]); if (dup) throw new UserError(`This exact file is already in the vault as ${dup.code}. New work needs new evidence.`); };
  let kept: Awaited<ReturnType<typeof keepBytes>> | null = null; if (sha) { await twice(q); await mayUpload(uid, file!.bytes.length); kept = await keepBytes(uid, file!.bytes, mime); }
  return tx(async t => {
    let date = today(), category = v.category, after = false, finish = false, revisit: string | null = null;
    if (v.task_id) {
      const [task] = await t('select t.date, t.category, t.status, t.revisit_id, d.closed_at, d.committed_at from tasks t join days d on d.user_id = t.user_id and d.date = t.date where t.user_id = $1 and t.id = $2', [uid, v.task_id]);
      if (!task) throw new UserError('That task could not be found.');
      if (task.date > date) throw new UserError('That day has not started yet.');
      date = task.date; category = task.category; revisit = task.revisit_id; after = !!task.closed_at; finish = v.complete && !after && !!task.committed_at && task.status !== 'completed';
    }
    if (!category) throw new UserError('Choose an area.');
    if (v.kind === 'text') { const [same] = await t(`select code from evidence where user_id = $1 and kind = 'text' and md5(body) = md5($2) limit 1`, [uid, v.body]); if (same) throw new UserError(`This exact text is already in the vault as ${same.code}. New work needs new evidence.`); }
    let fileId: string | null = null;
    if (kept && file) {
      await twice(t);
      fileId = (await t('insert into files (user_id, name, mime, size, sha256, data, key, thumb) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id', [uid, file.name.replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(-120) || 'file', mime, file.bytes.length, sha, kept.data, kept.key, file.thumb ?? null]))[0].id;
    }
    const [{ evidence_seq }] = await t('update users set evidence_seq = evidence_seq + 1 where id = $1 returning evidence_seq', [uid]);
    const code = `EV-${date.slice(0, 4)}-${String(evidence_seq).padStart(4, '0')}`;
    await t('insert into evidence (user_id, code, task_id, date, category, kind, description, body, url, file_id, status, status_note, after_close) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)', [uid, code, v.task_id, date, category, v.kind, v.description, v.body, url, fileId, status, note, after]);
    if (finish) { // proving a task also finishes it
      await t('update time_entries set ended_at = now() where user_id = $1 and task_id = $2 and ended_at is null', [uid, v.task_id]);
      await t(`update tasks set status = 'completed', completed_at = now() where user_id = $1 and id = $2`, [uid, v.task_id]);
      await moveRevisit(t, uid, revisit, true);
    }
    return { code, after, unproven: v.kind === 'link' && status === 'self_reported' };
  }).catch(async e => { await forgetKeys([kept?.key]); throw e; });
}
export async function removeEvidence(uid: string, id: unknown) { await forgetKeys(await takeOut(uid, id)); }
const takeOut = (uid: string, id: unknown) => tx(async t => {
  const [e] = await t('select e.*, d.closed_at from evidence e left join tasks k on k.user_id = e.user_id and k.id = e.task_id left join days d on d.user_id = e.user_id and d.date = k.date where e.user_id = $1 and e.id = $2', [uid, Id.parse(id)]);
  if (!e) throw new UserError('That evidence could not be found.');
  if (e.closed_at && !e.after_close) throw new UserError('This evidence is part of a closed day, so it stays in the record.');
  await t('delete from evidence where user_id = $1 and id = $2', [uid, e.id]);
  return e.file_id ? (await t('delete from files where user_id = $1 and id = $2 returning key', [uid, e.file_id])).map(f => f.key as string | null) : [];
});

/* Closing a day */
const Review = z.object({
  sleep_hours: z.preprocess(v => v === '' || v == null ? null : v, Num(0, 16, 'Enter last night\'s sleep in hours, between 0 and 16.').nullable()), difficult: Flag,
  distracted: text(1000).optional().default(''), achievement: text(1000).optional().default(''), change: text(1000).optional().default(''),
  reasons: z.preprocess(v => typeof v === 'string' && v ? JSON.parse(v) : v ?? {}, z.record(Id, text(200))),
});
async function settle(t: Q, uid: string, date: string, extra: { review?: Row; sleep: number | null; difficult: boolean; auto: boolean }) {
  const [u] = await t('select settings from users where id = $1', [uid]);
  const s = computeScore(await dayTasks(uid, date, t) as unknown as ScoreTask[], extra.sleep, weightsOf(u.settings));
  await t('update days set closed_at = now(), auto_closed = $3, review = $4, sleep_hours = $5, difficult = $6, score = $7, outcome = $8 where user_id = $1 and date = $2', [uid, date, extra.auto, extra.review ? JSON.stringify(extra.review) : null, extra.sleep, extra.difficult, JSON.stringify(s), s.outcome]);
  return s;
}
export async function closeDay(uid: string, date: unknown, input: unknown) {
  const d = Day.parse(date), { sleep_hours, difficult, reasons, ...answers } = Review.parse(input);
  if (d !== today() && d !== shift(today(), -1)) throw new UserError('Only today or yesterday can be reviewed.');
  return tx(async t => {
    const day = await lockDay(t, uid, d);
    if (day.closed_at) throw new UserError('This day is already closed.');
    if (!day.committed_at) throw new UserError('This day never had a locked plan, so there is nothing to review.');
    const why: string[] = [];
    for (const x of await dayTasks(uid, d, t)) { const r = reasons[x.id]; if (!r || x.status === 'completed') continue; why.push(`${x.title}: ${r}`); if (!x.obstacles) await t('update tasks set obstacles = $3 where user_id = $1 and id = $2', [uid, x.id, r]); }
    const review = { ...answers, unfinished: why.join('\n') };
    await t('update time_entries set ended_at = now() where user_id = $1 and ended_at is null and task_id in (select id from tasks where user_id = $1 and date = $2)', [uid, d]);
    return settle(t, uid, d, { review, sleep: sleep_hours, difficult, auto: false });
  });
}
export const FORGOTTEN_HOURS = 5;
/** The task whose timer is running, on whatever day it belongs to: work can carry on past midnight. */
export const runningTask = async (uid: string): Promise<Row | undefined> => (await q(`${TASKS} where t.user_id = $1 and r.started_at is not null`, [uid]))[0];
/** Days nobody reviewed by the end of the next day are scored as they stand. A timer left on for five hours was forgotten: the real time is unknown, so it counts as zero and the task says so. */
export async function closeForgotten(uid: string) {
  await q('update time_entries set ended_at = now(), auto_stopped = true where user_id = $1 and ended_at is null and started_at < now() - make_interval(hours => $2::int)', [uid, FORGOTTEN_HOURS]);
  const old = await q('select date from days where user_id = $1 and committed_at is not null and closed_at is null and date < $2 order by date', [uid, shift(today(), -1)]);
  for (const { date } of old) await tx(async t => { if (!(await lockDay(t, uid, date)).closed_at) { await t('update time_entries set ended_at = now() where user_id = $1 and ended_at is null and task_id in (select id from tasks where user_id = $1 and date = $2)', [uid, date]); await settle(t, uid, date, { sleep: null, difficult: false, auto: true }); } });
}

/* Distractions */
export async function logDistraction(uid: string, input: unknown) {
  const v = z.object({ kind: z.enum(['distraction', 'entertainment']), what: text(160, 2, 'Say what it was.'), minutes: Num(1, 1440, 'Estimate the minutes, up to 1440.').pipe(z.number().int()), planned_minutes: OptNum.pipe(z.number().int().min(1).max(1440).nullable()), avoided_task_id: OptId, why: text(600).optional().default(''), date: Day }).parse(input);
  if (v.date > today() || v.date < shift(today(), -7)) throw new UserError('Log something from the last seven days.');
  if (v.avoided_task_id && !(await q('select 1 from tasks where user_id = $1 and id = $2', [uid, v.avoided_task_id])).length) throw new UserError('That task could not be found.');
  if (v.kind === 'entertainment' && !v.planned_minutes) throw new UserError('Set how long you planned to take. That is what makes it intentional.');
  await q('insert into distractions (user_id, date, kind, what, minutes, planned_minutes, avoided_task_id, why) values ($1,$2,$3,$4,$5,$6,$7,$8)', [uid, v.date, v.kind, v.what, v.minutes, v.kind === 'entertainment' ? v.planned_minutes : null, v.kind === 'distraction' ? v.avoided_task_id : null, v.why]);
}
/** A wrong entry can go until its day is closed, or within an hour of logging it. After that it is part of the record. */
export const REMOVABLE = `(x.created_at > now() - interval '1 hour' or not exists (select 1 from days d where d.user_id = x.user_id and d.date = x.date and d.closed_at is not null))`;
export async function removeDistraction(uid: string, id: unknown) {
  if (!(await q(`delete from distractions x where x.user_id = $1 and x.id = $2 and ${REMOVABLE} returning x.id`, [uid, Id.parse(id)])).length) throw new UserError('That day is closed, so this entry stays in the record.');
}

/* Goals */
export const LEVELS = ['year', 'quarter', 'month', 'week'] as const;
const GoalInput = z.object({ level: z.enum(LEVELS), parent_id: OptId, category: Cat, title: text(160, 4, 'Name the goal.'), done_definition: text(600, 10, 'Say how you will know it is achieved.'), due_date: Day, metric_name: z.preprocess(v => v || null, text(60).nullable()), metric_start: OptNum, metric_target: OptNum });
export async function saveGoal(uid: string, input: unknown, id?: unknown, run: Q = q) {
  const v = GoalInput.parse(input);
  if (v.level === 'year') v.parent_id = null;
  else {
    const [p] = await run('select level, category from goals where user_id = $1 and id = $2', [uid, v.parent_id]);
    if (!p) throw new UserError('Choose the bigger goal this belongs to.');
    if (LEVELS.indexOf(p.level) >= LEVELS.indexOf(v.level)) throw new UserError('A goal has to sit under a longer period than its own.');
    v.category = p.category;
  }
  if (v.metric_name && (v.metric_start == null || v.metric_target == null || v.metric_start === v.metric_target)) throw new UserError('Give the measure a different start and target number.');
  if (!v.metric_name) v.metric_start = v.metric_target = null;
  if (id) {
    const [g] = await run('select level from goals where user_id = $1 and id = $2', [uid, Id.parse(id)]);
    if (!g || g.level !== v.level) throw new UserError('That goal could not be found.');
    await run('update goals set title=$3, done_definition=$4, due_date=$5, metric_name=$6, metric_start=$7, metric_target=$8 where user_id=$1 and id=$2', [uid, id, v.title, v.done_definition, v.due_date, v.metric_name, v.metric_start, v.metric_target]);
    return id as string;
  }
  return (await run('insert into goals (user_id, level, parent_id, category, title, done_definition, due_date, metric_name, metric_start, metric_target) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id', [uid, v.level, v.parent_id, v.category, v.title, v.done_definition, v.due_date, v.metric_name, v.metric_start, v.metric_target]))[0].id as string;
}
export async function setGoalStatus(uid: string, id: unknown, status: unknown) {
  const s = z.enum(['active', 'achieved', 'dropped']).parse(status);
  await q(`update goals set status = $3, closed_at = case when $3 = 'active' then null else now() end where user_id = $1 and id = $2`, [uid, Id.parse(id), s]);
}
export async function updateGoalMetric(uid: string, id: unknown, input: unknown) {
  const v = z.object({ value: z.coerce.number('Enter the new number.'), note: text(300).optional().default(''), date: Day }).parse(input);
  if (v.date > today()) throw new UserError('The date cannot be in the future.');
  const r = await q('insert into goal_updates (user_id, goal_id, value, note, date) select user_id, id, $3, $4, $5 from goals where user_id = $1 and id = $2 and metric_name is not null returning id', [uid, Id.parse(id), v.value, v.note, v.date]);
  if (!r.length) throw new UserError('That goal has no measure to update.');
}

/* Settings */
/** Changes only what is given: every setting has a panel of its own. */
export async function saveSettings(uid: string, input: Row) {
  const name = input.name == null ? null : text(60, 1, 'Enter your name.').parse(input.name), set: Row = {};
  if (input.capacity != null) set.capacity = Num(30, 960, 'Set between 30 and 960 minutes.').parse(input.capacity);
  if (input.calendar) set.bs = input.bs === 'on';
  if (input.priority != null) {
    set.weights = Object.fromEntries(Object.keys(DEFAULT_WEIGHTS).map(k => [k, Num(0, 100, 'Weights go from 0 to 100.').parse(input[k])]));
    if (!set.weights.priority) throw new UserError('Priority tasks need a weight above 0. They are the point of the score.');
  }
  await q(`update users set name = coalesce($2, name), settings = settings || $3::jsonb where id = $1`, [uid, name, JSON.stringify(set)]);
}
