'use client';
import { useState, useTransition } from 'react';
import { makeLink } from '@/app/actions.ts';
import { Check, Confirm, toast } from './form.tsx';
import { Icon } from './icons.tsx';
import { clock, dayOf, nice } from '@/lib/dates.ts';
import { CATEGORIES, type Category } from '@/lib/score.ts';
export type PartnerView = { id: string; name: string; files: boolean; areas: Category[]; seen_at: string | null };

export function Partners({ list, me }: { list: PartnerView[]; me: string }) {
  const [link, setLink] = useState<{ url: string; name: string } | null>(null), [adding, setAdding] = useState(!list.length), [error, setError] = useState(''), [busy, start] = useTransition();
  const make = (fd: FormData, name: string) => start(async () => { setError(''); const r = await makeLink(fd).catch(() => null); if (!r?.ok || !r.link) return setError(r?.message || 'The server could not be reached. Try again.'); setLink({ url: location.origin + r.link, name }); setAdding(false); });
  if (link) return <div className="grid gap-5"><p className="text-lg leading-snug">Send this link to {link.name}. It is shown only now. If it gets lost, make a new one.</p><input className="field" readOnly aria-label="Private link" value={link.url} onFocus={e => e.target.select()} />
    <div className="sheet-foot">{typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" className="btn btn-now flex-1" onClick={() => void navigator.share({ text: `${me} asked you to look at the proof of this week: ${link.url}` }).catch(() => {})}><Icon name="share" size={18} />Send</button>}<button type="button" className="btn flex-1" onClick={() => void navigator.clipboard.writeText(link.url).then(() => toast('Link copied.'), () => toast('Copy it from the field above.'))}>Copy</button><button type="button" className="btn btn-text" onClick={() => setLink(null)}>Done</button></div></div>;
  return <div className="grid gap-6">
    <p className="text-soft">One person you trust can look at your proof through a private link, without an account. They see the tasks and proof of the last 7 days, and can say that it looks right or ask a question. They never see scores, notes, reviews, sleep or distractions.</p>
    {list.length > 0 && <ul className="rows">{list.map(p => <li key={p.id} className="grid gap-2 py-3.5"><div><p className="font-semibold">{p.name}</p><p className="text-sm text-soft">{p.seen_at ? `Last looked ${nice(dayOf(new Date(p.seen_at)))} at ${clock(p.seen_at)}` : 'Has not opened the link yet'}. Sees {p.areas.length === 4 ? 'all areas' : p.areas.map(a => CATEGORIES[a].toLowerCase()).join(', ')}{p.files ? ', with photos and files' : ', without photos and files'}.</p></div>
      <div className="-ml-2.5 flex flex-wrap gap-1"><button type="button" className="btn btn-text btn-sm !min-h-11" aria-disabled={busy} onClick={() => { const fd = new FormData(); fd.set('id', p.id); make(fd, p.name); }}>Make a new link</button><Confirm op="dropPartner" values={{ id: p.id }} label="Stop sharing" className="btn btn-text btn-sm !min-h-11 !text-bad" question={`Stop sharing with ${p.name}?`} yes="Stop sharing"><p className="text-soft">The link stops working at once. What {p.name} said about your proof is deleted.</p></Confirm></div></li>)}</ul>}
    {adding ? <form className="grid gap-5" onSubmit={e => { e.preventDefault(); const fd = new FormData(e.currentTarget); make(fd, String(fd.get('name'))); }}>
      <label className="label">Who is it?<input name="name" className="field" required minLength={2} maxLength={40} autoComplete="off" placeholder="A friend, a parent, a teacher" /></label>
      <fieldset><legend className="mb-1 font-medium">What may they see?</legend>{(Object.entries(CATEGORIES) as [Category, string][]).map(([k, l]) => <Check key={k} name="area" value={k} defaultChecked label={l} />)}<Check name="files" defaultChecked label="Photos, files and written work" hint="Without this they only read the titles." /></fieldset>
      <div className="sheet-foot"><button className="btn btn-now flex-1" aria-disabled={busy}>Make the link</button>{list.length > 0 && <button type="button" className="btn btn-text" onClick={() => setAdding(false)}>Cancel</button>}</div></form>
      : list.length < 3 && <div><button type="button" className="btn btn-sm !min-h-11" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Add another person</button></div>}
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
  </div>;
}
