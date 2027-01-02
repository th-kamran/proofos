'use client';
import { Fragment, useState } from 'react';
import { Icon, type IconName } from './icons.tsx';
import { useSheet } from './overlay.tsx';
import { Viewer } from './panels.tsx';
import { Block } from './ui.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import { KINDS, STATUS } from '@/lib/labels.ts';
import { clock, nice } from '@/lib/dates.ts';

export type Item = { id: string; code: string; date: string; category: Category; kind: keyof typeof KINDS; description: string; body: string; url: string | null; file_id: string | null; status: keyof typeof STATUS; status_note: string; submitted_at: string; task_title: string | null; task_date: string | null; locked: boolean; file_name: string | null; size: number | null; after_close: boolean; checks?: { name: string; verdict: 'agree' | 'question'; note: string; at: string }[] | null };
export const GLYPH: Record<Item['kind'], IconName> = { image: 'camera', document: 'file', link: 'link', text: 'pen', manual: 'word' };
export const host = (u: string | null) => { try { return new URL(u ?? '').host.replace(/^www\./, ''); } catch { return ''; } };
export const markOf = (e: Pick<Item, 'status'>) => ({ state: e.status === 'self_reported' ? 'completed' as const : 'verified' as const, seen: e.status === 'independently_verifiable' });

/** Proof is something to look at: a photo shows itself, writing shows its first lines, a link shows where it leads. */
function Face({ e }: { e: Item }) {
  // eslint-disable-next-line @next/next/no-img-element -- private file, so the public image optimiser cannot fetch it
  if (e.kind === 'image' && e.file_id) return <img src={`/api/files/${e.file_id}?thumb=1`} alt="" loading="lazy" className="size-full bg-sink object-cover" />;
  const text = e.kind === 'text' || e.kind === 'manual';
  return <span className={`flex size-full flex-col bg-sink p-3.5 text-left ${text ? '' : 'justify-between'}`}><Icon name={GLYPH[e.kind]} size={18} className={`text-faint ${text ? 'mb-2' : ''}`} />{text ? <span className="line-clamp-6 text-sm leading-snug text-soft">{e.body}</span> : <span className="line-clamp-3 font-medium break-all">{e.kind === 'link' ? host(e.url) : e.file_name}</span>}</span>;
}
export function Gallery({ items, className = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5', quiet, months }: { items: Item[]; className?: string; quiet?: boolean; months?: boolean }) {
  const [at, setAt] = useState(0), view = useSheet(), [seen, setSeen] = useState(false), e = view.open ? items[at] : undefined; // Back closes the viewer
  return <><ul className={`grid gap-x-3 gap-y-6 ${className}`}>{items.map((x, i) => <Fragment key={x.id}>{months && x.date.slice(0, 7) !== items[i - 1]?.date.slice(0, 7) && <li className={`col-span-full ${i ? 'mt-6' : ''}`}><h2>{nice(x.date, { month: 'long', year: 'numeric' })}</h2></li>}<li className={`min-w-0 ${i > 11 ? 'later-item' : ''}`}><button type="button" className="group grid w-full gap-2.5 text-left" onClick={() => { setAt(i); setSeen(true); view.show(); }}><span className="sr-only">Open: {quiet && x.description}</span>
    <span aria-hidden="true" className="block aspect-square overflow-hidden rounded-[5px] transition-transform duration-150 ease-out group-active:scale-[.98]"><Face e={x} /></span>
    {!quiet && <span className="grid grid-cols-[14px_minmax(0,1fr)] gap-x-2.5"><Block {...markOf(x)} size={15} className="mt-0.5" /><span className="min-w-0"><span className="line-clamp-2 leading-snug font-medium">{x.description}</span><span className="text-sm text-soft">{nice(x.date)}, {CATEGORIES[x.category].toLowerCase()}</span></span></span>}</button></li></Fragment>)}</ul>
    {seen && <Viewer e={e} at={at} of={items.length} close={view.hide} move={n => setAt(i => (i + n + items.length) % items.length)} />}</>;
}
