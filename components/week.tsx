import Link from 'next/link';
import { Icon } from './icons.tsx';
import { Block } from './ui.tsx';
import type { Row } from '@/lib/db.ts';
import { nice, range, shift, weekStart } from '@/lib/dates.ts';
import { OUTCOME, type State } from '@/lib/labels.ts';

const RESULT: Record<string, State> = { victory: 'verified', partial: 'completed', missed: 'missed' };
/** Moves between days. Each day already shows how it went. */
export function Week({ date, now, days }: { date: string; now: string; days: Row[] }) {
  const from = weekStart(date), by = new Map(days.map(d => [d.date, d])), far = shift(now, 7), step = (to: string, name: 'left' | 'right', label: string, off = false) => off ? <span className="icon-btn opacity-30 max-sm:!w-7"><Icon name={name} /></span> : <Link href={`/missions?date=${to}`} aria-label={label} className="icon-btn max-sm:!w-7"><Icon name={name} /></Link>;
  return <nav aria-label="Days of this week" className="flex items-center gap-0.5 sm:gap-2">{step(shift(date, -7), 'left', 'A week earlier')}
    <ol className="grid flex-1 grid-cols-7 gap-0.5 sm:gap-1.5">{range(from, shift(from, 6)).map(d => { const x = by.get(d), on = d === date, state: State | null = x?.outcome ? RESULT[x.outcome] : x?.committed_at ? 'running' : x?.tasks && !x.rest ? 'planned' : null, off = d > far;
      const body = <><span className="text-sm text-soft">{nice(d, { weekday: 'short' })}</span><span className={`text-xl leading-none ${on ? 'font-bold' : d === now ? 'font-bold underline decoration-2 underline-offset-4' : 'font-medium'}`}>{+d.slice(8)}</span><span className="grid h-3.5 w-full max-w-11 items-center">{state ? <Block state={state} size={0} className="h-3.5 !border-[1.25px]" /> : <i className={`mx-auto block bg-faint ${x?.rest ? 'h-0.5 w-3.5' : 'size-1 rounded-full'}`} />}</span></>;
      const say = `${d === now ? ', today' : ''}, ${x?.outcome ? OUTCOME[x.outcome as keyof typeof OUTCOME] : x?.committed_at ? 'plan locked' : x?.rest ? 'day off' : x?.tasks ? 'draft' : 'no plan'}`, cls = `grid justify-items-center gap-2 rounded-lg px-1 pt-2 pb-2.5 ${on ? 'bg-raise' : ''}`;
      return <li key={d}>{off ? <span className={`${cls} opacity-40`}>{body}</span> : <Link href={d === now ? '/missions' : `/missions?date=${d}`} aria-current={on ? 'date' : undefined} className={`${cls} hover:bg-raise`}>{body}<span className="sr-only">{say}</span></Link>}</li>; })}</ol>
    {step(shift(date, 7) > far ? far : shift(date, 7), 'right', 'A week later', weekStart(far) <= from)}</nav>;
}
