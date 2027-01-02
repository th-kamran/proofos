'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Dialog as Full } from '@base-ui/react/dialog';
import { Confirm } from './form.tsx';
import { Icon } from './icons.tsx';
import { Block } from './ui.tsx';
import { GLYPH, host, markOf, type Item } from './vault.tsx';
import { clock, nice } from '@/lib/dates.ts';
import { KINDS, STATUS } from '@/lib/labels.ts';
import { CATEGORIES } from '@/lib/score.ts';
const FULL = { day: 'numeric', month: 'long', year: 'numeric' } as const;
/** The small version shows at once, and the full photo takes its place when it has arrived. */
function Photo({ id, alt }: { id: string; alt: string }) {
  const [ready, setReady] = useState(false), fit = 'col-start-1 row-start-1 max-h-[64dvh] max-w-full rounded-[5px] object-contain lg:max-h-[calc(100dvh-110px)]';
  // eslint-disable-next-line @next/next/no-img-element -- private files
  return <div className="grid min-h-40 w-full place-items-center">{!ready && <img src={`/api/files/${id}?thumb=1`} alt="" className={`${fit} w-full blur-[3px]`} />}<img src={`/api/files/${id}`} alt={alt} onLoad={() => setReady(true)} className={`${fit} ${ready ? '' : 'opacity-0'}`} /></div>;
}
export function Viewer({ e, at, of, close, move }: { e?: Item; at: number; of: number; close: () => void; move: (n: number) => void }) {
  const last = useRef<Item>(undefined), box = useRef<HTMLDivElement>(null); if (e) last.current = e;
  useEffect(() => { if (!e || of < 2) return; const k = (x: KeyboardEvent) => { if (document.querySelector('[role=alertdialog]')) return; if (x.key === 'ArrowRight') move(1); else if (x.key === 'ArrowLeft') move(-1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  const x = e ?? last.current;
  return <Full.Root open={!!e} onOpenChange={o => { if (!o) close(); }}><Full.Portal><Full.Popup ref={box} initialFocus={box} className="fixed inset-0 z-[72] grid grid-rows-[auto_minmax(0,1fr)] bg-board outline-0 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">{x && <>
    <div className="flex items-center gap-1 px-3 pt-[calc(8px+env(safe-area-inset-top,0px))] pb-2 sm:px-6"><p className="mr-auto pl-1 text-soft">{of > 1 && `${at + 1} of ${of}`}</p>{of > 1 && <><button type="button" className="icon-btn" aria-label="Previous" onClick={() => move(-1)}><Icon name="left" /></button><button type="button" className="icon-btn" aria-label="Next" onClick={() => move(1)}><Icon name="right" /></button></>}<Full.Close className="icon-btn" aria-label="Close"><Icon name="close" /></Full.Close></div>
    <div className="grid min-h-0 content-start gap-6 overflow-y-auto px-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] sm:px-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:content-stretch lg:gap-10 lg:overflow-hidden lg:px-10">
      <div className="grid min-h-0 place-items-center lg:overflow-y-auto">{x.kind === 'image' && x.file_id
        ? <Photo key={x.id} id={x.file_id} alt={x.description} />
        : x.body ? <p className="w-full max-w-[68ch] self-start rounded-[8px] bg-sink p-5 text-lg leading-relaxed whitespace-pre-wrap sm:p-8">{x.body}</p>
        : <div className="grid justify-items-center gap-5 py-10 text-center"><Icon name={GLYPH[x.kind]} size={56} className="text-faint" />{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer" className="btn">Open {host(x.url)}<Icon name="open" size={18} /></a> : x.file_id && <a href={`/api/files/${x.file_id}`} className="btn"><Icon name="download" size={18} />Download {x.file_name}</a>}</div>}</div>
      <div className="grid content-start gap-5 lg:overflow-y-auto lg:pr-1"><div className="grid gap-2"><Full.Title className="!text-2xl">{x.description}</Full.Title><p className="text-soft">{x.code}, {nice(x.date, FULL)}</p></div>
        <div className="flex items-start gap-3.5 rounded-[10px] bg-raise px-4 py-3.5"><Block {...markOf(x)} size={22} className="mt-0.5" /><p><strong className="font-semibold">{STATUS[x.status]}</strong><span className="block text-sm text-soft">{x.status_note}{x.after_close && ' Added after the day was closed.'}</span></p></div>
        {x.checks?.map(c => <p key={c.name} className="rounded-[10px] border-[1.5px] border-line px-4 py-3"><strong className="font-semibold">{c.name} {c.verdict === 'agree' ? 'says it looks right' : 'has a question'}</strong>{c.note && <span className="block">{c.note}</span>}<span className="block text-sm text-soft">{nice(c.at.slice(0, 10), FULL)}. This does not change the score.</span></p>)}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">{x.task_title && <><dt className="text-soft">Proves</dt><dd><Link href={`/missions?date=${x.task_date}`} className="link">{x.task_title}</Link></dd></>}<dt className="text-soft">Area</dt><dd>{CATEGORIES[x.category]}</dd><dt className="text-soft">Type</dt><dd>{KINDS[x.kind]}{x.size ? `, ${Math.max(1, Math.round(x.size / 1024))} KB` : ''}</dd><dt className="text-soft">Added</dt><dd>{nice(x.submitted_at.slice(0, 10), FULL)} at {clock(x.submitted_at)}</dd>{x.url && <><dt className="text-soft">Link</dt><dd className="min-w-0"><a href={x.url} target="_blank" rel="noopener noreferrer" className="link break-all">{x.url}</a></dd></>}</dl>
        {x.locked ? <p className="text-sm text-soft">This is part of a closed day, so it stays in the record.</p> : <Confirm op="removeEvidence" values={{ id: x.id }} label={<><Icon name="trash" size={18} />Delete</>} className="btn btn-text justify-self-start !text-bad -ml-2.5" question={`Delete ${x.code} for good?`} yes="Delete evidence" onDone={close}><p className="text-soft">This cannot be undone.</p></Confirm>}</div>
    </div></>}</Full.Popup></Full.Portal></Full.Root>;
}
