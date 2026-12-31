'use client';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ReactNode } from 'react';
import { Mark } from './ui.tsx';
import { nice } from '@/lib/dates.ts';

const axis = { stroke: 'var(--color-line)', tick: { fill: 'var(--color-muted)', fontSize: 13 }, tickLine: false } as const;
const Box = ({ title, children }: { title: string; children: ReactNode }) => <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm shadow-xl"><p className="font-semibold">{title}</p>{children}</div>;
const Frame = ({ height, children }: { height: number; children: ReactNode }) => <div className="[&_*]:outline-none [&_svg:focus-visible]:outline-2 [&_svg:focus-visible]:outline-ink" style={{ height }}><ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height }}>{children as any}</ResponsiveContainer></div>;
const Table = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => <details className="mt-2"><summary className="link w-fit py-2 text-sm text-muted">Show as a table</summary><table className="table mt-1 text-sm"><thead><tr>{head.map((h, i) => <th key={h} className={i ? 'n' : ''}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={i ? 'n' : ''}>{c}</td>)}</tr>)}</tbody></table></details>;

/* Same language as everywhere else: white is proven, grey is claimed, an outline is not done. */
const block = (fill: string, stroke?: string) => function Block({ x = 0, y = 0, width = 0, height = 0 }: any) { return height > 2 ? <rect x={x + (stroke ? 0.75 : 0)} y={y + 1} width={Math.max(1, width - (stroke ? 1.5 : 0))} height={height - 2} rx={3} fill={fill} stroke={stroke} strokeWidth={1.5} /> : null; };
const Proven = block('var(--color-ink)'), Claimed = block('var(--color-claim)'), Open = block('transparent', 'var(--color-claim)');
export type CommitPoint = { key: string; label: string; title: string; proven: number; claimed: number; open: number };
export function CommitChart({ data }: { data: CommitPoint[] }) {
  const most = Math.max(1, ...data.map(d => d.proven + d.claimed + d.open)), step = most <= 6 ? 1 : most <= 12 ? 2 : [5, 10, 20, 25, 50, 100, 200, 500].find(s => most / s <= 5) ?? 1000, ticks = Array.from({ length: Math.ceil(most / step) + 1 }, (_, i) => i * step);
  return <><Frame height={240}><BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: -28 }} barCategoryGap="22%" maxBarSize={44}>
    <CartesianGrid vertical={false} stroke="var(--color-line)" /><XAxis dataKey="label" {...axis} minTickGap={14} /><YAxis domain={[0, ticks.at(-1)!]} ticks={ticks} interval={0} {...axis} axisLine={false} />
    <Tooltip cursor={{ fill: 'var(--color-raised)', stroke: 'none', opacity: 0.6 }} isAnimationActive={false} content={({ active, payload }) => { const d = payload?.[0]?.payload as CommitPoint | undefined; return active && d ? <Box title={d.title}>{([['verified', d.proven, 'verified'], ['completed', d.claimed, 'claimed only'], ['planned', d.open, 'not done']] as const).map(([s, n, l]) => <p key={s} className="flex items-center gap-2"><Mark state={s} size={14} />{n} {l}</p>)}</Box> : null; }} />
    <Bar dataKey="proven" stackId="a" shape={<Proven />} isAnimationActive={false} /><Bar dataKey="claimed" stackId="a" shape={<Claimed />} isAnimationActive={false} /><Bar dataKey="open" stackId="a" shape={<Open />} isAnimationActive={false} />
  </BarChart></Frame><Table head={['', 'Verified', 'Claimed only', 'Not done']} rows={data.map(d => [d.title, d.proven, d.claimed, d.open])} /></>;
}
export type ScorePoint = { key: string; label: string; title: string; score: number | null };
export function ScoreChart({ data, note = 'Score' }: { data: ScorePoint[]; note?: string }) {
  return <><Frame height={220}><LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
    <CartesianGrid vertical={false} stroke="var(--color-line)" /><XAxis dataKey="label" {...axis} minTickGap={14} padding={{ left: 10, right: 10 }} /><YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} {...axis} axisLine={false} />
    <ReferenceLine y={70} stroke="var(--color-muted)" strokeDasharray="5 5" />
    <Tooltip cursor={{ stroke: 'var(--color-claim)' }} isAnimationActive={false} content={({ active, payload }) => { const d = payload?.[0]?.payload as ScorePoint | undefined; return active && d?.score != null ? <Box title={d.title}><p>{note} {d.score}</p></Box> : null; }} />
    <Line dataKey="score" type="linear" stroke="var(--color-ink)" strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={{ r: 4, fill: 'var(--color-ink)', stroke: 'var(--color-bg)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--color-ink)', stroke: 'var(--color-bg)', strokeWidth: 2 }} />
  </LineChart></Frame><Table head={['', note]} rows={data.filter(d => d.score != null).map(d => [d.title, d.score!])} /></>;
}
export function MetricChart({ name, start, target, points }: { name: string; start: number; target: number; points: { date: string; value: number; note: string }[] }) {
  const data = points.map(p => ({ ...p, at: +new Date(p.date + 'T00:00:00Z') })), lo = Math.min(start, target, ...points.map(p => p.value)), hi = Math.max(start, target, ...points.map(p => p.value));
  return <><Frame height={180}><LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -10 }}>
    <CartesianGrid vertical={false} stroke="var(--color-line)" /><XAxis dataKey="at" type="number" scale="time" domain={['dataMin', 'dataMax']} {...axis} minTickGap={40} tickFormatter={v => nice(new Date(v).toISOString().slice(0, 10))} /><YAxis domain={[lo, hi]} reversed={target < start} {...axis} axisLine={false} />
    <ReferenceLine y={target} stroke="var(--color-muted)" strokeDasharray="5 5" label={{ value: `Target ${target}`, position: 'insideTopLeft', fill: 'var(--color-muted)', fontSize: 13 }} />
    <Tooltip cursor={{ stroke: 'var(--color-claim)' }} isAnimationActive={false} content={({ active, payload }) => { const d = payload?.[0]?.payload as (typeof data)[number] | undefined; return active && d ? <Box title={nice(d.date, { day: 'numeric', month: 'short', year: 'numeric' })}><p>{name} {d.value}</p>{d.note && <p className="text-muted">{d.note}</p>}</Box> : null; }} />
    <Line dataKey="value" type="linear" stroke="var(--color-ink)" strokeWidth={2} isAnimationActive={false} dot={{ r: 4, fill: 'var(--color-ink)', stroke: 'var(--color-bg)', strokeWidth: 2 }} />
  </LineChart></Frame><Table head={['Date', name]} rows={points.map((p, i) => [`${i + 1}. ${nice(p.date)}`, p.value])} /></>;
}
