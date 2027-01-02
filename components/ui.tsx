import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { PRIORITY_WEIGHT } from '@/lib/score.ts';
import { stateOf, stateText, type State } from '@/lib/labels.ts';
import type { Row } from '@/lib/db.ts';

/** The one mark of this system: an outline to prove, chalk for a claim, solid for proof. `seen`: a public link anyone can open. */
export const Block = ({ state, size = 20, fill = 0, seen, className = '', style }: { state: State; size?: number; fill?: number; seen?: boolean; className?: string; style?: CSSProperties }) =>
  <span aria-hidden="true" className={`blk ${className}`} data-s={state} data-public={seen || undefined} style={{ ...(size ? { width: Math.round(size * 0.88), height: size } : {}), '--fill': fill > 0 ? `${Math.round(Math.min(1, fill) * 100)}%` : '-20px', ...style } as CSSProperties} />;
export const blockOf = (t: Row, closed = false) => ({ state: stateOf(t as any, closed), seen: t.level === 'independently_verifiable' && t.status === 'completed', fill: t.minutes / t.est_minutes });

const counts = (tasks: Row[]) => { const done = tasks.filter(t => t.status === 'completed'); return { all: tasks.length, done: done.length, proved: done.filter(t => stateOf(t as any) === 'verified').length }; };
/** The day as one bar. A block is as wide as the task counts in the score. With labels, each block opens its task. */
export function DayBar({ tasks, closed = false, labels = false, height = 52, open }: { tasks: Row[]; closed?: boolean; labels?: boolean; height?: number; open?: (id: string) => void }) {
  const c = counts(tasks), wide = (t: Row) => ({ flex: `${PRIORITY_WEIGHT[t.priority]} 1 0` }), block = (t: Row) => <Block {...blockOf(t, closed)} size={0} style={{ height }} />;
  if (!labels) return <div role="img" aria-label={`${c.all} commitments: ${c.proved} verified, ${c.done - c.proved} only claimed, ${c.all - c.done} open`} className="flex gap-1.5">{tasks.map(t => <span key={t.id} className="min-w-0" style={wide(t)}>{block(t)}</span>)}</div>;
  return <ul className="flex gap-1.5">{tasks.map(t => {
    const body = <>{block(t)}<span className={`hidden text-sm leading-tight text-soft ${PRIORITY_WEIGHT[t.priority] > 1 ? 'md:line-clamp-2' : 'truncate md:block'}`}>{t.title}</span></>, rest = { title: t.title, 'aria-label': `${t.title}: ${stateText(t as any, closed)}`, className: 'grid w-full content-start gap-2 text-left' };
    return <li key={t.id} className="min-w-0" style={wide(t)}>{open ? <button type="button" onClick={() => open(t.id)} {...rest}>{body}</button> : <Link href={`/missions?${t.date ? `date=${t.date}&` : ''}task=${t.id}`} scroll={false} {...rest}>{body}</Link>}</li>;
  })}</ul>;
}
/** "1 of 6 verified, 2 only claimed." The day in one sentence. */
export function DayLine({ tasks }: { tasks: Row[] }) {
  const c = counts(tasks), claimed = c.done - c.proved;
  return <p><strong className="font-semibold">{c.proved} of {c.all} verified</strong>{claimed > 0 && <span className="text-soft">, {claimed} only claimed</span>}{c.all > c.done && <span className="text-soft">, {c.all - c.done} still open</span>}.</p>;
}
export const Head = ({ title, children, aside }: { title: ReactNode; children?: ReactNode; aside?: ReactNode }) =>
  <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4"><div className="grid gap-2.5"><h1>{title}</h1>{children && <div className="max-w-[62ch] text-soft">{children}</div>}</div>{aside}</header>;
export const Section = ({ title, aside, children, id, className = '' }: { title: ReactNode; aside?: ReactNode; children: ReactNode; id?: string; className?: string }) =>
  <section id={id} className={`min-w-0 scroll-mt-24 ${className}`}><div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1"><h2>{title}</h2>{aside}</div>{children}</section>;
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => <div className="grid max-w-[54ch] justify-items-start gap-4 py-2 text-soft"><p>{children}</p>{action}</div>;
/** Verified, claimed and open work as one bar. */
export const Bar3 = ({ proven, claimed, open, label, height = 18 }: { proven: number; claimed: number; open: number; label: string; height?: number }) =>
  <div role="img" aria-label={label} className="flex gap-1">{([[proven, 'verified'], [claimed, 'completed'], [open, 'planned']] as const).map(([n, s]) => n > 0 && <Block key={s} state={s} size={0} style={{ height, flex: `${n} 1 0` }} />)}</div>;
/** `missed`: on a closed day, what was not done is struck through. */
export const Legend = ({ missed, open }: { missed?: boolean; open?: boolean }) => <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-soft">{([['verified', 'Verified'], ['completed', 'Claimed'], ...(open ? [['planned', 'Still open']] : []), [missed ? 'missed' : 'planned', 'Not done']] as [State, string][]).map(([s, l]) => <li key={s} className="inline-flex items-center gap-2"><Block state={s} size={15} />{l}</li>)}</ul>;
/** Facts about one thing, in a row that wraps. */
export const Facts = ({ items, className = '' }: { items: (ReactNode | false | null | undefined)[]; className?: string }) => <p className={`flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-soft ${className}`}>{items.filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</p>;
