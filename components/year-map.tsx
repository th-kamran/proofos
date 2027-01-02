'use client';
import { useId, useState, type PointerEvent, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { nice, shift } from '@/lib/dates.ts';
import { OUTCOME } from '@/lib/labels.ts';

/** One letter for each day keeps a whole year as short as a sentence: victory, partial, missed, open, rest, no plan, ahead. */
const SAYS: Record<string, string> = { v: OUTCOME.victory, p: OUTCOME.partial, m: OUTCOME.missed, o: 'in progress', r: 'day off', n: 'no plan', a: 'to come' }, CELL = 18;
type Way = { at: (i: number) => [number, number]; size: (n: number) => [number, number]; find: (x: number, y: number) => number };
/** Three weeks on a line, with a little air between them, for narrow places. */
const lines = (gap: number, air: number): Way => { const step = CELL + gap, left = (c: number) => c * step + Math.floor(c / 7) * air; return { at: i => [left(i % 21), Math.floor(i / 21) * step], size: n => [left(20) + CELL, Math.ceil(n / 21) * step - gap], find: (x, y) => { for (let c = 20; c >= 0; c--) if (x >= left(c)) return Math.floor(y / step) * 21 + c; return -1; } }; };
/** One week in a column, for wide places. */
const weeks = (gap: number): Way => { const step = CELL + gap; return { at: i => [Math.floor(i / 7) * step, i % 7 * step], size: n => [Math.ceil(n / 7) * step - gap, 7 * step - gap], find: (x, y) => Math.floor(x / step) * 7 + Math.min(6, Math.floor(y / step)) }; };
/** The same hand-drawn strokes that shade a claimed block, as one line. */
const CHALK = [[-47, 1], [1, 49], [-41.8, 6.2], [6.2, 54.2], [-36.9, 11.1], [11.1, 59.1], [-31.2, 16.8], [16.8, 64.8], [-26.5, 21.5], [21.5, 69.5], [-20.6, 27.4], [27.4, 75.4], [-16, 32], [32, 80], [-9.9, 38.1], [38.1, 86.1], [-5.1, 42.9], [42.9, 90.9]].map(([a, b], i) => `M${a} 60Q${((a + b) / 2 + (i % 4 - 1.5) * .8).toFixed(1)} ${[31, 29.2, 30.6, 28.8][i % 4]} ${b} 0`).join('');

export type YearData = { year: string; now: string; lead: number; marks: string; scores: (number | null)[] };
/** Every day of a year, drawn as a handful of shapes. As elements of their own they would be more than seven hundred, which a slow phone needs a second for. */
export function YearDrawing({ plain, tall, ...d }: YearData & { plain?: boolean; tall?: boolean }) {
  return <div aria-hidden="true" className="text-[13px] leading-none whitespace-nowrap text-soft"><div className={tall ? '' : 'sm:hidden'}><Drawing {...d} plain={plain} way={tall ? lines(5, 8) : lines(4, 7)} names="left" /></div>{!tall && <div className="max-sm:hidden"><Drawing {...d} plain={plain} way={weeks(3.2)} names="top" /></div>}</div>;
}
function Drawing({ year, now, lead, marks, scores, way, names, plain }: YearData & { way: Way; names: 'left' | 'top'; plain?: boolean }) {
  const id = useId(), router = useRouter(), [tip, setTip] = useState<number | null>(null), [w, h] = way.size(lead + marks.length), top = names === 'top', first = `${year}-01-01`, date = (i: number) => shift(first, i), today = date(0) <= now && now <= date(marks.length - 1) ? [...marks].findIndex((_, i) => date(i) === now) : -1;
  const draw = (letters: string, shape: (x: number, y: number) => string) => { let s = ''; for (let i = 0; i < marks.length; i++) if (letters.includes(marks[i])) { const [x, y] = way.at(lead + i); s += shape(Math.round(x * 10) / 10, Math.round(y * 10) / 10); } return s; }, box = (x: number, y: number) => `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
  const dayAt = (e: MouseEvent | PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), i = way.find((e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * h) - lead; return i >= 0 && i < marks.length ? i : null; };
  const at = (i: number) => way.at(lead + i), [nx, ny] = today < 0 ? [0, 0] : at(today), thin = { vectorEffect: 'non-scaling-stroke' as const, strokeWidth: 1.25 }, pc = (a: number, b: number) => `${(a / b * 100).toFixed(2)}%`;
  return <div className={top ? 'pt-6 pl-10' : 'pl-8'}><div className="relative">
    <svg viewBox={`0 0 ${w} ${h}`} className="block w-full overflow-visible" fill="none" strokeLinejoin="round" style={{ cursor: tip != null && !plain && 'vpmo'.includes(marks[tip]) ? 'pointer' : undefined }} onPointerMove={plain ? undefined : e => { if (e.pointerType === 'mouse') setTip(dayAt(e)); }} onPointerLeave={plain ? undefined : () => setTip(null)}
      onClick={plain ? undefined : e => { const i = dayAt(e); if (i == null) return; if ('vpmo'.includes(marks[i])) router.push(`/missions?date=${date(i)}`); else setTip(i); }}>
      <defs><pattern id={id} width="48" height="60" patternUnits="userSpaceOnUse"><path d={CHALK} stroke="var(--chalk)" strokeWidth="1.6" /></pattern></defs>
      <path d={draw('a', box)} fill="var(--raise)" /><path d={draw('v', box)} fill="var(--chalk)" stroke="var(--chalk)" {...thin} /><path d={draw('p', box)} fill={`url(#${id})`} stroke="var(--chalk)" {...thin} /><path d={draw('o', box)} stroke="var(--chalk)" {...thin} />
      <path d={draw('m', box)} stroke="var(--line)" {...thin} /><path d={draw('m', (x, y) => `M${x} ${y}l${CELL} ${CELL}`)} stroke="var(--faint)" {...thin} /><path d={draw('n', (x, y) => `M${x + CELL / 2 - 2.2} ${y + CELL / 2}a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0`)} fill="var(--faint)" /><path d={draw('r', (x, y) => `M${x + 4.5} ${y + CELL / 2}h9`)} stroke="var(--faint)" strokeWidth="2.2" />
      {today >= 0 && <rect x={nx - 3.5} y={ny - 3.5} width={CELL + 7} height={CELL + 7} rx="4" stroke="var(--chalk)" vectorEffect="non-scaling-stroke" strokeWidth="2" />}
      <rect width={w} height={h} fill="transparent" />
    </svg>
    {[...marks].map((_, i) => { const k = date(i); if (!k.endsWith('-01')) return null; const [x, y] = at(i), name = nice(k, { month: 'short' }), here = k.slice(0, 7) === now.slice(0, 7) ? 'font-semibold text-chalk' : ''; return <span key={k} className={`absolute ${top ? '-top-5' : '-left-8 -translate-y-1/2'} ${here}`} style={top ? { left: pc(x, w) } : { top: pc(y + CELL / 2, h) }}>{name}</span>; })}
    {top && [0, 1, 2, 3, 4, 5, 6].map(i => <span key={i} className="absolute -left-10 -translate-y-1/2" style={{ top: pc(way.at(i)[1] + CELL / 2, h) }}>{nice(shift(first, i - lead), { weekday: 'short' })}</span>)}
    {tip != null && <span className="tip pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full" style={{ left: `clamp(70px, ${pc(at(tip)[0] + CELL / 2, w)}, calc(100% - 70px))`, top: `calc(${pc(at(tip)[1], h)} - 8px)` }}>{nice(date(tip), { weekday: 'short', day: 'numeric', month: 'short' })}: {tip === today && 'an'.includes(marks[tip]) ? 'today' : SAYS[marks[tip]].toLowerCase()}{scores[tip] != null && `, ${scores[tip]} of 100`}</span>}
  </div></div>;
}
