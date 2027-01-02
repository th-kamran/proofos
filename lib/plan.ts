// Everything that makes a plan quick to write: tasks that come back by themselves, what was left over, a whole day again, and days off.
import { z } from 'zod';
import { q, tx, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { between, nice, range, shift, today, weekday } from './dates.ts';
import { LIMITS, RESTS, type Rest } from './labels.ts';
import { repeatable, unfinished } from './queries.ts';
import { dueRevisits } from './study.ts';
import { copyTo, Day, EARLIER, Id, letGo, lockDay, saveTask } from './ops.ts';

/* A plan can be taken back for a few minutes, because mistakes are noticed right after locking. */
export const GRACE = 10;
const UNTOUCHED = `not exists (select 1 from tasks k where k.user_id = d.user_id and k.date = d.date and (k.status = 'completed' or k.late or exists (select 1 from time_entries e where e.user_id = k.user_id and e.task_id = k.id)))`;
export const canUnlock = async (uid: string, date: string) => (await q(`select 1 from days d where d.user_id = $1 and d.date = $2 and d.closed_at is null and d.committed_at > now() - make_interval(mins => $3::int) and ${UNTOUCHED}`, [uid, date, GRACE])).length > 0;
export async function unlockDay(uid: string, date: unknown) {
  const r = await q(`update days d set committed_at = null where d.user_id = $1 and d.date = $2 and d.closed_at is null and d.committed_at > now() - make_interval(mins => $3::int) and ${UNTOUCHED} returning date`, [uid, Day.parse(date), GRACE]);
  if (!r.length) throw new UserError(`A plan can be changed for ${GRACE} minutes after locking, as long as nothing was started.`);
}

/* Repeating tasks */
const bit = (date: string) => 1 << weekday(date);
const room = (tasks: Row[], want: number) => [want, 1, 2, 0].find(p => tasks.filter(t => t.priority === p).length < LIMITS[p]);
export const routines = (uid: string) => q('select id, title, category, est_minutes, scheduled_time, days from routines where user_id = $1 and ended_at is null order by created_at', [uid]);
/** Makes a task come back on the chosen weekdays, or stops it. What was planned already stays. */
export async function repeat(uid: string, id: unknown, days: unknown) {
  const on = z.coerce.number().int().min(0).max(127).parse(days);
  await tx(async t => {
    const [k] = await t('select * from tasks where user_id = $1 and id = $2 for update', [uid, Id.parse(id)]);
    if (!k) throw new UserError('That task could not be found.');
    if (!on) { if (k.routine_id) await t('update routines set ended_at = now() where user_id = $1 and id = $2', [uid, k.routine_id]); return; }
    const vals = [k.title, k.done_definition, k.category, k.is_main ? Math.max(1, k.priority) : k.priority, k.est_minutes, k.scheduled_time, k.cue, k.goal_id, k.self_report_ok, on];
    const [old] = k.routine_id ? await t('update routines set title=$3, done_definition=$4, category=$5, priority=$6, est_minutes=$7, scheduled_time=$8, cue=$9, goal_id=$10, self_report_ok=$11, days=$12, ended_at=null where user_id=$1 and id=$2 returning id', [uid, k.routine_id, ...vals]) : [];
    if (old) return;
    const [{ n }] = await t('select count(*)::int as n from routines where user_id = $1 and ended_at is null', [uid]); if (n >= 12) throw new UserError('Twelve repeating tasks are the limit. Stop one first.');
    const [r] = await t('insert into routines (user_id, title, done_definition, category, priority, est_minutes, scheduled_time, cue, goal_id, self_report_ok, days) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id', [uid, ...vals]);
    await t('update tasks set routine_id = $3 where user_id = $1 and id = $2', [uid, k.id, r.id]);
  });
}
export async function stopRoutine(uid: string, id: unknown) { await q('update routines set ended_at = now() where user_id = $1 and id = $2', [uid, Id.parse(id)]); }
/** Puts the repeating tasks of a day into its draft, once. One that is deleted from the draft afterwards stays deleted. */
export async function fillDraft(uid: string, date: string) {
  const due = await q(`select r.* from routines r left join days d on d.user_id = r.user_id and d.date = $2 where r.user_id = $1 and r.ended_at is null and (r.days & $3::int) > 0 and d.filled_at is null and d.committed_at is null and d.closed_at is null and d.rest is null order by r.priority, r.created_at`, [uid, date, bit(date)]);
  if (!due.length || date < today()) return;
  await tx(async t => {
    const day = await lockDay(t, uid, date); if (day.filled_at || day.committed_at || day.closed_at || day.rest) return;
    const now = await t('select priority, routine_id, lower(title) as title from tasks where user_id = $1 and date = $2 and drop_reason is null', [uid, date]);
    for (const r of due) {
      const p = room(now, r.priority); if (p == null || now.some(x => x.routine_id === r.id || x.title === r.title.toLowerCase())) continue;
      await t('insert into tasks (user_id, date, title, done_definition, category, priority, est_minutes, scheduled_time, cue, goal_id, self_report_ok, routine_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,(select id from goals where user_id = $1 and id = $10 and status = \'active\'),$11,$12)', [uid, date, r.title, r.done_definition, r.category, p, r.est_minutes, r.scheduled_time, r.cue, r.goal_id, r.self_report_ok, r.id]);
      now.push({ priority: p, routine_id: r.id, title: r.title.toLowerCase() });
    }
    await t('update days set filled_at = now() where user_id = $1 and date = $2', [uid, date]);
  });
}

/* What can be added with one tap */
/** Titles used before, with their details, so a familiar task is two letters and a tap. */
export const known = (uid: string, now: string) => q(`select title, category, est_minutes, done_definition, goal_id from (select distinct on (lower(t.title)) t.title, t.category, t.est_minutes, t.done_definition, t.date, case when g.status = 'active' then t.goal_id end as goal_id from tasks t left join goals g on g.id = t.goal_id where t.user_id = $1 and t.date >= $2 and t.drop_reason is null and t.revisit_id is null order by lower(t.title), t.date desc) x order by date desc limit 120`, [uid, shift(now, -120)]);
/** The last day with a plan, to do the same again. */
export const lastPlan = async (uid: string, date: string): Promise<{ date: string; n: number } | undefined> => (await q<any>('select t.date, count(*)::int as n from tasks t join days d on d.user_id = t.user_id and d.date = t.date where t.user_id = $1 and t.date < $2 and d.committed_at is not null and not t.late and t.drop_reason is null and t.routine_id is null and t.revisit_id is null group by t.date order by t.date desc limit 1', [uid, date]))[0];
export async function samePlan(uid: string, from: unknown, to: unknown) {
  const a = Day.parse(from), b = Day.parse(to), old = await q(`select t.*, g.status as goal_status from tasks t left join goals g on g.id = t.goal_id where t.user_id = $1 and t.date = $2 and not t.late and t.drop_reason is null and t.routine_id is null and t.revisit_id is null order by t.is_main desc, t.priority, t.created_at`, [uid, a]);
  if (!old.length || a >= b) throw new UserError('There is no plan to copy.');
  const have = await q('select lower(title) as title from tasks where user_id = $1 and date = $2 and drop_reason is null', [uid, b]); let n = 0;
  for (const x of old) if (!have.some(h => h.title === x.title.toLowerCase())) try { await saveTask(uid, b, { ...x, goal_id: x.goal_status === 'active' ? x.goal_id : null, routine_id: null }); n++; } catch (e) { if (!(e instanceof UserError)) throw e; } // what does not fit the day any more is left out
  return n;
}
/** Plans an unfinished task again on another day, with the importance that still has room. */
export async function carry(uid: string, id: unknown, date: string) {
  const [old] = await q(EARLIER, [uid, Id.parse(id)]);
  if (!old || old.status === 'completed' || old.date >= date) throw new UserError('That task cannot be moved.');
  if ((await q('select 1 from tasks where user_id = $1 and origin_id = $2', [uid, old.id])).length) throw new UserError('That task is already planned again.');
  const now = await q('select priority from tasks where user_id = $1 and date = $2 and drop_reason is null', [uid, date]), p = room(now, old.priority); if (p == null) throw new UserError('That day is full.');
  const next = await copyTo(uid, date, { ...old, priority: p });
  await q('update tasks set origin_id = $3, carried = $4 where user_id = $1 and id = $2', [uid, next, old.id, old.carried + 1]);
}
export async function dropAll(uid: string, ids: unknown) { for (const id of z.array(Id).max(40).parse(JSON.parse(String(ids)))) await letGo(uid, id).catch(e => { if (!(e instanceof UserError)) throw e; }); }

/* Days off */
/** Declares days off, or takes them back. Days with a locked plan keep it, and the past cannot be excused later than the day after. */
export async function setRest(uid: string, from: unknown, to: unknown, kind: unknown) {
  const a = Day.parse(from), b = Day.parse(to || from), why = z.enum(Object.keys(RESTS) as [Rest]).nullable().parse(kind || null), now = today();
  if (a < shift(now, -1)) throw new UserError('A day off can be declared until the end of the next day.');
  if (b < a || b > shift(now, 60)) throw new UserError('Choose an end date within the next 60 days.');
  let n = 0; await tx(async t => { for (const d of range(a, b)) { const day = await lockDay(t, uid, d); if (day.committed_at || day.closed_at) continue; await t('update days set rest = $3 where user_id = $1 and date = $2', [uid, d, why]); if (why) await t('delete from tasks where user_id = $1 and date = $2 and routine_id is not null and not late', [uid, d]); n++; } });
  if (!n) throw new UserError('There is a locked plan on that day. Close it at night and mark it as difficult instead.');
}
export const daysOff = (settings: Row): number[] => Array.isArray(settings?.days_off) ? settings.days_off.filter((d: unknown) => Number.isInteger(d)) : [];
export async function saveDaysOff(uid: string, list: unknown) {
  const days = [...new Set(z.array(z.coerce.number().int().min(0).max(6)).max(3, 'Three days off a week are the limit.').parse(list))].sort();
  await q(`update users set settings = settings || $2::jsonb where id = $1`, [uid, JSON.stringify({ days_off: days })]);
}

/** Everything the planner offers with one tap. */
export async function planData(uid: string, date: string) {
  const now = today(), [used, last, left, tests, often] = await Promise.all([known(uid, now), lastPlan(uid, date), unfinished(uid, date), dueRevisits(uid, date), repeatable(uid, date)]), called = (d: string) => d === shift(now, -1) ? 'yesterday' : d === now ? 'today' : between(d, now) < 7 ? nice(d, { weekday: 'long' }) : nice(d);
  return { known: used as any[], suggest: { last: last && { date: last.date, text: `Same as ${called(last.date)}, ${last.n} ${last.n === 1 ? 'task' : 'tasks'}` }, left: left.map(t => ({ id: t.id as string, title: t.title as string, from: called(t.date) })), tests: tests.map(t => ({ id: t.id as string, title: t.title as string })), often: often.slice(0, 4).map(t => ({ id: t.id as string, title: t.title as string, est_minutes: t.est_minutes as number })) } };
}
