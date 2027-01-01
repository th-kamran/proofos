'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Tip } from './overlay.tsx';
import { Block } from './ui.tsx';
import { nice } from '@/lib/dates.ts';

const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => rows.length > 0 && <details className="mt-3"><summary className="link w-fit py-2 text-sm text-soft">Show as a table</summary><div className="overflow-x-auto"><table className="table mt-1 text-sm"><thead><tr>{head.map((h, i) => <th key={h} className={i ? 'n' : ''}>{h}</th>)}</tr></thead><tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, i) => <td key={i} className={i ? 'n' : ''}>{c}</td>)}</tr>)}</tbody></table></div></details>;
const few = (i: number, n: number) => n <= 12 || i === 0 || (i + 1) % 5 === 0; // 31 labels under 31 columns would run into each other

export type Column = { key: string; label: string; title: string; proven: number; claimed: number; open: number; closed: boolean; href?: string; now?: boolean };
/** Commitments over time. Up to a month, every block is one commitment. For a year, a column is one month and its parts are shares. */
export function Stacks({ data, single }: { data: Column[]; single: boolean }) {
  const all = (d: Column) => d.proven + d.claimed + d.open, most = Math.max(1, ...data.map(all)), room = 196, tight = data.length > 14, gap = tight ? 2 : 4, one = Math.min(30, (room - gap * (most - 1)) / most), says = (d: Column) => `${d.proven} verified, ${d.claimed} claimed, ${d.open} ${d.closed ? 'not done' : 'open'}`;
  const parts = (d: Column) => [['open', d.closed ? 'missed' : 'planned', d.open], ['claimed', 'completed', d.claimed], ['proven', 'verified', d.proven]] as const;
  return <div>
    <div aria-hidden="true" className={`flex items-end border-b-[1.5px] border-faint pb-1 ${tight ? 'gap-[3px]' : 'gap-2 sm:gap-3'}`} style={{ height: room + 6 }}>{data.map(d => {
      const body = single ? parts(d).flatMap(([k, s, n]) => Array.from({ length: n }, (_, i) => <Block key={k + i} state={s} size={0} className={tight ? '!border' : ''} style={{ height: one }} />)) : parts(d).map(([k, s, n]) => n > 0 && <Block key={k} state={s === 'missed' ? 'planned' : s} size={0} style={{ height: Math.max(4, n / most * (room - 10)) }} />), cls = 'flex h-full min-w-0 flex-1 flex-col justify-end';
      return <Tip key={d.key} text={<><strong className="block">{d.title}</strong>{all(d) ? says(d) : 'Nothing planned'}</>}>{d.href && all(d) > 0 ? <Link href={d.href} tabIndex={-1} prefetch={false} className={cls} style={{ gap }}>{body}</Link> : <span className={cls} style={{ gap }}>{body}</span>}</Tip>; })}</div>
    <div aria-hidden="true" className={`mt-1.5 flex text-sm text-soft ${tight ? 'gap-[3px]' : 'gap-2 sm:gap-3'}`}>{data.map((d, i) => <span key={d.key} className={`flex min-w-0 flex-1 justify-center whitespace-nowrap ${d.now ? 'font-semibold text-chalk' : ''}`}>{few(i, data.length) ? d.label : ''}</span>)}</div>
    <Table head={['', 'Verified', 'Claimed', 'Not done']} rows={data.filter(all).map(d => [d.title, d.proven, d.claimed, d.open])} />
  </div>;
}

export type Dot = { key: string; at: number; value: number | null; title: string; note?: string };
/** A chalk line over time. It breaks where nothing was recorded instead of guessing what was there. */
export function Plot({ dots, low, high, ticks, guide, labels, height = 196, name }: { dots: Dot[]; low: number; high: number; ticks: number[]; guide?: number; labels: { at: number; text: string; now?: boolean }[]; height?: number; name: string }) {
  const y = (v: number) => Math.max(0, Math.min(100, (v - low) / (high - low) * 100)), x = (a: number) => 2 + a * 96, runs: Dot[][] = [[]];
  for (const d of dots) if (d.value == null) runs.push([]); else runs.at(-1)!.push(d);
  return <div>
    <div aria-hidden="true" className="relative ml-10" style={{ height }}>
      {ticks.map(t => <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${y(t)}%` }}><span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-sm text-soft">{t}</span></div>)}
      {guide != null && <div className="absolute inset-x-0 border-t-[1.5px] border-dashed border-faint" style={{ bottom: `${y(guide)}%` }}><span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-sm font-semibold">{guide}</span></div>}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">{runs.filter(r => r.length > 1).map(r => <path key={r[0].key} d={r.map((d, i) => `${i ? 'L' : 'M'}${x(d.at)} ${100 - y(d.value!)}`).join('')} fill="none" stroke="var(--chalk)" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}</svg>
      {dots.map(d => d.value != null && <Tip key={d.key} text={<><strong className="block">{d.title}</strong>{name} {d.value}{d.note && <span className="block">{d.note}</span>}</>}><span className="absolute grid size-7 -translate-x-1/2 translate-y-1/2 place-items-center" style={{ left: `${x(d.at)}%`, bottom: `${y(d.value)}%` }}><i className={`block rounded-full bg-chalk shadow-[0_0_0_2.5px_var(--board)] ${dots.length > 14 ? 'size-2' : 'size-2.5'}`} /></span></Tip>)}
    </div>
    <div aria-hidden="true" className="relative mt-2 ml-10 h-5 text-sm text-soft">{labels.map(l => <span key={l.at} className={`absolute -translate-x-1/2 whitespace-nowrap ${l.now ? 'font-semibold text-chalk' : ''}`} style={{ left: `${x(l.at)}%` }}>{l.text}</span>)}</div>
    <Table head={['', name]} rows={dots.filter(d => d.value != null).map(d => [d.title, d.value!])} />
  </div>;
}
export type ScorePoint = { key: string; label: string; title: string; score: number | null; now?: boolean };
export const ScorePlot = ({ data, name = 'Score' }: { data: ScorePoint[]; name?: string }) => { const at = (i: number) => data.length > 1 ? i / (data.length - 1) : 0.5; return <Plot name={name} low={0} high={100} ticks={[0, 50, 100]} guide={70} dots={data.map((d, i) => ({ key: d.key, at: at(i), value: d.score, title: d.title }))} labels={data.map((d, i) => ({ at: at(i), text: few(i, data.length) ? d.label : '', now: d.now })).filter(l => l.text)} />; };
/** One goal's number. Up is always towards the target, so a falling class rank climbs. */
export function MetricPlot({ name, start, target, points }: { name: string; start: number; target: number; points: { date: string; value: number; note: string }[] }) {
  const t = (d: string) => +new Date(d + 'T00:00:00Z'), from = t(points[0].date), to = t(points.at(-1)!.date), at = (d: string) => to > from ? (t(d) - from) / (to - from) : 0.5, values = points.map(p => p.value), up = target > start, low = up ? Math.min(start, ...values) : Math.max(start, ...values), high = up ? Math.max(target, ...values) : Math.min(target, ...values);
  return <Plot name={name} low={low} high={high} height={150} ticks={[low, high]} guide={high !== target ? target : undefined} dots={points.map((p, i) => ({ key: String(i), at: at(p.date), value: p.value, title: nice(p.date, { day: 'numeric', month: 'short', year: 'numeric' }), note: p.note }))} labels={to > from ? [{ at: 0, text: nice(points[0].date) }, { at: 1, text: nice(points.at(-1)!.date) }] : [{ at: 0.5, text: nice(points[0].date) }]} />;
}
export const Note = ({ children }: { children: ReactNode }) => <p className="mb-4 text-sm text-soft">{children}</p>;
