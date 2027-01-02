// The last seven days in numbers, next to the seven before them.
import type { Report } from './queries.ts';
import { CATEGORIES } from './score.ts';
import { mins, range, shift } from './dates.ts';

const sum = (l: number[]) => l.reduce((a, b) => a + b, 0), mean = (l: number[]) => l.length ? sum(l) / l.length : null;
/** `r` has to reach back 14 days. */
export function lastSeven(r: Report, now: string) {
  const slips = r.distractions.filter(d => d.kind === 'distraction'), on = new Map(r.perDay.map(d => [d.date, d])), sleep = new Map(r.days.map(d => [d.date, d.sleep_hours as number | null]));
  const day = (date: string) => { const p = on.get(date)!; return { date, proven: p.proven, claimed: p.claimed, open: p.open, outcome: p.outcome, score: p.score, minutes: Math.round(sum(r.tasks.filter(t => t.date === date).map(t => t.minutes))), sleep: sleep.get(date) ?? null, lost: sum(slips.filter(d => d.date === date).map(d => d.minutes)) }; };
  const days = range(shift(now, -6), now).map(day), closed = days.filter(d => d.outcome), done = sum(closed.map(d => d.proven + d.claimed)), all = done + sum(closed.map(d => d.open)), proven = sum(closed.map(d => d.proven));
  const score = mean(closed.map(d => d.score!)), before = mean(range(shift(now, -13), shift(now, -7)).map(d => on.get(d)?.score).filter(s => s != null)), nights = days.filter(d => d.sleep != null), rest = mean(nights.map(d => d.sleep!)), worked = sum(days.map(d => d.minutes)), lost = sum(days.map(d => d.lost));
  const most = (l: [string, number][]) => { const m = new Map<string, number>(); for (const [k, n] of l) m.set(k, (m.get(k) ?? 0) + n); return [...m].sort((a, b) => b[1] - a[1])[0]; }, week = days[0].date;
  const area = most(r.tasks.filter(t => t.date >= week).map(t => [CATEGORIES[t.category as keyof typeof CATEGORIES], t.minutes])), leak = most(slips.filter(d => d.date >= week).map(d => [d.what, d.minutes]));
  return { days, now, empty: !worked && !lost && !nights.length && !days.some(d => d.proven + d.claimed + d.open), lines: {
    kept: { value: `${done} of ${all}`, label: all ? `kept, ${proven} with proof` : 'commitments kept' },
    score: { value: score == null ? 'None' : String(Math.round(score)), label: score == null ? 'No day is closed yet' : `average score${before == null ? '' : `, ${Math.round(before)} the week before`}` },
    time: { value: mins(worked), label: worked && area?.[1] ? `of work, mostly ${area[0].toLowerCase()}` : 'of work recorded' },
    sleep: { value: rest == null ? 'None' : `${rest.toFixed(1)}\u00a0h`, label: rest == null ? 'No sleep recorded yet' : `of sleep a night` },
    lost: { value: mins(lost), label: leak ? `lost, mostly to ${leak[0]}` : 'lost to distractions' },
  } };
}
export type Seven = ReturnType<typeof lastSeven>;
