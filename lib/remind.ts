// Reminders at the times a person chose: one to plan, one to review, and one when a task with a start time begins. Each says something from the records or stays away.
import { z } from 'zod';
import { q, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { at, mins, nice, shift, today, until, weekday } from './dates.ts';
import { daysOff } from './plan.ts';
import { getDay, unfinished } from './queries.ts';
import { hasProof } from './score.ts';
import { exams } from './study.ts';
import { push } from './push.ts';
import { later } from './queue.ts';

const KINDS = ['plan', 'review', 'task'] as const, LATE = 75, AWAY = 7; // minutes after which a reminder is useless, and days without a visit after which they stop
export type Kind = typeof KINDS[number];
/** What waits in the queue. It only says what to look at: everything is checked again when it is due. */
export type Note = { uid: string; kind: Kind; date: string; time: string; task?: string };
const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time.');

export const reminders = async (uid: string): Promise<Partial<Record<Kind, string | null>>> => Object.fromEntries((await q('select kind, time from reminders where user_id = $1', [uid])).map(r => [r.kind, r.time]));
/** An empty time turns a reminder off. */
export async function saveReminder(uid: string, kind: unknown, time: unknown) {
  const k = z.enum(KINDS).parse(kind), on = k === 'task' ? time === 'on' : !!time;
  if (!on) { await q('delete from reminders where user_id = $1 and kind = $2', [uid, k]); return; }
  const t = k === 'task' ? null : Time.parse(time), due = t && at(today(), t) <= new Date(); // a time that is over today starts tomorrow
  await q('insert into reminders (user_id, kind, time, sent_on) values ($1,$2,$3,$4) on conflict (user_id, kind) do update set time = excluded.time, sent_on = excluded.sent_on', [uid, k, t, due ? today() : null]);
  await arm(uid);
}

/** Puts the reminders of the next day into the queue, for one person or for everyone who still uses the app. Doing it twice does no harm. */
export async function arm(uid?: string) {
  const now = Date.now(), soon = (d: Date) => +d > now && +d - now < 25 * 3600_000, date = today();
  const list = await q(`select r.user_id, r.kind, r.time from reminders r join users u on u.id = r.user_id where r.time is not null and ($1::uuid is null or r.user_id = $1) and u.seen_on >= $2 and exists (select 1 from push_subscriptions p where p.user_id = r.user_id)`, [uid ?? null, shift(date, -AWAY)]);
  for (const r of list) for (const d of [date, shift(date, 1)]) if (soon(at(d, r.time))) await later({ uid: r.user_id, kind: r.kind, date: d, time: r.time }, at(d, r.time));
  const tasks = await q(`select t.user_id, t.id, t.date, t.scheduled_time from tasks t join days d on d.user_id = t.user_id and d.date = t.date join reminders r on r.user_id = t.user_id and r.kind = 'task'
    where d.committed_at is not null and d.closed_at is null and t.scheduled_time is not null and t.status <> 'completed' and t.reminded_at is null and t.date between $2 and $3 and ($1::uuid is null or t.user_id = $1) and exists (select 1 from push_subscriptions p where p.user_id = t.user_id)`, [uid ?? null, date, shift(date, 1)]);
  for (const t of tasks) if (soon(at(t.date, t.scheduled_time))) await later({ uid: t.user_id, kind: 'task', date: t.date, time: t.scheduled_time, task: t.id }, at(t.date, t.scheduled_time));
}

/** Called when a reminder is due. Says what happened to it, for the log and the tests. */
export async function deliver(n: Note, now = new Date()): Promise<'sent' | 'late' | 'changed' | 'nothing to say'> {
  const behind = (+now - +at(n.date, n.time)) / 60_000; if (behind > LATE || behind < -5) return 'late';
  if (n.kind === 'task') {
    const [t] = await q(`update tasks t set reminded_at = now() from days d, reminders r where t.user_id = $1 and t.id = $2 and t.date = $3 and t.scheduled_time = $4 and t.status <> 'completed' and t.drop_reason is null and t.reminded_at is null
      and d.user_id = t.user_id and d.date = t.date and d.committed_at is not null and d.closed_at is null and r.user_id = t.user_id and r.kind = 'task' and not exists (select 1 from time_entries e where e.user_id = t.user_id and e.task_id = t.id) returning t.id, t.title, t.est_minutes, t.cue`, [n.uid, n.task, n.date, n.time]);
    if (!t) return 'changed';
    return await send(n, { title: t.title, body: [`${mins(t.est_minutes)}, planned for now.`, t.cue && `${t.cue}.`].filter(Boolean).join(' '), url: `/missions?task=${t.id}`, tag: `task-${t.id}` }, () => q('update tasks set reminded_at = null where id = $1', [t.id]));
  }
  const [r] = await q('update reminders set sent_on = $3 where user_id = $1 and kind = $2 and time = $4 and (sent_on is null or sent_on < $3) returning kind', [n.uid, n.kind, n.date, n.time]); if (!r) return 'changed';
  const say = await (n.kind === 'plan' ? aboutPlan(n.uid, n.date, n.time) : aboutReview(n.uid, n.date, n.time)); if (!say) return 'nothing to say';
  const [{ seen_on }] = await q('select seen_on from users where id = $1', [n.uid]);
  if (seen_on && seen_on <= shift(n.date, -AWAY)) say.body = `You have not opened ProofOS for ${AWAY} days, so this is the last reminder. They start again when you come back.`;
  return await send(n, { ...say, tag: n.kind }, () => q('update reminders set sent_on = null where user_id = $1 and kind = $2', [n.uid, n.kind]));
}
/** If nobody could be reached, the reminder counts as not sent, and the queue tries again. */
async function send(n: Note, p: Parameters<typeof push>[1], undo: () => Promise<unknown>) { try { return await push(n.uid, p) ? 'sent' : 'nothing to say'; } catch (e) { await undo(); throw e; } }

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, sentence = (l: (string | false | undefined)[]) => l.filter(Boolean).join(' ');
/** In the evening a plan is for tomorrow. */
export async function aboutPlan(uid: string, date: string, time: string) {
  const ahead = +time.slice(0, 2) >= 17, d = ahead ? shift(date, 1) : date, [{ day, tasks }, left, [exam], [u]] = await Promise.all([getDay(uid, d), unfinished(uid, d), exams(uid, d), q('select settings from users where id = $1', [uid])]);
  if (day.committed_at || day.rest || daysOff(u.settings).includes(weekday(d))) return null;
  const draft = (tasks as Row[]).length; return { title: ahead ? 'Plan tomorrow' : 'Plan today', url: ahead ? '/missions?date=next' : '/?plan=today', body: sentence([draft ? `${count(draft, 'task is', 'tasks are')} in the draft already.` : left.length ? `${count(left.length, 'task is', 'tasks are')} left over.` : 'One line for each task.', exam && `${exam.title} ${until(exam.date, d)}.`]) };
}
/** After midnight the day to review is the one before. Without a plan there is nothing to review, so it asks about tomorrow. */
export async function aboutReview(uid: string, date: string, time: string) {
  const d = +time.slice(0, 2) < 5 ? shift(date, -1) : date, { day, tasks } = await getDay(uid, d), plan = (tasks as Row[]).filter(t => !t.late);
  if (day.closed_at) return null;
  if (!day.committed_at) { const next = shift(d, 1), { day: n } = await getDay(uid, next); return day.rest || n.committed_at || n.rest ? null : { title: 'Plan tomorrow', url: '/missions?date=next', body: 'Nothing was planned today. One line is enough for tomorrow.' }; }
  const proven = plan.filter(t => t.status === 'completed' && hasProof(t as never)).length, bare = plan.filter(t => t.status === 'completed' && !hasProof(t as never) && !t.self_report_ok).length;
  return { title: d === date ? 'Close today' : `Close ${nice(d, { weekday: 'long' })}`, url: `/missions/review?date=${d}`, body: sentence([`${proven} of ${count(plan.length, 'task')} verified.`, bare > 0 && `${bare} still ${bare === 1 ? 'needs' : 'need'} proof.`]) };
}
