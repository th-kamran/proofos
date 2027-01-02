'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Field, Form, LocalError, send, Submit } from './form.tsx';
import { Icon, type IconName } from './icons.tsx';
import type { Shared } from './outbox.ts';
import { Dialog } from './overlay.tsx';
import { Block } from './ui.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import type { KINDS } from '@/lib/labels.ts';

/** Photos are resized on the device, which also removes hidden data such as location. */
async function shrink(fd: FormData) {
  const f = fd.get('file');
  if (!(f instanceof File) || !f.size) return;
  let out: Blob = f;
  if (fd.get('kind') === 'image') try {
    const bmp = await createImageBitmap(f);
    const scaled = (longest: number, quality: number) => {
      const k = Math.min(1, longest / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', quality));
    };
    if (f.type === 'image/jpeg' || f.size > 900_000) out = await scaled(1800, 0.85) ?? f;
    const thumb = await scaled(480, 0.68); if (thumb && thumb.size < 78_000) fd.set('thumb', thumb, 'thumb.jpg');
  } catch { /* not readable here: the server decides whether it accepts the original */ }
  if (out.size > 4_000_000) throw new LocalError('Files can be up to 4 MB. Choose a smaller one, or share it as a link.');
  fd.set('file', out, f.name);
}

/** The other photos that were chosen together with the first one. */
async function rest(files: File[], task: string | undefined, shows: string) {
  for (const [i, f] of files.entries()) { const fd = new FormData(); fd.set('kind', 'image'); fd.set('file', f, f.name); if (task) fd.set('task_id', task); else fd.set('category', 'academics'); fd.set('description', `${shows.slice(0, 280)} (${i + 2})`); await shrink(fd).catch(() => {}); await send('addEvidence', fd, i === files.length - 1); }
}
type Kind = keyof typeof KINDS;
/** Each way to prove something shows the block it earns, so nobody expects more than they get. */
const WAYS: { kind: Kind; icon: IconName; name: string; hint: string; state: 'verified' | 'completed'; seen?: boolean }[] = [
  { kind: 'image', icon: 'camera', name: 'Photo', hint: 'Solved pages, a receipt, a screenshot', state: 'verified' },
  { kind: 'text', icon: 'pen', name: 'Written work', hint: 'Your own notes or answers, 80 characters or more', state: 'verified' },
  { kind: 'document', icon: 'file', name: 'File', hint: 'PDF, Office or text, up to 4 MB', state: 'verified' },
  { kind: 'link', icon: 'link', name: 'Public link', hint: 'The strongest proof, if it opens for everyone', state: 'verified', seen: true },
  { kind: 'manual', icon: 'word', name: 'Only my word', hint: 'Nothing to show. It stays a claim', state: 'completed' },
];
const MEANS: Record<Kind, string> = {
  image: 'Stored privately. The app does not check what it shows.',
  document: 'Stored privately. The app does not check what it contains.',
  link: 'ProofOS opens the link once. If it loads without a login, it counts as independently verifiable. If not, it only counts as your own record.',
  text: 'Counts as evidence attached. The same text cannot be used twice.',
  manual: 'For something only you can vouch for, such as a workout. It does not verify the task.',
};
export type ProveTask = { id: string; title: string; done_definition?: string; status?: string };

/** One flow for everything that proves something: choose how, add it, say what it shows. */
export function Prove({ task, choices = [], given, close, done }: { task?: ProveTask; choices?: ProveTask[]; given?: Shared | null; close: () => void; done?: () => void }) {
  const [kind, setKind] = useState<Kind | null>(null), [file, setFile] = useState<File | null>(null), [picked, pick] = useState(choices[0]?.id ?? ''), [own, setShows] = useState<string | null>(null), [more, setMore] = useState<File[]>([]), pickers = useRef<Record<string, HTMLInputElement | null>>({});
  const preview = useRef(''), draft = `proof-draft-${task?.id ?? picked}-${kind}`, target = task ?? choices.find(c => c.id === picked), way = WAYS.find(w => w.kind === kind), shows = own ?? (target?.done_definition || target?.title || '').slice(0, 300);
  const link = /https?:\/\/\S+/.exec(given?.text ?? '')?.[0];
  useEffect(() => () => URL.revokeObjectURL(preview.current), []);
  useEffect(() => { // shared from another app
    const pics = given?.files.filter(f => f.type.startsWith('image/')) ?? [], [other] = given?.files ?? []; if (pics.length) take('image', pics); else if (other) take('document', [other]); else if (link) setKind('link'); else if (given?.text.trim()) { sessionStorage.setItem(`proof-draft-${task?.id ?? picked}-text`, given.text.trim()); setKind('text'); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const take = (k: Kind, l: File[]) => { const f = l[0]; if (!f) return; setMore(l.slice(1, 6)); URL.revokeObjectURL(preview.current); preview.current = k === 'image' ? URL.createObjectURL(f) : ''; setFile(f); setKind(k); };
  const inputs = (['image', 'document'] as const).map(k => <input key={k} ref={el => { pickers.current[k] = el; }} type="file" aria-label={k === 'image' ? 'Choose a photo' : 'Choose a file'} className="sr-only" tabIndex={-1} multiple={k === 'image'} accept={k === 'image' ? 'image/*' : '.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv'} onChange={e => { take(k, [...e.target.files ?? []]); e.target.value = ''; }} />);
  const choose = (k: Kind) => k === 'image' || k === 'document' ? pickers.current[k]?.click() : setKind(k);

  return <div className="grid gap-5">{inputs}
    {task ? <p className="text-lg leading-snug">{task.title}{task.done_definition && <span className="block text-base text-soft">Done when: {task.done_definition}</span>}</p>
      : choices.length > 0 && !kind && <label className="label">What does it prove?<select className="field" value={picked} onChange={e => pick(e.target.value)}>{choices.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}<option value="">Something that is not on today’s plan</option></select></label>}
    {!kind ? <div className="grid gap-1.5" role="group" aria-label="How will you prove it?">{WAYS.map(w => <button key={w.kind} type="button" onClick={() => choose(w.kind)} className="btn !grid w-full grid-cols-[24px_minmax(0,1fr)_auto] !justify-normal gap-x-4 !border-line !px-4 !py-3 text-left">
      <Icon name={w.icon} size={22} className="text-soft" /><span>{w.name}<span className="block text-sm leading-snug font-normal text-soft">{w.hint}</span></span><Block state={w.state} seen={w.seen} size={22} /></button>)}</div>
      : <Form op="addEvidence" values={{ kind, _title: target?.title ?? '', ...(target && { task_id: target.id, ...(target.status && target.status !== 'completed' && { complete: '1' }) }) }} prepare={async fd => { if (file) fd.set('file', file, file.name); await shrink(fd); }}
          onDone={() => { void rest(more, target?.id, shows); sessionStorage.removeItem(draft); if (way?.state === 'verified') navigator.vibrate?.([14, 50, 22]); done?.(); close(); }} className="grid gap-5">
        <div className="flex items-start gap-3 rounded-[10px] bg-raise px-4 py-3"><Block state={way!.state} seen={way!.seen} size={22} className="mt-0.5" /><p className="text-sm"><strong className="block text-base font-semibold">{way!.name}</strong><span className="text-soft">{MEANS[kind]}</span></p><button type="button" className="btn btn-text btn-sm -my-1 -mr-2 ml-auto flex-none" onClick={() => { setKind(null); setFile(null); }}>Change</button></div>
        {!task && !target && <label className="label">Area<select name="category" className="field">{(Object.keys(CATEGORIES) as Category[]).map(c => <option key={c} value={c}>{CATEGORIES[c]}</option>)}</select></label>}
        {file && (kind === 'image' ? <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen photo */}
          <img src={preview.current} alt="The photo you chose" className="max-h-[38dvh] w-full rounded-[10px] bg-sink object-contain" />{more.length > 0 && <span className="absolute top-2 left-2 rounded-md bg-board px-2.5 py-1 text-sm font-semibold">and {more.length} more</span>}<button type="button" className="btn btn-sm absolute right-2 bottom-2 !bg-board" onClick={() => choose('image')}>Choose another</button></div>
          : <p className="flex items-center gap-3 rounded-[10px] bg-sink px-4 py-3"><Icon name="file" className="text-soft" /><span className="min-w-0 flex-1 truncate">{file.name}</span><button type="button" className="link text-sm" onClick={() => choose('document')}>Choose another</button></p>)}
        {kind === 'link' && <label className="label">Link<input name="url" type="url" inputMode="url" required maxLength={2000} className="field" placeholder="https://…" autoComplete="off" autoFocus defaultValue={link} /></label>}
        {(kind === 'text' || kind === 'manual') && <Body kind={kind} keep={draft} />}
        <label className="label">What does it show?<input name="description" required minLength={3} maxLength={300} className="field" placeholder="20 solved numericals with corrections" autoComplete="off" value={shows} onChange={e => setShows(e.target.value)} /></label>
        <div className="sheet-foot">{target?.status && target.status !== 'completed' && <p className="hint w-full">This also marks the task as done.</p>}<Submit className="btn btn-now flex-1" busy={kind === 'link' ? 'Opening the link' : 'Saving'}>{way!.state === 'verified' ? (more.length ? `Save ${more.length + 1} photos` : 'Save the proof') : 'Save my word'}</Submit></div>
      </Form>}
  </div>;
}
/** What is written here is kept until it is saved, so a panel that closes by accident loses nothing. */
function Body({ kind, keep }: { kind: 'text' | 'manual'; keep: string }) {
  const [old] = useState(() => sessionStorage.getItem(keep) ?? ''), [n, setN] = useState(old.trim().length), min = kind === 'text' ? 80 : 10;
  return <Field label={kind === 'text' ? 'Your work' : 'What you did'} live hint={n < min ? `${min - n} more ${min - n === 1 ? 'character' : 'characters'}` : 'Long enough'}><textarea name="body" required minLength={min} maxLength={20000} rows={6} className="field" autoFocus defaultValue={old} onChange={e => { setN(e.target.value.trim().length); sessionStorage.setItem(keep, e.target.value); }} placeholder={kind === 'manual' ? 'Push-ups 3 × 12, squats 3 × 20, plank 3 × 45 s' : 'What you solved or understood, in your own words'} /></Field>;
}
export const ProveButton = ({ task, choices, label = 'Prove it', className = 'btn' }: { task?: ProveTask; choices?: ProveTask[]; label?: ReactNode; className?: string }) =>
  <Dialog label={label} title={task ? 'Prove it' : 'Add evidence'} className={className}>{close => <Prove task={task} choices={choices} close={close} />}</Dialog>;
