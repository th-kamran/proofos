// What the shared pictures say. Titles of tasks go along only so that they can be switched on; without that they never leave the page.
import type { Consistency } from './consistency.ts';
import type { Row } from './db.ts';
import type { Figure, Picture } from './picture.ts';
import { dayNumber, mins, nice, weekday } from './dates.ts';
import { stateOf } from './labels.ts';
import { CATEGORIES, PRIORITY_WEIGHT, type Category } from './score.ts';

type Of<K extends Picture['kind']> = Extract<Picture, { kind: K }>;
export type Pictures = { year: Of<'year'>; month: Of<'month'>; day?: Omit<Of<'day'>, 'tasks'> & { tasks: (Of<'day'>['tasks'][number] & { name: string })[] }; date: string; dayDate?: string };
const some = (l: (Figure | false)[]) => l.filter(f => !!f) as Figure[], days = (n: number, of: number): Figure => ({ value: `${n} of ${of}`, label: `${of === 1 ? 'day' : 'days'} planned and reviewed` }), won = (n: number): Figure => ({ value: String(n), label: n === 1 ? 'victory' : 'victories' });
/** `day`: the day to show, with its plan. Numbers that are still zero are left out instead of shown as nothing. */
export function pictures(c: Consistency, day?: { day: Row; tasks: Row[] }): Pictures {
  const row: Figure | false = c.streak > 1 && { value: String(c.streak), label: 'days in a row' }, at = c.days.findIndex(d => d.date === c.now), m = c.now.slice(0, 7), month = c.days.filter(d => d.date.startsWith(m)), past = month.filter(d => d.counts), kept = past.filter(d => d.kept).length, wins = month.filter(d => d.mark === 'victory').length;
  const plan = day?.tasks.filter(t => !t.late) ?? [], closed = !!day?.day.closed_at, proved = plan.filter(t => stateOf(t as any) === 'verified').length, worked = plan.reduce((a, t) => a + t.minutes, 0);
  return {
    date: c.now, dayDate: day?.day.date,
    year: { kind: 'year', title: `Day ${dayNumber(c.now)} of ${c.days.length}`, marks: c.days.map(d => d.mark), lead: c.lead, now: at, figures: some([row, c.victory > 0 && won(c.victory), c.kept > 0 && days(c.kept, c.possible)]) },
    month: { kind: 'month', title: nice(c.now, { month: 'long', year: 'numeric' }), marks: month.map(d => d.mark), lead: weekday(`${m}-01`), now: +c.now.slice(8) - 1, figures: some([row, wins > 0 && won(wins), kept > 0 && days(kept, past.length)]) },
    ...(day && plan.length > 0 && { day: { kind: 'day' as const, title: nice(day.day.date, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''), tasks: plan.map(t => ({ name: t.title, text: CATEGORIES[t.category as Category], weight: PRIORITY_WEIGHT[t.priority], state: stateOf(t as any, closed), fill: Math.min(1, t.minutes / t.est_minutes) })),
      figures: some([closed && { value: String(day.day.score.total), label: `of 100, ${{ victory: 'a victory', partial: 'a partial victory', missed: 'missed' }[day.day.outcome as 'victory']}` }, { value: `${proved} of ${plan.length}`, label: closed ? 'verified' : 'verified so far' }, worked >= 1 && { value: mins(worked), label: 'recorded' }, !closed && row]) } }),
  };
}
