import Link from 'next/link';
import { Block, Empty } from './ui.tsx';
import type { Row } from '@/lib/db.ts';
import { clock, dayOf, mins, nice, range, TZ } from '@/lib/dates.ts';
import { OUTCOME, type State } from '@/lib/labels.ts';

const hour = (d: Date | string) => { const [h, m] = new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h + m / 60; };
/** Where the day went, on a clock. Only time the timer recorded is drawn. */
export function DayClock({ entries, date, proved }: { entries: Row[]; date: string; proved: Set<string> }) {
  if (!entries.length) return <Empty>No time is recorded yet. Press Start on a task and its time shows up here.</Empty>;
  const spans = entries.map(e => ({ ...e, a: hour(e.started_at), b: dayOf(new Date(e.ended_at)) > date ? 24 : Math.max(hour(e.ended_at), hour(e.started_at) + 0.12) })) as (Row & { a: number; b: number })[];
  const from = Math.min(6, Math.floor(Math.min(...spans.map(s => s.a)))), to = Math.max(22, Math.ceil(Math.max(...spans.map(s => s.b)))), at = (h: number) => `${(h - from) / (to - from) * 100}%`, marks = Array.from({ length: 24 }, (_, i) => i).filter(h => h % 4 === 2 && h >= from && h <= to);
  const total = entries.reduce((a, e) => a + (+new Date(e.ended_at) - +new Date(e.started_at)) / 60000, 0), last = [...spans].reverse().slice(0, 4);
  return <div className="grid gap-4">
    <div role="img" aria-label={`${mins(total)} recorded between ${clock(entries[0].started_at)} and ${clock(entries.at(-1)!.ended_at)}`} className="relative mt-2 h-16 border-b-[1.5px] border-faint">
      {marks.map(h => <span key={h} className="absolute bottom-0 h-2 w-px bg-faint" style={{ left: at(h) }} />)}
      {spans.map(s => <Block key={s.id} state={(s.running ? 'running' : proved.has(s.task_id) ? 'verified' : 'completed') as State} size={0} fill={1} className="!absolute bottom-[5px] !rounded-[1.5px]" style={{ left: at(s.a), width: `max(7px, calc(${at(s.b)} - ${at(s.a)} - 2px))`, height: 44 }} />)}
    </div>
    <div aria-hidden="true" className="relative -mt-3 h-5 text-sm text-soft">{marks.map(h => <span key={h} className={`absolute ${h === from ? '' : h === to ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: at(h) }}>{h}:00</span>)}</div>
    <ul className="grid gap-1.5">{last.map(s => <li key={s.id} className="grid grid-cols-[6.9rem_minmax(0,1fr)_auto] gap-x-3"><span className="text-soft">{clock(s.started_at)} to {s.running ? 'now' : clock(s.ended_at)}</span><span className="truncate">{s.title}</span><span className="text-soft">{mins((+new Date(s.ended_at) - +new Date(s.started_at)) / 60000)}</span></li>)}</ul>
  </div>;
}

const RESULT: Record<string, State> = { victory: 'verified', partial: 'completed', missed: 'missed' };
/** The year as a wall planner: one row for each month, one block for each day. Nothing ever resets. */
export function Planner({ year, days, now }: { year: string; days: Row[]; now: string }) {
  const by = new Map(days.filter(d => d.committed_at).map(d => [d.date, d])), closed = days.filter(d => d.outcome), count = (o: string) => closed.filter(d => d.outcome === o).length;
  return <div className="grid gap-4">
    <p className="sr-only">{`${year}: ${count('victory')} victories, ${count('partial')} partial victories, ${count('missed')} missed days.`}</p><div aria-hidden="true" className="grid gap-[3px] sm:gap-1.5">{Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map(m => <div key={m} className="grid grid-cols-[2rem_repeat(31,minmax(0,1fr))] items-center gap-[2px] sm:grid-cols-[2.75rem_repeat(31,minmax(0,1fr))] sm:gap-1">
      <span className={`text-[13px] leading-none sm:text-sm ${now.startsWith(m) ? 'font-semibold' : 'text-soft'}`}>{nice(`${m}-01`, { month: 'short' })}</span>
      {range(`${m}-01`, new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10)).map(date => { const d = by.get(date), title = `${nice(date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${d?.outcome ? `${OUTCOME[d.outcome as keyof typeof OUTCOME]}, ${d.score.total} of 100` : d ? 'in progress' : date > now ? 'to come' : date === now ? 'today, not planned yet' : 'no plan'}`;
        return d ? <Link key={date} href={`/missions?date=${date}`} prefetch={false} tabIndex={-1} title={title} className="block"><Block state={d.outcome ? RESULT[d.outcome] : 'running'} size={0} fill={0} className="h-3.5 max-sm:!border sm:h-[22px]" /></Link>
          : <span key={date} title={title} className="grid h-3.5 place-items-center sm:h-[22px]"><i className={`block rounded-full ${date === now ? 'size-2 bg-chalk' : date > now ? 'size-[3px] bg-line' : 'size-[3px] bg-faint'}`} /></span>; })}</div>)}</div>
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{([['verified', 'Victory'], ['completed', 'Partial victory'], ['missed', 'Missed']] as const).map(([s, l]) => <li key={s} className="inline-flex items-center gap-2"><Block state={s} size={15} />{l}</li>)}<li className="inline-flex items-center gap-2"><i className="block size-[5px] rounded-full bg-faint" />No plan</li></ul>
    {closed.length > 0 && <details><summary className="link w-fit py-2 text-sm text-soft">Show as a table</summary><table className="table mt-1 text-sm"><thead><tr><th>Day</th><th>Result</th><th className="n">Score</th></tr></thead><tbody>{closed.map(d => <tr key={d.date}><td><Link className="link" prefetch={false} href={`/missions?date=${d.date}`}>{nice(d.date)}</Link></td><td>{OUTCOME[d.outcome as keyof typeof OUTCOME]}</td><td className="n">{d.score.total}</td></tr>)}</tbody></table></details>}
  </div>;
}
