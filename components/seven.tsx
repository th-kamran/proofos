import type { ReactNode } from 'react';
import { Block } from './ui.tsx';
import type { Seven } from '@/lib/seven.ts';
import { mins, nice } from '@/lib/dates.ts';
import type { State } from '@/lib/labels.ts';

const RESULT: Record<string, State> = { victory: 'verified', partial: 'completed', missed: 'missed' }, HIGH = 44;
type Day = Seven['days'][number];
/** The last seven days: one line for each number, one column for each day. Time, sleep and distractions are shaded like claims, because you enter them yourself. */
export function SevenDays({ w }: { w: Seven }) {
  const most = Math.max(1, ...w.days.map(d => d.proven + d.claimed + d.open)), top = (k: 'minutes' | 'lost') => Math.max(60, ...w.days.map(d => d[k])), long = (d: Day) => d.date === w.now ? 'today' : nice(d.date, { weekday: 'long' });
  const bar = (n: number | null, max: number, state: State = 'completed') => n ? <Block state={state} size={0} style={{ height: Math.max(4, n / max * HIGH) }} className="!border-[1.25px]" /> : null;
  const lines: [keyof Seven['lines'], (d: Day) => ReactNode, (d: Day) => string][] = [
    ['kept', d => d.proven + d.claimed + d.open ? <span className="grid gap-[2px]">{([[d.open, d.outcome ? 'missed' : 'planned'], [d.claimed, 'completed'], [d.proven, 'verified']] as [number, State][]).map(([n, s]) => n > 0 && <Block key={s} state={s} size={0} style={{ height: n / most * HIGH - 2 }} className="!border-[1.25px]" />)}</span> : null, d => d.proven + d.claimed + d.open ? `${d.proven + d.claimed} of ${d.proven + d.claimed + d.open}` : 'no plan'],
    ['score', d => d.score == null ? null : bar(Math.max(1, d.score), 100, RESULT[d.outcome ?? ''] ?? 'completed'), d => d.score == null ? 'none' : String(d.score)],
    ['time', d => bar(d.minutes, top('minutes')), d => mins(d.minutes)],
    ['sleep', d => bar(d.sleep, 10), d => d.sleep == null ? 'not recorded' : `${d.sleep} h`],
    ['lost', d => bar(d.lost, top('lost')), d => mins(d.lost)],
  ];
  if (w.empty) return <p className="text-soft">Nothing recorded yet. Work, sleep and results appear here as you go.</p>;
  return <div><ul className="rows border-b border-line">{lines.map(([k, draw, say]) => <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-5 py-3">
    <div><p className="text-xl leading-[1.1] font-semibold [font-stretch:84%]">{w.lines[k].value}</p><p className="mt-0.5 text-sm leading-snug text-soft">{w.lines[k].label}</p></div>
    <div role="img" aria-label={`By day: ${w.days.map(d => `${long(d)} ${say(d)}`).join(', ')}`} className="flex items-end gap-1.5" style={{ height: HIGH }}>{w.days.map(d => <span key={d.date} title={`${nice(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${say(d)}`} className="flex h-full w-[22px] flex-col justify-end sm:w-7">{draw(d) ?? <i className="mx-auto mb-0.5 block size-[3px] rounded-full bg-faint" />}</span>)}</div></li>)}</ul>
    <div aria-hidden="true" className="mt-1.5 flex justify-end gap-1.5 text-sm text-soft">{w.days.map(d => <span key={d.date} className={`w-[22px] text-center sm:w-7 ${d.date === w.now ? 'font-semibold text-chalk' : ''}`}>{nice(d.date, { weekday: 'short' }).slice(0, 2)}</span>)}</div></div>;
}
