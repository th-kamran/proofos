import Link from 'next/link';
import type { Finding } from '@/lib/insights.ts';
import type { Report } from '@/lib/queries.ts';
import type { Category } from '@/lib/score.ts';
import { mins, monthEnd, nice, range, weekday } from '@/lib/dates.ts';
import { OUTCOME } from '@/lib/labels.ts';
import { Cat } from './ui.tsx';

export const Findings = ({ list }: { list: Finding[] }) => <ul className="rows">{list.map(f => <li key={f.title} className="grid gap-1 py-4"><h3 className="text-[17px]">{f.title}</h3><p className="text-muted">{f.fact}</p><p>{f.advice}</p></li>)}</ul>;

const FILL: Record<Category, string> = { academics: 'bg-academics', business: 'bg-business', health: 'bg-health', discipline: 'bg-discipline' };
export function TimeByArea({ cats }: { cats: Report['cats'] }) {
  const top = Math.max(...cats.map(c => c.minutes)), sum = cats.reduce((a, c) => a + c.minutes, 0);
  if (!top) return <p className="text-muted">No time was recorded. Use Start and Pause on a task, or add minutes by hand.</p>;
  return <ul className="grid gap-3">{cats.map(c => <li key={c.key} className="grid gap-1"><p className="flex justify-between gap-4"><Cat c={c.key} />{c.minutes >= 1 ? <span>{mins(c.minutes)} <span className="text-sm text-muted">{Math.round(c.minutes / sum * 100)}%</span></span> : <span className="text-muted">Not recorded</span>}</p>{c.minutes >= 1 && <div className="h-2.5"><div className={`h-full rounded-r-[4px] ${FILL[c.key]}`} style={{ width: `max(3px, ${c.minutes / top * 100}%)` }} /></div>}</li>)}</ul>;
}

const STEP = (s: number) => s >= 85 ? '#f2f5f7' : s >= 70 ? '#b3bcc6' : s >= 40 ? '#7a8592' : '#48535f';
/** The year as twelve small calendars. Brighter means a higher score. */
export function YearMap({ year, days, now }: { year: string; days: Report['perDay']; now: string }) {
  const by = new Map(days.map(d => [d.date, d])), scored = days.filter(d => d.score != null);
  return <div className="grid gap-5">
    <div role="img" aria-label={`Calendar of ${year}: ${scored.length} scored days`} className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`).map(m => <div key={m}><p className="mb-1.5 text-sm text-muted">{nice(m, { month: 'short' })}</p><div className="grid grid-cols-7 gap-[3px]">
        {Array.from({ length: weekday(m) }, (_, i) => <i key={i} />)}
        {range(m, monthEnd(m)).map(date => { const d = by.get(date), title = `${nice(date)}: ${d?.score != null ? `${d.score}, ${OUTCOME[d.outcome as keyof typeof OUTCOME]}` : d?.locked ? 'in progress' : date > now ? 'to come' : 'no plan'}`, cls = 'block aspect-square rounded-[3px]';
          return d?.locked ? <Link key={date} href={`/missions?date=${date}`} prefetch={false} tabIndex={-1} title={title} className={cls} style={d.score != null ? { background: STEP(d.score) } : { boxShadow: 'inset 0 0 0 2px var(--color-ink)' }} /> : <i key={date} title={title} className={`${cls} ${date > now ? 'bg-surface' : 'border border-line'}`} />; })}
      </div></div>)}
    </div>
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">{([['No plan', null], ['0 to 39', 0], ['40 to 69', 40], ['70 to 84', 70], ['85 to 100', 85]] as const).map(([l, s]) => <li key={l} className="inline-flex items-center gap-1.5"><i className={`block size-3.5 rounded-[3px] ${s == null ? 'border border-line' : ''}`} style={s == null ? undefined : { background: STEP(s) }} />{l}</li>)}</ul>
    {scored.length > 0 && <details><summary className="link w-fit py-2 text-sm text-muted">Show as a table</summary><table className="table mt-1 text-sm"><thead><tr><th>Day</th><th>Result</th><th className="n">Score</th></tr></thead><tbody>{scored.map(d => <tr key={d.date}><td><Link className="link" prefetch={false} href={`/missions?date=${d.date}`}>{nice(d.date)}</Link></td><td>{OUTCOME[d.outcome as keyof typeof OUTCOME]}</td><td className="n">{d.score}</td></tr>)}</tbody></table></details>}
  </div>;
}
