// How steady a year is, from the days that were planned and closed. Nothing here is estimated.
import { range, shift, weekday } from './dates.ts';
import type { Row } from './db.ts';
import type { Mark } from './picture.ts';

/** `kept`: planned, and reviewed by the person. `counts`: over, and since the account exists, so it could have been kept. */
export type Day = { date: string; mark: Mark; score: number | null; kept: boolean; counts: boolean };
/** `days`: every day on record, oldest first. `first`: the day the account was made. It only counts if it was planned, because most of it may have been over. `off`: weekdays that are always free, Sunday is 0. */
export function consistency(days: Row[], year: string, now: string, first: string, off: number[] = []) {
  const by = new Map(days.map(d => [d.date as string, d])), kept = (d: string) => { const x = by.get(d); return !!x?.outcome && !x.auto_closed; }, yesterday = shift(now, -1);
  const open = (d: string) => { const x = by.get(d); return !!x?.committed_at && !x.outcome; }, free = (d: string) => { const x = by.get(d); return !x?.committed_at && (!!x?.rest || off.includes(weekday(d))); };
  // A row of days that were planned and then reviewed by the person, whatever the result. A day off neither counts nor ends it, and neither does a day that can still be reviewed.
  const oldest = days[0]?.date ?? now; let at = kept(now) ? now : yesterday, streak = 0; if (!kept(at) && open(at)) at = shift(at, -1);
  while (at >= oldest && (kept(at) || free(at))) { if (kept(at)) streak++; at = shift(at, -1); }
  let longest = streak, run = 0; for (const d of range(oldest, now)) { if (kept(d)) longest = Math.max(longest, ++run); else if (!free(d) && !open(d) && d !== now) run = 0; }
  const mine = days.filter(d => d.date.startsWith(year)), count = (o: string) => mine.filter(d => d.outcome === o).length, from = [shift(first, 1), mine.find(d => d.committed_at)?.date ?? shift(first, 1)].sort()[0], start = from < `${year}-01-01` ? `${year}-01-01` : from, end = kept(now) ? now : yesterday;
  const all: Day[] = range(`${year}-01-01`, `${year}-12-31`).map(date => { const d = by.get(date), locked = !!d?.committed_at, rest = free(date) && (!!d?.rest || (date <= now && date >= start)); return { date, score: d?.total ?? null, mark: d?.outcome ?? (locked ? 'open' : rest ? 'rest' : date >= now ? 'ahead' : 'none'), kept: kept(date), counts: date >= start && date <= end && !free(date) }; });
  // How long ago the last plan was, for a fresh start after a break.
  const last = [...days].reverse().find(d => d.committed_at && d.date < now)?.date as string | undefined; let away = 0; if (last) for (let d = shift(last, 1); d < now; d = shift(d, 1)) if (!free(d)) away++;
  return { year, now, days: all, lead: weekday(`${year}-01-01`), streak, longest, victory: count('victory'), partial: count('partial'), missed: count('missed'), rests: all.filter(d => d.mark === 'rest').length, away,
    /** Days planned and reviewed, out of the days that are over since the account exists. Today counts once it is closed, and days off do not count. */
    kept: mine.filter(d => kept(d.date)).length, possible: all.filter(d => d.counts).length };
}
export type Consistency = ReturnType<typeof consistency>;
