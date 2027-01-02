'use client';
import { useState } from 'react';
import { Dialog, Form, run, Submit } from './form.tsx';
import { Repeat } from './compose.tsx';
import { RESTS, type Rest } from '@/lib/labels.ts';
/** A day off is said out loud instead of leaving a gap. */
export const RestButton = ({ date, label = 'Take the day off', className = 'btn btn-text -ml-2.5 justify-self-start' }: { date: string; label?: string; className?: string }) => <Dialog label={label} title="Day off" className={className}>{close => <RestForm date={date} close={close} />}</Dialog>;
function RestForm({ date, close }: { date: string; close: () => void }) {
  const [kind, setKind] = useState<Rest>('rest');
  return <Form op="setRest" values={{ from: date, kind }} onDone={close} className="grid gap-5">
    <fieldset><legend className="mb-2 font-medium">What is it?</legend><div className="seg">{(Object.entries(RESTS) as [Rest, string][]).map(([k, l]) => <label key={k}><input type="radio" name="what" checked={kind === k} onChange={() => setKind(k)} />{l}</label>)}</div></fieldset>
    <label className="label">Last day off<input name="to" type="date" className="field !w-52" required min={date} defaultValue={date} /></label>
    <p className="text-soft">Your days in a row stay as they are. Days off are marked on the map.</p>
    <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save</Submit></div>
  </Form>;
}
export function WeeklyOff({ days, done }: { days: number[]; done?: () => void }) {
  const [set, setSet] = useState(days.reduce((a, d) => a | 1 << d, 0));
  return <Form op="saveDaysOff" onDone={done} className="grid justify-items-start gap-4"><Repeat legend="Off every" value={set} onChange={setSet} />{[0, 1, 2, 3, 4, 5, 6].filter(i => set & 1 << i).map(i => <input key={i} type="hidden" name="day" value={i} />)}<Submit className="btn btn-sm !min-h-11" busy="Saving">Save days off</Submit></Form>;
}
export const PlanAnyway = ({ date }: { date: string }) => <button type="button" className="btn !min-h-13 max-sm:w-full" onClick={() => void run('setRest', { from: date, kind: '' })}>Plan something anyway</button>;
