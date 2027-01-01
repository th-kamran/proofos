'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons.tsx';
import { shift } from '@/lib/dates.ts';
type F = { q: string; area: string; type: string; status: string; from: string; to: string };
type List = Record<string, string>;
/** Results follow what you type and pick. Everything is in the address, so a search can be bookmarked and Back works. */
export function Filters({ now, all, areas, types, states }: { now: string; all: F; areas: List; types: List; states: List }) {
  const router = useRouter(), [busy, start] = useTransition(), [q, setQ] = useState(all.q), [dates, setDates] = useState(false), sent = useRef(all.q), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const go = (patch: Partial<F>) => { const p = new URLSearchParams(Object.entries({ ...all, q: q.trim(), ...patch }).filter(x => x[1])); sent.current = p.get('q') ?? ''; start(() => router.replace(`/evidence${p.size ? `?${p}` : ''}`, { scroll: false })); };
  useEffect(() => { if (all.q !== sent.current) { sent.current = all.q; setQ(all.q); } }, [all.q]); // the address changed without this field, for example with Back
  const spans: Record<string, [string, string]> = { week: [shift(now, -6), ''], month: [shift(now, -29), ''], quarter: [shift(now, -89), ''], year: [`${now.slice(0, 4)}-01-01`, ''] }, span = dates ? 'dates' : !all.from && !all.to ? '' : Object.keys(spans).find(k => spans[k][0] === all.from && !all.to) ?? 'dates';
  const pick = (label: string, value: string, any: string, list: List, change: (v: string) => void) => <select aria-label={label} className={`field !min-h-11 !w-auto flex-none !py-1 !pl-3.5 font-medium ${value ? '!border-chalk' : '!border-line !bg-board text-soft'}`} value={value} onChange={e => change(e.target.value)}><option value="">{any}</option>{Object.entries(list).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>;
  const active = Object.values(all).some(Boolean);
  return <form role="search" className="grid gap-3" onSubmit={e => { e.preventDefault(); clearTimeout(timer.current); go({}); }}>
    <div className="relative"><Icon name="search" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-soft" /><input type="search" aria-label="Search the vault" className="field !min-h-13 !pl-12 !text-lg" value={q} maxLength={100} placeholder="Numericals, invoice, EV-2027-0012" enterKeyHint="search" autoComplete="off" onChange={e => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => go({ q: v.trim() }), 260); }} /></div>
    <div className="hide-bar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{pick('Area', all.area, 'Any area', areas, area => go({ area }))}{pick('Type', all.type, 'Any type', types, type => go({ type }))}{pick('Verification', all.status, 'Any status', states, status => go({ status }))}
      {pick('Period', span, 'Any time', { week: 'Last 7 days', month: 'Last 30 days', quarter: 'Last 90 days', year: 'This year', dates: 'Choose dates' }, k => { setDates(k === 'dates'); if (k !== 'dates') go(k ? { from: spans[k][0], to: '' } : { from: '', to: '' }); })}
      {active && <button type="button" className="btn btn-text btn-sm flex-none !min-h-11" onClick={() => { setQ(''); setDates(false); go({ q: '', area: '', type: '', status: '', from: '', to: '' }); }}>Clear</button>}</div>
    {span === 'dates' && <div className="flex flex-wrap gap-3"><label className="label">From<input type="date" className="field" value={all.from} max={all.to || undefined} onChange={e => go({ from: e.target.value })} /></label><label className="label">To<input type="date" className="field" value={all.to} min={all.from || undefined} onChange={e => go({ to: e.target.value })} /></label></div>}
    <span role="status" className="sr-only">{busy ? 'Searching' : ''}</span>
  </form>;
}
