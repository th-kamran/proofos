// What a student needs around the daily plan: exams to count down to, and finished work that comes back as a test from memory.
import { z } from 'zod';
import { q, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { fromBS } from './bs.ts';
import { shift, today } from './dates.ts';
import { Day, Id, LIMITS, saveTask, text } from './ops.ts';
import { BREAKS } from './revisits.ts';

export const exams = (uid: string, from: string) => q('select id, title, date, expected from exams where user_id = $1 and date >= $2 order by date, title limit 40', [uid, from]);
export async function saveExam(uid: string, input: Row) {
  const title = text(80, 2, 'Name the exam.').parse(input.title), bs = z.object({ bs_y: z.coerce.number().int(), bs_m: z.coerce.number().int(), bs_d: z.coerce.number().int() }).safeParse(input);
  const date = input.calendar === 'bs' ? (bs.success ? fromBS({ y: bs.data.bs_y, m: bs.data.bs_m, d: bs.data.bs_d }) : null) : Day.parse(input.date);
  if (!date) throw new UserError('That date does not exist in the Nepali calendar.');
  if (date < today()) throw new UserError('Choose a date that is still to come.');
  const expected = input.expected === 'on', id = input.id ? Id.parse(input.id) : null;
  if (id) { if (!(await q('update exams set title = $3, date = $4, expected = $5 where user_id = $1 and id = $2 returning id', [uid, id, title, date, expected])).length) throw new UserError('That exam could not be found.'); return; }
  if ((await q('select 1 from exams where user_id = $1 and date >= $2', [uid, today()])).length >= 30) throw new UserError('Thirty exams are the limit.');
  await q('insert into exams (user_id, title, date, expected) values ($1,$2,$3,$4)', [uid, title, date, expected]);
}
export async function deleteExam(uid: string, id: unknown) { await q('delete from exams where user_id = $1 and id = $2', [uid, Id.parse(id)]); }

/* Finished study work that comes back as a test from memory */
export async function bringBack(uid: string, task: unknown) {
  const [t] = await q('select id, title, date, category, revisit_id from tasks where user_id = $1 and id = $2', [uid, Id.parse(task)]);
  if (!t || t.category !== 'academics' || t.revisit_id) throw new UserError('Only finished study work can come back as a test.');
  await q('insert into revisits (user_id, task_id, title, due) values ($1,$2,$3,$4) on conflict (user_id, task_id) do update set due = excluded.due, step = 0, ended_at = null', [uid, t.id, t.title, shift(t.date > today() ? t.date : today(), BREAKS[0])]);
}
export async function endRevisit(uid: string, id: unknown) { await q('update revisits set ended_at = now() where user_id = $1 and id = $2', [uid, Id.parse(id)]); }
/** Tests that are due and not on this day's plan yet. */
export const dueRevisits = (uid: string, date: string) => q(`select r.id, r.title, r.due, r.step from revisits r where r.user_id = $1 and r.ended_at is null and r.due <= $2 and not exists (select 1 from tasks t where t.user_id = r.user_id and t.revisit_id = r.id and t.date = $2 and t.drop_reason is null) order by r.due limit 6`, [uid, date]);
export async function planRevisit(uid: string, id: unknown, date: unknown) {
  const d = Day.parse(date), [r] = await q('select id, title from revisits where user_id = $1 and id = $2 and ended_at is null', [uid, Id.parse(id)]); if (!r) throw new UserError('That test could not be found.');
  const now = await q('select priority from tasks where user_id = $1 and date = $2 and drop_reason is null', [uid, d]), p = [1, 2, 0].find(p => now.filter(t => t.priority === p).length < LIMITS[p]); if (p == null) throw new UserError('That day is full.');
  return saveTask(uid, d, { title: `Test yourself: ${r.title}`.slice(0, 140), done_definition: 'Answered from memory, mistakes written down', category: 'academics', priority: p, est_minutes: 20, revisit_id: r.id });
}
