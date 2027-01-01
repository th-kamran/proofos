// How steady a year is, from the days that were planned and closed. Nothing here is estimated.
import { between, range, shift, weekday } from './dates.ts';
import type { Row } from './db.ts';
import type { Mark } from './picture.ts';

/** `kept`: planned, and reviewed by the person. `counts`: over, and since the account exists, so it could have been kept. */
export type Day = { date: string; mark: Mark; score: number | null; kept: boolean; counts: boolean };
/** `days`: every day on record, oldest first. `first`: the day the account was made. It only counts if it was planned, because most of it may have been over. */
export function consistency(days: Row[], year: string, now: string, first: string) {
  const by = new Map(days.map(d => [d.date as string, d])), kept = (d: string) => { const x = by.get(d); return !!x?.outcome && !x.auto_closed; }, yesterday = shift(now, -1);
  const open = (d: string) => { const x = by.get(d); return !!x?.committed_at && !x.outcome; };
  // A row of days that were planned and then reviewed by the person, whatever the result. A day that can still be reviewed does not end it.
  let at = kept(now) ? now : kept(yesterday) || !open(yesterday) ? yesterday : shift(yesterday, -1), streak = 0; while (kept(at)) { streak++; at = shift(at, -1); }
  let longest = streak, run = 0, last = ''; for (const d of days) { if (!kept(d.date)) continue; run = last && shift(last, 1) === d.date ? run + 1 : 1; last = d.date; longest = Math.max(longest, run); }
  const mine = days.filter(d => d.date.startsWith(year)), count = (o: string) => mine.filter(d => d.outcome === o).length, from = [shift(first, 1), mine.find(d => d.committed_at)?.date ?? shift(first, 1)].sort()[0], start = from < `${year}-01-01` ? `${year}-01-01` : from, end = kept(now) ? now : yesterday;
  const all: Day[] = range(`${year}-01-01`, `${year}-12-31`).map(date => { const d = by.get(date), locked = !!d?.committed_at; return { date, score: d?.total ?? null, mark: d?.outcome ?? (locked ? 'open' : date >= now ? 'ahead' : 'none'), kept: kept(date), counts: date >= start && date <= end }; });
  return { year, now, days: all, lead: weekday(`${year}-01-01`), streak, longest, victory: count('victory'), partial: count('partial'), missed: count('missed'),
    /** Days planned and reviewed, out of the days that are over since the account exists. Today counts once it is closed. */
    kept: mine.filter(d => kept(d.date)).length, possible: Math.max(0, between(start, end) + 1) };
}
export type Consistency = ReturnType<typeof consistency>;
