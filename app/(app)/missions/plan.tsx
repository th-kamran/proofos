'use client';
import { useRef, useState } from 'react';
import { mutate } from '@/app/actions.ts';
import { toast } from '@/components/form.tsx';

/** What has to be true tonight. Saves itself when you leave a field. */
export function Outcomes({ date, outcomes, commitments }: { date: string; outcomes: string[]; commitments: string }) {
  const [state, setState] = useState<'' | 'Saving' | 'Saved' | 'Not saved yet'>(''), last = useRef(''), form = useRef<HTMLFormElement>(null);
  const save = async () => {
    const fd = new FormData(form.current!), now = JSON.stringify([...fd]); if (now === (last.current || JSON.stringify([['date', date], ...[0, 1, 2].map(i => ['outcome', outcomes[i] ?? '']), ['commitments', commitments]]))) return;
    last.current = now; setState('Saving');
    try { const r = await mutate('savePlan', fd); setState(r.ok ? 'Saved' : 'Not saved yet'); if (!r.ok) toast(r.message); } catch { last.current = ''; setState('Not saved yet'); }
  };
  return <form ref={form} id="plan" onSubmit={e => { e.preventDefault(); save(); }} onBlur={save} className="grid gap-5"><input type="hidden" name="date" value={date} />
    <fieldset className="grid gap-2.5"><legend className="mb-2 font-medium">What must be true by tonight? <span role="status" className="font-normal text-soft">{state && `${state}.`}</span></legend>
      {[0, 1, 2].map(i => <input key={i} name="outcome" aria-label={`Outcome ${i + 1}`} className="field" maxLength={200} defaultValue={outcomes[i]} autoComplete="off" placeholder={['20 numericals solved and every mistake understood', 'Second outcome, if there is one', 'Third outcome, if there is one'][i]} />)}</fieldset>
    <label className="label">What is already fixed?<textarea name="commitments" rows={1} className="field !min-h-12" maxLength={1000} defaultValue={commitments} placeholder="College 10:00 to 16:00, family dinner at 19:30" /></label>
  </form>;
}
