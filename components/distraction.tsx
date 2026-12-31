'use client';
import { useState } from 'react';
import { Dialog, Form, Submit } from './form.tsx';
export function DistractionDialog({ date, tasks, known, className, label = 'Log a distraction' }: { date: string; tasks: { id: string; title: string }[]; known: string[]; className?: string; label?: string }) {
  return <Dialog label={label} title="Where did the time go?" className={className}>{close => <Fields {...{ date, tasks, known, close }} />}</Dialog>;
}
function Fields({ date, tasks, known, close }: { date: string; tasks: { id: string; title: string }[]; known: string[]; close: () => void }) {
  const [kind, setKind] = useState('distraction'), slip = kind === 'distraction';
  return <Form op="logDistraction" onDone={close} className="grid gap-4">
    <fieldset><legend className="sr-only">Type</legend><div className="seg">{[['distraction', 'It pulled me away'], ['entertainment', 'I planned this break']].map(([k, l]) => <label key={k}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />{l}</label>)}</div></fieldset>
    <p className="hint">{slip ? 'Record it as it was. The pattern matters more than any single slip.' : 'A break you chose and kept to is part of a good day. It never lowers your score.'}</p>
    <label className="label">What was it?<input name="what" list="known-distractions" required minLength={2} maxLength={160} className="field" autoComplete="off" placeholder="YouTube explanation videos" /><datalist id="known-distractions">{known.map(k => <option key={k} value={k} />)}</datalist></label>
    <div className="grid gap-4 sm:grid-cols-2">
      {!slip && <label className="label">Minutes you planned<input name="planned_minutes" type="number" inputMode="numeric" required min={1} max={1440} className="field" /></label>}
      <label className="label">{slip ? 'Minutes lost, estimated' : 'Minutes it took'}<input name="minutes" type="number" inputMode="numeric" required min={1} max={1440} className="field" /></label>
      <label className="label">Date<input name="date" type="date" required defaultValue={date} max={date} className="field" /></label>
    </div>
    {slip && tasks.length > 0 && <label className="label">Task you avoided<select name="avoided_task_id" className="field" defaultValue=""><option value="">None in particular</option>{tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>}
    <label className="label">{slip ? 'Why do you think it happened?' : 'Anything to note?'}<textarea name="why" maxLength={600} className="field" /></label>
    <Submit className="btn btn-main" busy="Saving">Save to the log</Submit>
  </Form>;
}
