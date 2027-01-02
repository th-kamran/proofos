'use client';
import { useState, useTransition } from 'react';
import { answerProof } from '@/app/actions.ts';
/** What a partner says about one piece of proof. It can be changed as long as the proof is shared. */
export function Answer({ token, id, owner, verdict, note }: { token: string; id: string; owner: string; verdict: 'agree' | 'question' | null; note: string | null }) {
  const [said, setSaid] = useState(verdict), [open, setOpen] = useState<'no' | 'choose' | 'ask'>(verdict ? 'no' : 'choose'), [words, setWords] = useState(note ?? ''), [error, setError] = useState(''), [busy, start] = useTransition();
  const send = (v: 'agree' | 'question') => start(async () => { setError(''); const r = await answerProof(token, { evidence: id, verdict: v, note: v === 'question' ? words : '' }).catch(() => ({ ok: false, message: 'The answer could not be sent. Check the connection and try again.' })); if (!r.ok) return setError(r.message); setSaid(v); setOpen('no'); });
  return <div className="grid gap-2.5">
    {open === 'no' ? <p className="text-soft"><strong className="font-semibold text-chalk">{said === 'agree' ? 'You said it looks right.' : words ? `You asked: “${words}”` : 'You have a question about it.'}</strong> <button type="button" className="link" onClick={() => setOpen('choose')}>Change</button></p>
      : open === 'choose' ? <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-sm !min-h-11" aria-disabled={busy} onClick={() => send('agree')}>It looks right</button><button type="button" className="btn btn-sm !min-h-11 !border-line" onClick={() => setOpen('ask')}>I have a question</button></div>
      : <form className="grid gap-2.5" onSubmit={e => { e.preventDefault(); send('question'); }}><label className="label">What would you like {owner} to explain?<input className="field" maxLength={200} value={words} onChange={e => setWords(e.target.value)} autoFocus autoComplete="off" placeholder="Where is question 14?" /></label><div className="flex flex-wrap gap-2"><button className="btn btn-sm !min-h-11" aria-disabled={busy}>Send the question</button><button type="button" className="btn btn-text btn-sm !min-h-11" onClick={() => setOpen('choose')}>Cancel</button></div></form>}
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
  </div>;
}
