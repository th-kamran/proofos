import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirm } from '@/components/form.tsx';
import { EvidenceDialog } from '@/components/tasks.tsx';
import { Cat, Empty, Mark } from '@/components/ui.tsx';
import { requireUser } from '@/lib/session.ts';
import { findEvidence, getReport, PAGE } from '@/lib/queries.ts';
import { CATEGORIES, hasProof, type Category } from '@/lib/score.ts';
import { KINDS, STATUS } from '@/lib/labels.ts';
import { clock, dayOf, isDay, nice, shift, today } from '@/lib/dates.ts';
import type { Row } from '@/lib/db.ts';
import { Filters } from './filters.tsx';
export const metadata: Metadata = { title: 'Evidence Vault' };
const FULL = { day: 'numeric', month: 'short', year: 'numeric' } as const, SPANS = [7, 30, 90, 365];

export default async function Vault({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), sp = await searchParams, get = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).trim() : '', done = get('view') === 'accomplished';
  return <div className="grid gap-8">
    <header className="grid gap-5"><div className="flex flex-wrap items-center justify-between gap-4"><h1>Evidence Vault</h1><EvidenceDialog className="btn btn-main" /></div>
      <nav aria-label="Vault view" className="seg"><Link href="/evidence" aria-current={done ? undefined : 'page'}>All evidence</Link><Link href="/evidence?view=accomplished" aria-current={done ? 'page' : undefined}>What I accomplished</Link></nav></header>
    {done ? <Accomplished uid={u.id} days={SPANS.find(s => String(s) === get('days')) ?? 30} /> : <Search uid={u.id} get={get} />}
  </div>;
}

async function Accomplished({ uid, days }: { uid: string; days: number }) {
  const now = today(), from = shift(now, 1 - days), r = await getReport(uid, from, now), finished = r.tasks.filter(t => t.status === 'completed'), proven = finished.filter(t => hasProof(t as any)), claims = finished.filter(t => !hasProof(t as any));
  return <>
    <nav aria-label="Period" className="seg">{SPANS.map(s => <Link key={s} href={`/evidence?view=accomplished&days=${s}`} aria-current={s === days ? 'page' : undefined}>{s === 365 ? 'One year' : `${s} days`}</Link>)}</nav>
    {finished.length ? <p className="max-w-[60ch] text-xl leading-snug">In the last {days} days you completed {finished.length} {finished.length === 1 ? 'task' : 'tasks'}. {proven.length} {proven.length === 1 ? 'is' : 'are'} backed by evidence, and {claims.length} {claims.length === 1 ? 'rests' : 'rest'} on your word.</p> : <Empty>No completed tasks in the last {days} days.</Empty>}
    {(Object.keys(CATEGORIES) as Category[]).map(c => { const list = proven.filter(t => t.category === c).reverse(); return list.length > 0 && <section key={c}><h2 className="mb-1"><Cat c={c} /></h2><ul className="rows">{list.map(t => <li key={t.id} className="flex gap-3 py-3"><Mark state="verified" /><div><p className="font-medium">{t.title}</p><p className="text-muted">{t.done_definition}</p><p className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{nice(t.date, FULL)}</span><Link className="link" href={`/evidence?task=${t.id}`}>See the evidence</Link></p></div></li>)}</ul></section>; })}
    {claims.length > 0 && <section><h2 className="mb-1">Only your word</h2><ul className="rows">{[...claims].reverse().map(t => <li key={t.id} className="flex gap-3 py-3"><Mark state="completed" /><p>{t.title}<span className="block text-sm text-muted">{nice(t.date, FULL)}{t.self_report_ok && ', agreed as self-report'}</span></p></li>)}</ul></section>}
  </>;
}

async function Search({ uid, get }: { uid: string; get: (k: string) => string }) {
  const pick = (k: string, all: object) => Object.hasOwn(all, get(k)) ? get(k) : '', day = (k: string) => isDay(get(k)) ? get(k) : '', task = /^[0-9a-f-]{36}$/.test(get('task')) ? get('task') : '';
  const f = { search: get('q'), category: pick('area', CATEGORIES), kind: pick('type', KINDS), status: pick('status', STATUS), from: day('from'), to: day('to') }, page = Math.min(9999, Math.max(0, parseInt(get('page')) || 0)), filtered = !!task || Object.values(f).some(Boolean);
  const { rows, total } = await findEvidence(uid, { ...f, task, page });
  const to = (p: number) => '/evidence?' + new URLSearchParams(Object.entries({ task, q: f.search, area: f.category, type: f.kind, status: f.status, from: f.from, to: f.to, page: p ? String(p) : '' }).filter(x => x[1]));
  const select = (name: string, label: string, value: string, all: Record<string, string>, cls = '') => <label className={`label ${cls}`}>{label}<select name={name} className="field" defaultValue={value}><option value="">All</option>{Object.entries(all).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;
  return <>
    {task ? <p className="flex flex-wrap items-center gap-4"><span>Evidence for one task{rows[0] && `: ${rows[0].task_title}`}</span><Link href="/evidence" className="btn">Show everything</Link></p>
      : <form key={JSON.stringify(f)} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-4 lg:gap-x-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
        <label className="label">Search<input name="q" type="search" className="field" defaultValue={f.search} maxLength={100} placeholder="Numericals, invoice, EV-2027-0012" /></label>
        <Filters active={!!(f.category || f.kind || f.status || f.from || f.to)}>
          {select('area', 'Area', f.category, CATEGORIES)}{select('type', 'Type', f.kind, KINDS)}{select('status', 'Verification', f.status, STATUS, 'col-span-2 lg:col-span-1')}
          <label className="label">From<input name="from" type="date" className="field" defaultValue={f.from} /></label><label className="label lg:col-span-2">To<input name="to" type="date" className="field" defaultValue={f.to} /></label>
        </Filters>
        <button className="btn col-span-2 lg:col-span-1 lg:justify-self-start">Search</button>
      </form>}
    <div><p className="text-muted">{total} {total === 1 ? 'item' : 'items'}{filtered && !task && <> match. <Link href="/evidence" className="link">Clear the search</Link></>}</p>
      {rows.length ? <ul className="rows">{rows.map(e => <Item key={e.id} e={e} />)}</ul> : <Empty>{filtered ? 'Nothing in the vault matches this. Try a wider date range or fewer words.' : 'The vault is empty. Finish something today, photograph the result and add it here. In December this will be your record of the year.'}</Empty>}</div>
    {total > PAGE && <nav aria-label="Pages" className="flex items-center gap-3">{page > 0 && <Link className="btn" href={to(page - 1)}>Newer</Link>}<span className="text-muted">Page {page + 1} of {Math.ceil(total / PAGE)}</span>{(page + 1) * PAGE < total && <Link className="btn" href={to(page + 1)}>Older</Link>}</nav>}
  </>;
}

function Item({ e }: { e: Row }) {
  const image = e.kind === 'image' && e.file_id;
  return <li className="flex gap-4 py-5 sm:gap-5">
    {image && <a href={`/api/files/${e.file_id}`} target="_blank" rel="noreferrer" className="flex-none self-start">
      {/* eslint-disable-next-line @next/next/no-img-element -- private file, so the public image optimiser cannot fetch it */}
      <img src={`/api/files/${e.file_id}?thumb=1`} alt={`Open full photo: ${e.description}`} loading="lazy" className="size-20 rounded-lg bg-raised object-cover sm:size-28" /></a>}
    <div className="grid min-w-0 flex-1 content-start gap-1.5">
      <h3 className="text-[17px] leading-snug">{e.description}</h3>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted"><span>{e.code}</span><span>{nice(e.date, FULL)}</span><Cat c={e.category} /><span>{KINDS[e.kind as keyof typeof KINDS]}</span></p>
      {e.task_title && <p><span className="text-muted">Proves: </span><Link className="link" href={`/missions?date=${e.task_date}`}>{e.task_title}</Link></p>}
      {e.url && <p><a href={e.url} target="_blank" rel="noopener noreferrer" className="link">{e.url}</a></p>}
      {e.file_id && !image && <p><a href={`/api/files/${e.file_id}`} className="link">Download {e.file_name}</a> <span className="text-sm text-muted">({Math.max(1, Math.round(e.size / 1024))} KB)</span></p>}
      {e.body && <details><summary className="link w-fit py-1">Read it</summary><p className="mt-2 max-w-[75ch] whitespace-pre-wrap">{e.body}</p></details>}
      <p className="flex gap-2 text-sm"><Mark state={e.status === 'self_reported' ? 'completed' : 'verified'} size={18} /><span><strong className="font-semibold">{STATUS[e.status as keyof typeof STATUS]}.</strong> <span className="text-muted">{e.status_note} Submitted {nice(dayOf(new Date(e.submitted_at)), FULL)} at {clock(e.submitted_at)}{e.after_close && ', after the day was closed'}.</span></span></p>
      {!e.locked && <div className="-ml-2"><Confirm op="removeEvidence" values={{ id: e.id }} label="Delete" question={`Delete ${e.code} for good? This cannot be undone.`} yes="Delete evidence" /></div>}
    </div>
  </li>;
}
