'use client';
import { useState } from 'react';
import { Check, Field, Form, Submit } from './form.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import { LIMITS, PRIORITY } from '@/lib/labels.ts';
import { mins } from '@/lib/dates.ts';
import type { GoalOption, TaskView } from '@/lib/view.ts';

const AREAS = Object.entries(CATEGORIES) as [Category, string][], TIMES = [15, 25, 45, 60, 90, 120];
export const AreaPicker = ({ value, onChange, name = 'category' }: { value: Category; onChange: (c: Category) => void; name?: string }) =>
  <fieldset><legend className="mb-2 font-medium">Area</legend><div className="seg">{AREAS.map(([k, l]) => <label key={k}><input type="radio" name={name} value={k} checked={value === k} onChange={() => onChange(k)} />{l}</label>)}</div></fieldset>;
/** The weekdays something happens on, as one number with a bit for each day, Sunday first. */
export const Repeat = ({ value, onChange, legend = 'Repeat on' }: { value: number; onChange: (v: number) => void; legend?: string }) =>
  <fieldset className="w-full"><legend className="mb-2 font-medium">{legend}</legend><div className="grid max-w-[22rem] grid-cols-7 gap-1.5">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => { const on = !!(value & 1 << i); return <button key={d} type="button" aria-pressed={on} onClick={() => onChange(value ^ 1 << i)} className={`grid h-11 place-items-center rounded-lg border-[1.5px] text-[15px] font-medium ${on ? 'border-chalk bg-chalk text-board' : 'border-line text-soft'}`}>{d}</button>; })}</div></fieldset>;

/** All details of one task that is still a draft. Writing a new one takes a single line, see planner.tsx. */
export function Compose({ date, goals, task, hasMain, tasks, done }: { date: string; goals: GoalOption[]; task: TaskView; hasMain?: boolean; tasks: TaskView[]; done: () => void }) {
  const [minutes, setMinutes] = useState(String(task.est_minutes)), [cat, setCat] = useState<Category>(task.category), [priority, setPriority] = useState(task.priority), [repeat, setRepeat] = useState(task.repeats);
  const full = (i: number) => i !== task.priority && tasks.filter(t => t.priority === i).length >= LIMITS[i], routine = cat === 'health' || cat === 'discipline', options = goals.filter(g => g.category === cat);
  return <Form op="saveTask" values={{ date, id: task.id, ...((repeat || task.repeats) && { repeat: String(repeat) }) }} onDone={done} className="grid gap-6">
    <div className="grid gap-5">
      <label className="label">Task<input name="title" className="field !min-h-13 !text-lg" required minLength={3} maxLength={140} defaultValue={task.title} autoComplete="off" /></label>
      <Field label="Done when" hint="Only needed if the title does not say it."><input name="done_definition" className="field" maxLength={600} defaultValue={task.done_definition} autoComplete="off" /></Field>
      <AreaPicker value={cat} onChange={setCat} />
      <fieldset><legend className="mb-2 font-medium">How long?</legend><div className="seg">{TIMES.map(m => <label key={m}><input type="radio" name="preset" checked={minutes === String(m)} onChange={() => setMinutes(String(m))} />{mins(m)}</label>)}
        <input name="est_minutes" type="number" inputMode="numeric" aria-label="Estimated minutes" required min={5} max={600} value={minutes} onChange={e => setMinutes(e.target.value)} className="field !w-24 !min-h-11 !flex-none !border-[1.5px] !py-1" /></div></fieldset>
      <fieldset><legend className="mb-2 font-medium">How important?</legend><div className="seg">{PRIORITY.map((l, i) => <label key={l} className={full(i) ? 'opacity-50' : ''}><input type="radio" name="priority" value={i} disabled={full(i)} checked={priority === i} onChange={() => setPriority(i)} />{l}{full(i) && <span className="ml-1.5 font-normal text-soft">full</span>}</label>)}</div></fieldset>
      <Check name="is_main" defaultChecked={task.is_main || !hasMain} label="Main task of the day" />
      <Repeat value={repeat} onChange={setRepeat} />
      <div className="grid gap-5 sm:grid-cols-[1fr_auto]"><label className="label">When and where<input name="cue" className="field" maxLength={120} defaultValue={task.cue} autoComplete="off" placeholder="After dinner, at my desk" /></label>
        <label className="label">Start at<input name="scheduled_time" type="time" className="field" defaultValue={task.scheduled_time ?? ''} /></label></div>
      {options.length > 0 && <label className="label">Goal<select key={cat} name="goal_id" className="field" defaultValue={task.goal_id ?? ''}><option value="">No goal</option>{options.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>}
      {routine && <Check name="self_report_ok" defaultChecked={task.self_report_ok || cat !== task.category} label="My word is enough" hint="For things that cannot sensibly be proved. It stays labelled as self-reported." />}
    </div>
    <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save changes</Submit></div>
  </Form>;
}
