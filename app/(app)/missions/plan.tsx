'use client';
import { useRef, useState } from 'react';
import { mutate } from '@/app/actions.ts';
import { Sure, toast } from '@/components/form.tsx';
import { mins } from '@/lib/dates.ts';

/** What has to be true tonight. Saves itself when you leave a field. */
export function Outcomes({ date, when, outcomes, commitments }: { date: string; when: string; outcomes: string[]; commitments: string }) {
  const [state, setState] = useState<'' | 'Saving' | 'Saved' | 'Not saved yet'>(''), last = useRef(''), form = useRef<HTMLFormElement>(null);
  const save = async () => {
    const fd = new FormData(form.current!), now = JSON.stringify([...fd]); if (now === (last.current || JSON.stringify([['date', date], ...[0, 1, 2].map(i => ['outcome', outcomes[i] ?? '']), ['commitments', commitments]]))) return;
    last.current = now; setState('Saving');
    try { const r = await mutate('savePlan', fd); setState(r.ok ? 'Saved' : 'Not saved yet'); if (!r.ok) toast(r.message); } catch { last.current = ''; setState('Not saved yet'); }
  };
  return <form ref={form} id="plan" onSubmit={e => { e.preventDefault(); save(); }} onBlur={save} className="grid gap-5"><input type="hidden" name="date" value={date} />
    <fieldset className="grid gap-2.5"><legend className="mb-3"><h2>What must be true {when}?</h2><p className="mt-1 text-soft">Up to three outcomes. One is enough. <span role="status">{state && `${state}.`}</span></p></legend>
      {[0, 1, 2].map(i => <input key={i} name="outcome" aria-label={`Outcome ${i + 1}`} className={`field ${i ? '' : '!min-h-13 !text-lg'}`} maxLength={200} defaultValue={outcomes[i]} autoComplete="off" placeholder={['20 numericals solved and every mistake understood', 'Second outcome, if there is one', 'Third outcome, if there is one'][i]} />)}</fieldset>
    <label className="label">What is already fixed?<textarea name="commitments" rows={1} className="field !min-h-12" maxLength={1000} defaultValue={commitments} placeholder="College 10:00 to 16:00, family dinner at 19:30" /></label>
  </form>;
}
/** Stays in reach while the plan is being written: how full the day is, and the one step that makes it count. */
export function LockBar({ date, count, total, limit, missing, early }: { date: string; count: number; total: number; limit: number; missing: string; early: boolean }) {
  const [ask, setAsk] = useState(false), over = total > limit, fields = () => [...document.querySelectorAll<HTMLInputElement>('#plan [name=outcome]')];
  const lock = () => { if (!fields().some(f => f.value.trim())) { fields()[0]?.focus(); return toast('Write at least one outcome for the day first.'); } setAsk(true); };
  return <div className="lock sticky bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-30 -mx-4 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line bg-board px-4 py-3.5 sm:-mx-8 sm:px-8 lg:bottom-0 xl:-mx-10 xl:px-10">
    <div className="grid min-w-52 flex-1 gap-2"><p className="leading-tight"><strong className={`font-semibold ${over ? 'text-bad' : ''}`}>{mins(total)} planned</strong> <span className="text-soft">of the {mins(limit)} you allow yourself{over && `, so ${mins(total - limit)} too much`}</span></p>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-[2px] border border-faint"><div className={`h-full transition-[width] duration-300 ease-out ${over ? 'bg-bad' : 'bg-chalk'}`} style={{ width: `${Math.min(100, total / limit * 100)}%` }} /></div></div>
    {early ? <p className="text-soft">You can lock this plan from the evening before.</p> : missing ? <p className="text-soft">{missing}</p> : <button type="button" className="btn btn-now max-sm:w-full" onClick={lock}>Lock the plan</button>}
    <Sure open={ask} close={() => setAsk(false)} op="lockPlan" values={{ date }} yes="Lock the plan" question={count === 1 ? 'This task becomes a commitment' : `These ${count} tasks become commitments`} prepare={fd => { new FormData(document.getElementById('plan') as HTMLFormElement).forEach((v, k) => { if (k !== 'date') fd.append(k, v); }); }}><p className="text-soft">You cannot edit or delete {count === 1 ? 'it' : 'them'} afterwards. What you do not finish stays on the record.</p></Sure>
  </div>;
}
