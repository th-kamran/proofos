import { Block, Empty } from './ui.tsx';
import type { Row } from '@/lib/db.ts';
import { clock, dayOf, mins, TZ } from '@/lib/dates.ts';
import type { State } from '@/lib/labels.ts';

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
