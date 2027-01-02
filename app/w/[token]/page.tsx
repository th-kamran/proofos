import type { Metadata } from 'next';
import { Answer } from './answer.tsx';
import { Icon } from '@/components/icons.tsx';
import { Block, blockOf, DayBar, Legend } from '@/components/ui.tsx';
import { byLink, weekOf } from '@/lib/partner.ts';
import { nice, shift } from '@/lib/dates.ts';
import { stateText } from '@/lib/labels.ts';
import { CATEGORIES, hasProof } from '@/lib/score.ts';
import type { Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Shared proof', referrer: 'no-referrer', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const FRAME = 'mx-auto grid w-full max-w-[760px] gap-10 px-4 pt-[calc(26px+env(safe-area-inset-top,0px))] pb-20 sm:px-8 sm:pt-12';
const Mark = () => <p className="flex items-center gap-2.5 text-[19px] leading-none font-bold [font-stretch:84%]"><Block state="verified" size={17} /><span translate="no">ProofOS</span></p>;
/** What a proof partner sees: one week of tasks and the proof behind them. */
export default async function Shared({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, p = await byLink(token);
  if (!p) return <main className={FRAME}><Mark /><div className="grid gap-3"><h1>This link no longer works</h1><p className="text-lg text-soft">It was replaced or taken back. Ask the person who sent it for a new one.</p></div></main>;
  const { to, tasks, proofs } = await weekOf(p), dates = [...new Set(tasks.map(t => t.date as string))], done = tasks.filter(t => t.status === 'completed'), proven = done.filter(t => hasProof(t as never)).length, loose = proofs.filter(e => !tasks.some(t => t.id === e.task_id));
  const day = (d: string) => `${d === to ? 'Today, ' : d === shift(to, -1) ? 'Yesterday, ' : ''}${nice(d, { weekday: 'long', day: 'numeric', month: 'long' })}`, proof = (e: Row) => <Proof key={e.id} e={e} token={token} owner={p.owner} files={p.files} />;
  return <main id="content" className={FRAME}><Mark />
    <header className="grid gap-4"><h1>{p.owner}: the last 7 days</h1><p className="max-w-[58ch] text-lg text-soft">{p.name}, {p.owner} asked you to look at this. Say for each proof whether it shows what it claims. Your answers go to {p.owner} and to nobody else.</p>
      {tasks.length > 0 && <p className="text-2xl leading-snug font-medium [font-stretch:84%]">{done.length} of {tasks.length} tasks done, {proven} with proof.</p>}{p.areas.length < 4 && <p className="text-soft">Shown: {p.areas.map(a => CATEGORIES[a].toLowerCase()).join(', ')}.</p>}</header>
    {!tasks.length && !loose.length && <p className="text-lg text-soft">There is nothing to look at yet. Tasks appear here once {p.owner} has locked a plan.</p>}
    {dates.map(d => { const list = tasks.filter(t => t.date === d), closed = list[0].closed; return <section key={d} className="grid gap-4"><h2>{day(d)}</h2><DayBar tasks={list.filter(t => !t.late)} closed={closed} height={30} />
      <ul className="rows">{list.map(t => <li key={t.id} className="grid gap-4 py-4"><div className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-4"><Block {...blockOf(t, closed)} className="mt-[3px]" /><div className="grid gap-0.5"><h3 className="text-[17px] leading-snug font-semibold [font-stretch:100%]">{t.title}</h3><p className="text-sm text-soft">{t.status === 'completed' && !hasProof(t as never) ? `${p.owner} says it is done. There is no proof.` : stateText(t as never, closed)}</p></div></div>
        {proofs.filter(e => e.task_id === t.id).map(proof)}</li>)}</ul></section>; })}
    {loose.length > 0 && <section className="grid gap-4"><h2>Not part of a plan</h2><ul className="rows">{loose.map(e => <li key={e.id} className="py-4">{proof(e)}</li>)}</ul></section>}
    {tasks.length > 0 && <Legend missed open />}
  </main>;
}
function Proof({ e, token, owner, files }: { e: Row; token: string; owner: string; files: boolean }) {
  const at = `/w/${token}/files/${e.file_id}`;
  return <div className="ml-8.5 grid gap-3 rounded-xl bg-raise p-4">
    {e.kind === 'image' && (files && e.file_id ? <a href={at} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-[8px] bg-sink">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private photo */}
      <img src={`${at}?thumb=1`} alt={e.description} loading="lazy" className="max-h-80 w-full object-contain" /></a> : <p className="text-soft">A photo. {owner} does not show photos through this link.</p>)}
    <p className="font-medium">{e.description}</p>
    {e.kind === 'link' && <a href={e.url} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1.5 justify-self-start break-all"><Icon name="open" size={16} />{e.url}</a>}
    {e.kind === 'document' && (files && e.file_id ? <a href={at} className="link inline-flex items-center gap-1.5 justify-self-start"><Icon name="download" size={16} />{e.file_name}</a> : <p className="text-soft">A file. {owner} does not show files through this link.</p>)}
    {e.body ? <p className="max-h-72 overflow-y-auto rounded-[8px] bg-sink p-4 whitespace-pre-wrap">{e.body}</p> : e.kind === 'text' && <p className="text-soft">Written work. {owner} does not show it through this link.</p>}
    <Answer token={token} id={e.id} owner={owner} verdict={e.verdict} note={e.note} />
  </div>;
}
