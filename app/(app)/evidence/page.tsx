import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons.tsx';
import { ProveButton } from '@/components/prove.tsx';
import { Block, Empty, Facts } from '@/components/ui.tsx';
import { Gallery, type Item } from '@/components/vault.tsx';
import { requireUser } from '@/lib/session.ts';
import { findEvidence, getDay, getReport, PAGE } from '@/lib/queries.ts';
import { CATEGORIES, hasProof, type Category } from '@/lib/score.ts';
import { KINDS, STATUS } from '@/lib/labels.ts';
import { isDay, nice, shift, today } from '@/lib/dates.ts';
import { Filters } from './filters.tsx';
export const metadata: Metadata = { title: 'Evidence Vault' };
const FULL = { day: 'numeric', month: 'short', year: 'numeric' } as const, SPANS: Record<number, string> = { 7: '7 days', 30: '30 days', 90: '90 days', 365: 'One year' };

export default async function Vault({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), sp = await searchParams, get = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).trim() : '', done = get('view') === 'accomplished', now = today(), { day, tasks } = await getDay(u.id, now);
  const choices = day.committed_at ? tasks.filter(t => t.status !== 'completed' || !hasProof(t as any)).map(t => ({ id: t.id, title: t.title, done_definition: t.done_definition, status: t.status })) : [];
  return <div className="grid gap-8">
    <header className="grid gap-5"><div className="flex flex-wrap items-center justify-between gap-4"><h1>Evidence Vault</h1><ProveButton choices={choices} label={<><Icon name="plus" size={18} />Add evidence</>} className="btn btn-now" /></div>
      <nav aria-label="Vault view" className="seg"><Link href="/evidence" aria-current={done ? undefined : 'page'}>Everything</Link><Link href="/evidence?view=accomplished" aria-current={done ? 'page' : undefined}>What I accomplished</Link></nav></header>
    {done ? <Accomplished uid={u.id} days={+(Object.keys(SPANS).find(s => s === get('days')) ?? 30)} /> : <Search uid={u.id} get={get} now={now} />}
  </div>;
}

async function Accomplished({ uid, days }: { uid: string; days: number }) {
  const now = today(), r = await getReport(uid, shift(now, 1 - days), now), finished = r.tasks.filter(t => t.status === 'completed'), proven = finished.filter(t => hasProof(t as any)), claims = finished.filter(t => !hasProof(t as any));
  const row = (t: typeof finished[number], state: 'verified' | 'completed', note: React.ReactNode) => <li key={t.id} className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-4 py-3.5"><Block state={state} seen={t.level === 'independently_verifiable'} className="mt-[3px]" /><div className="grid gap-0.5"><p className="text-[17px] leading-snug font-semibold">{t.title}</p>{note}</div></li>;
  return <div className="grid gap-9">
    <nav aria-label="Period" className="seg">{Object.entries(SPANS).map(([s, l]) => <Link key={s} href={`/evidence?view=accomplished&days=${s}`} scroll={false} aria-current={+s === days ? 'page' : undefined}>{l}</Link>)}</nav>
    {finished.length ? <p className="max-w-[40ch] text-2xl leading-snug">You finished {finished.length} {finished.length === 1 ? 'task' : 'tasks'} in {days === 365 ? 'the last year' : `the last ${days} days`}. {proven.length} {proven.length === 1 ? 'has' : 'have'} evidence{claims.length > 0 && `, and ${claims.length} ${claims.length === 1 ? 'rests' : 'rest'} on your word`}.</p> : <Empty>You finished no tasks in {days === 365 ? 'the last year' : `the last ${days} days`}.</Empty>}
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">{(Object.keys(CATEGORIES) as Category[]).map(c => { const list = proven.filter(t => t.category === c).reverse(); return list.length > 0 && <section key={c} className="min-w-0"><h2>{CATEGORIES[c]}</h2><ul className="rows mt-1">{list.map(t => row(t, 'verified', <><p className="text-soft">{t.done_definition}</p><Facts items={[nice(t.date, FULL), <Link key="e" className="link" href={`/evidence?task=${t.id}`}>See the evidence</Link>]} /></>))}</ul></section>; })}
      {claims.length > 0 && <section className="min-w-0"><h2>Only your word</h2><ul className="rows mt-1">{[...claims].reverse().map(t => row(t, 'completed', <Facts items={[nice(t.date, FULL), CATEGORIES[t.category as Category], t.self_report_ok && 'Agreed as self-report']} />))}</ul></section>}</div>
  </div>;
}

async function Search({ uid, get, now }: { uid: string; get: (k: string) => string; now: string }) {
  const pick = (k: string, all: object) => Object.hasOwn(all, get(k)) ? get(k) : '', day = (k: string) => isDay(get(k)) ? get(k) : '', task = /^[0-9a-f-]{36}$/.test(get('task')) ? get('task') : '';
  const f = { q: get('q').slice(0, 100), area: pick('area', CATEGORIES), type: pick('type', KINDS), status: pick('status', STATUS), from: day('from'), to: day('to') }, page = Math.min(9999, Math.max(0, parseInt(get('page')) || 0)), filtered = !!task || Object.values(f).some(Boolean);
  const { rows, total } = await findEvidence(uid, { search: f.q, category: f.area, kind: f.type, status: f.status, from: f.from, to: f.to, task, page });
  const to = (p: number) => '/evidence?' + new URLSearchParams(Object.entries({ task, ...f, page: p ? String(p) : '' }).filter(x => x[1]));
  return <>
    {task ? <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><p className="text-xl">{rows[0] ? <>Evidence for <strong className="font-semibold">{rows[0].task_title}</strong></> : 'Evidence for one task'}</p><Link href="/evidence" className="btn btn-sm">Show everything</Link></div> : <Filters now={now} all={f} areas={CATEGORIES} types={KINDS} states={STATUS} />}
    {rows.length ? <Gallery items={JSON.parse(JSON.stringify(rows)) as Item[]} months /> : <Empty>{filtered ? 'Nothing in the vault matches this. Try a wider period or fewer words.' : 'The vault is empty. Finish something today, photograph the result and add it here. In December this will be your record of the year.'}</Empty>}
    {total > 0 && <nav aria-label="Pages" className="flex flex-wrap items-center gap-3 border-t border-line pt-5">{page > 0 && <Link className="btn btn-sm" href={to(page - 1)}>Newer</Link>}<span className="text-soft">{total > PAGE ? `${page * PAGE + 1} to ${Math.min(total, (page + 1) * PAGE)} of ${total}` : `${total} ${total === 1 ? 'piece' : 'pieces'} of evidence${filtered ? ' match' + (total === 1 ? 'es' : '') : ''}`}</span>{(page + 1) * PAGE < total && <Link className="btn btn-sm" href={to(page + 1)}>Older</Link>}</nav>}
  </>;
}
