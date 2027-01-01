import type { Finding } from '@/lib/insights.ts';
import type { Report } from '@/lib/queries.ts';
import { mins } from '@/lib/dates.ts';
import { Bar3, Block, Empty } from './ui.tsx';

export const Findings = ({ list }: { list: Finding[] }) => <ul className="rows">{list.map(f => <li key={f.title} className="grid gap-1.5 py-5"><h3 className="text-lg leading-snug font-semibold">{f.title}</h3><p className="text-soft">{f.fact}</p><p>{f.advice}</p></li>)}</ul>;
/** What was done in each area, and how long it took. Time is shaded like a claim, because hours are not proof. */
export function Areas({ r }: { r: Report }) {
  const top = Math.max(1, ...r.cats.map(c => c.minutes));
  return <ul className="rows">{r.cats.map(c => <li key={c.key} className="grid gap-x-8 gap-y-2.5 py-4 sm:grid-cols-[7rem_minmax(0,1fr)_minmax(0,1fr)]"><h3 className="text-lg leading-snug font-semibold">{c.label}</h3>
    {c.planned ? <div className="grid content-start gap-1.5"><Bar3 proven={c.proven} claimed={c.done - c.proven} open={c.planned - c.done} label={`${c.proven} verified, ${c.done - c.proven} claimed, ${c.planned - c.done} not done`} /><p className="text-sm text-soft">{c.done} of {c.planned} done, {c.proven} verified, on {c.days} of {r.lockedDays} days</p></div> : <p className="text-soft">Nothing planned</p>}
    {c.minutes >= 1 ? <div className="grid content-start gap-1.5"><div style={{ width: `max(8px, ${c.minutes / top * 100}%)` }}><Block state="completed" size={0} className="h-[18px]" /></div><p className="text-sm text-soft">{mins(c.minutes)} recorded</p></div> : <p className="text-sm text-soft">No time recorded</p>}</li>)}</ul>;
}
export const Slips = ({ r }: { r: Report }) => {
  const fun = r.distractions.filter(d => d.kind === 'entertainment'), kept = fun.filter(d => d.minutes <= d.planned_minutes).length, total = r.topDistractions.reduce((a, d) => a + d.minutes, 0);
  return <>{r.topDistractions.length ? <><p className="text-soft">About {mins(total)} in total, by your own estimates.</p><ul className="rows mt-1">{r.topDistractions.slice(0, 6).map(d => <li key={d.what} className="flex justify-between gap-4 py-2.5"><span>{d.what}</span><span className="flex-none text-right text-soft">{d.times === 1 ? 'Once' : `${d.times} times`}, {mins(d.minutes)}</span></li>)}</ul></> : <Empty>None logged in this period.</Empty>}
    {fun.length > 0 && <p className="mt-3 text-soft">{fun.length} planned {fun.length === 1 ? 'break' : 'breaks'}, {kept === fun.length ? (fun.length === 1 ? 'kept to its time' : 'all kept to their time') : `${kept} kept to the time you set`}.</p>}</>;
};
