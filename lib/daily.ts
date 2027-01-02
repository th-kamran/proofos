// What has to happen once a day, whether or not anyone opens the app. One part that fails does not stop the others, but the whole is tried again.
import { backUp } from './backup.ts';
import { q } from './db.ts';
import { clock, dayOf } from './dates.ts';
import { noteProblem } from './problems.ts';
import { later } from './queue.ts';
import { arm } from './remind.ts';
import { drop, list, moveOut, remote } from './store.ts';
export async function daily() {
  const wrong: unknown[] = [], step = async (name: string, f: () => Promise<unknown>) => { try { const r = await f(); console.log(`daily: ${name}`, r ?? 'done'); } catch (e) { console.error(`daily: ${name} failed`, e); wrong.push(e); await noteProblem(`daily: ${name}`, e); } };
  await step('reminders', () => arm());
  const soon = new Date(Date.now() + 60_000); await step('a reminder to nobody in a minute, which shows that the queue works', () => later({ uid: '00000000-0000-4000-8000-000000000000', kind: 'plan', date: dayOf(soon), time: clock(soon) }, soon));
  await step('backup', backUp);
  await step('files moved out of the database', () => moveOut());
  await step('leftovers', async () => { if (remote()) for (const { ref } of await q(`select ref from leftovers where kind = 'files' limit 50`)) { await drop(ref.endsWith('/') ? await list(ref) : [ref]); await q(`delete from leftovers where kind = 'files' and ref = $1`, [ref]); } });
  await step('old entries', async () => { await q(`delete from arrivals where at < now() - interval '30 days'`); await q(`delete from usage where day < now() - interval '7 days'`); await q(`delete from problems where at < now() - interval '30 days' or id < (select max(id) - 2000 from problems)`); });
  if (wrong.length) throw new Error(`${wrong.length} daily steps failed`);
}
