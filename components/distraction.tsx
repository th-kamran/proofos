'use client';
import { useState } from 'react';
import { Dialog, Form, Submit } from './form.tsx';
import { mins } from '@/lib/dates.ts';
type Props = { date: string; tasks: { id: string; title: string }[]; known: string[] };
export function DistractionDialog({ className, label = 'Log a distraction', ...p }: Props & { className?: string; label?: string }) {
  return <Dialog label={label} title="Where did the time go?" className={className}>{close => <Slip {...p} close={close} />}</Dialog>;
}
export function Slip({ date, tasks, known, close }: Props & { close: () => void }) {
  const [kind, setKind] = useState('distraction'), [what, setWhat] = useState(''), [minutes, setMinutes] = useState(''), slip = kind === 'distraction';
  return <Form op="logDistraction" values={{ date }} onDone={close} className="grid gap-5">
    <fieldset><legend className="sr-only">Type</legend><div className="seg">{[['distraction', 'It pulled me away'], ['entertainment', 'I planned this break']].map(([k, l]) => <label key={k} className="flex-1"><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />{l}</label>)}</div>
      <p className="hint mt-2.5">{slip ? 'Record it as it was. The pattern matters more than any single slip.' : 'A break you chose and kept to is part of a good day. It never lowers your score.'}</p></fieldset>
    <div className="grid gap-2.5"><label className="label">What was it?<input name="what" required minLength={2} maxLength={160} className="field" autoComplete="off" placeholder="YouTube videos" value={what} onChange={e => setWhat(e.target.value)} /></label>
      {slip && known.length > 0 && <div className="flex flex-wrap gap-1.5">{known.slice(0, 5).map(k => <button key={k} type="button" className="btn btn-sm !border-line !font-medium text-soft" onClick={() => setWhat(k)}>{k}</button>)}</div>}</div>
    {!slip && <label className="label">Minutes you planned<input name="planned_minutes" type="number" inputMode="numeric" required min={1} max={1440} className="field !w-36" /></label>}
    <fieldset><legend className="mb-2 font-medium">{slip ? 'About how long?' : 'How long did it take?'}</legend><div className="seg">{[10, 20, 30, 45, 60, 90].map(m => <label key={m}><input type="radio" name="preset" checked={minutes === String(m)} onChange={() => setMinutes(String(m))} />{mins(m)}</label>)}
      <input name="minutes" type="number" inputMode="numeric" aria-label="Minutes" required min={1} max={1440} value={minutes} onChange={e => setMinutes(e.target.value)} className="field !w-24 !min-h-11 !flex-none !py-1" /></div></fieldset>
    {slip && tasks.length > 0 && <label className="label">What did you avoid?<select name="avoided_task_id" className="field" defaultValue=""><option value="">Nothing in particular</option>{tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>}
    <label className="label">{slip ? 'What set it off?' : 'Anything to note?'}<textarea name="why" maxLength={600} className="field" placeholder={slip ? 'Picked up the phone to check one message' : ''} /></label>
    <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save to the log</Submit></div>
  </Form>;
}
