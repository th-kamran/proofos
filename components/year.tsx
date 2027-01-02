import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Block } from './ui.tsx';
import type { Consistency } from '@/lib/consistency.ts';
import type { Mark } from '@/lib/picture.ts';
import { nice, shift } from '@/lib/dates.ts';
import { OUTCOME, type State } from '@/lib/labels.ts';

const LOOKS: Partial<Record<Mark, State>> = { victory: 'verified', partial: 'completed', missed: 'missed', open: 'running' };
const SAYS: Record<Mark, string> = { ...OUTCOME, open: 'in progress', rest: 'day off', none: 'no plan', ahead: 'to come' };
/** Every day of the year as one block. On a phone a line is three weeks, on wider screens a column is one week. `plain`: only the calendar, without links. `tall`: three weeks on a line everywhere. */
export function YearMap({ c, plain, tall, table }: { c: Pick<Consistency, 'year' | 'now' | 'days' | 'lead'> & Partial<Consistency>; plain?: boolean; tall?: boolean; table?: boolean }) {
  const place = (i: number) => { const at = c.lead + i, col = at % 21; return { '--r': Math.floor(at / 21) + 1, '--c': col + 2 + Math.floor(col / 7), '--w': Math.floor(at / 7) + 2, '--d': at % 7 + 2 } as CSSProperties; };
  const closed = c.days.filter(d => d.score != null);
  return <>
    {!plain && <p className="sr-only">{`${c.year}: ${c.victory} victories, ${c.partial} partial victories and ${c.missed} missed days.`}</p>}
    <div aria-hidden="true" className={`year ${tall ? 'year-tall' : ''}`} style={{ '--weeks': Math.ceil((c.lead + c.days.length) / 7) } as CSSProperties}>
      {!tall && [0, 1, 2, 3, 4, 5, 6].map(i => <span key={i} className="year-name max-sm:hidden" style={{ '--w': 1, '--d': i + 2 } as CSSProperties}>{nice(shift(`${c.year}-01-01`, i - c.lead), { weekday: 'short' })}</span>)}
      {c.days.map((d, i) => d.date.endsWith('-01') && <span key={d.date} className={`year-name ${d.date.slice(0, 7) === c.now.slice(0, 7) ? 'font-semibold !text-chalk' : ''}`} style={{ ...place(i), '--c': 1, '--d': 1 } as CSSProperties}>{nice(d.date, { month: 'short' })}</span>)}
      {c.days.map((d, i) => { const s = LOOKS[d.mark], today = d.date === c.now, title = `${nice(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${today && !s ? 'today' : SAYS[d.mark]}${d.score == null ? '' : `, ${d.score} of 100`}`, mark = s ? <Block state={s} size={0} className="aspect-square h-auto !border-[1.25px]" /> : <i className={`year-${d.mark}`} />;
        return s && !plain ? <Link key={d.date} href={`/missions?date=${d.date}`} prefetch={false} tabIndex={-1} title={title} data-now={today || undefined} style={place(i)}>{mark}</Link> : <span key={d.date} title={title} data-now={today || undefined} style={place(i)}>{mark}</span>; })}
    </div>
    {!plain && <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-soft">{([['verified', c.victory, 'victory', 'victories'], ['completed', c.partial, 'partial victory', 'partial victories'], ['missed', c.missed, 'missed', 'missed']] as [State, number, string, string][]).map(([s, n, one, many]) => <li key={s} className="inline-flex items-center gap-2"><Block state={s} size={15} />{n} {n === 1 ? one : many}</li>)}{!!c.rests && <li className="inline-flex items-center gap-2"><i className="block h-0.5 w-2.5 bg-faint" />{c.rests} {c.rests === 1 ? 'day off' : 'days off'}</li>}<li className="inline-flex items-center gap-2"><i className="block size-[5px] rounded-full bg-faint" />No plan</li></ul>}
    {table && closed.length > 0 && <details className="mt-2"><summary className="link w-fit py-2 text-sm text-soft">Show as a table</summary><table className="table mt-1 text-sm"><thead><tr><th>Day</th><th>Result</th><th className="n">Score</th></tr></thead><tbody>{closed.map(d => <tr key={d.date}><td><Link className="link" prefetch={false} href={`/missions?date=${d.date}`}>{nice(d.date)}</Link></td><td>{OUTCOME[d.mark as keyof typeof OUTCOME]}</td><td className="n">{d.score}</td></tr>)}</tbody></table></details>}
  </>;
}
