import Link from 'next/link';
import { Block } from './ui.tsx';
import { YearDrawing } from './year-map.tsx';
import type { Consistency } from '@/lib/consistency.ts';
import type { Mark } from '@/lib/picture.ts';
import { nice } from '@/lib/dates.ts';
import { OUTCOME, type State } from '@/lib/labels.ts';

/** One letter for each day, see year-map.tsx. */
const LETTER: Record<Mark, string> = { victory: 'v', partial: 'p', missed: 'm', open: 'o', rest: 'r', none: 'n', ahead: 'a' };
/** Every day of the year as one block. On a phone a line is three weeks, on wider screens a column is one week. `plain`: only the calendar. `tall`: three weeks on a line everywhere. */
export function YearMap({ c, plain, tall, table }: { c: Pick<Consistency, 'year' | 'now' | 'days' | 'lead'> & Partial<Consistency>; plain?: boolean; tall?: boolean; table?: boolean }) {
  const closed = c.days.filter(d => d.score != null), last = c.days.findLastIndex(d => d.score != null);
  return <>
    {!plain && <p className="sr-only">{`${c.year}: ${c.victory} victories, ${c.partial} partial victories and ${c.missed} missed days.`}</p>}
    <YearDrawing year={c.year} now={c.now} lead={c.lead} marks={c.days.map(d => LETTER[d.mark]).join('')} scores={c.days.slice(0, last + 1).map(d => d.score)} plain={plain} tall={tall} />
    {!plain && <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-soft">{([['verified', c.victory, 'victory', 'victories'], ['completed', c.partial, 'partial victory', 'partial victories'], ['missed', c.missed, 'missed', 'missed']] as [State, number, string, string][]).map(([s, n, one, many]) => <li key={s} className="inline-flex items-center gap-2"><Block state={s} size={15} />{n} {n === 1 ? one : many}</li>)}{!!c.rests && <li className="inline-flex items-center gap-2"><i className="block h-0.5 w-2.5 bg-faint" />{c.rests} {c.rests === 1 ? 'day off' : 'days off'}</li>}<li className="inline-flex items-center gap-2"><i className="block size-[5px] rounded-full bg-faint" />No plan</li></ul>}
    {table && closed.length > 0 && <details className="mt-2"><summary className="link w-fit py-2 text-sm text-soft">Show as a table</summary><table className="table mt-1 text-sm"><thead><tr><th>Day</th><th>Result</th><th className="n">Score</th></tr></thead><tbody>{closed.map(d => <tr key={d.date}><td><Link className="link" prefetch={false} href={`/missions?date=${d.date}`}>{nice(d.date)}</Link></td><td>{OUTCOME[d.mark as keyof typeof OUTCOME]}</td><td className="n">{d.score}</td></tr>)}</tbody></table></details>}
  </>;
}
