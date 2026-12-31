'use client';
import { useState } from 'react';
import { Confirm, Dialog, Do, Form, Submit } from './form.tsx';
import { CategorySelect } from './tasks.tsx';
import { LEVEL_NAME } from '@/lib/labels.ts';
import { monthEnd, shift, weekStart } from '@/lib/dates.ts';

export type Level = keyof typeof LEVEL_NAME;
export type GoalView = { id: string; level: Level; title: string; done_definition: string; due_date: string; status: string; metric_name: string | null; metric_start: number | null; metric_target: number | null; current: number | null };
const ORDER: Level[] = ['year', 'quarter', 'month', 'week'];
const endOf = (l: Level, now: string) => l === 'year' ? `${now.slice(5) > '11-30' ? +now.slice(0, 4) + 1 : now.slice(0, 4)}-12-31` : l === 'quarter' ? monthEnd(`${now.slice(0, 5)}${String(Math.ceil(+now.slice(5, 7) / 3) * 3).padStart(2, '0')}-01`) : l === 'month' ? monthEnd(now) : shift(weekStart(now), 6);

export function GoalDialog({ parent, goal, now, label, className }: { parent?: { id: string; level: Level; title: string; due_date: string }; goal?: GoalView; now: string; label: string; className?: string }) {
  return <Dialog label={label} title={goal ? 'Edit goal' : parent ? 'Add a step towards this goal' : 'Add a goal for the year'} className={className}>{close => <Fields {...{ parent, goal, now, close }} />}</Dialog>;
}
function Fields({ parent, goal, now, close }: { parent?: { id: string; level: Level; title: string; due_date: string }; goal?: GoalView; now: string; close: () => void }) {
  const options = parent ? ORDER.slice(ORDER.indexOf(parent.level) + 1) : ORDER.slice(0, 1), [level, setLevel] = useState<Level>(goal?.level ?? options[0]), [measured, setMeasured] = useState(!!goal?.metric_name);
  const natural = endOf(level, now), due = goal?.due_date ?? (parent && natural > parent.due_date ? parent.due_date : natural);
  return <div className="grid gap-5"><Form op="saveGoal" values={{ ...(goal && { id: goal.id }), ...(parent && { parent_id: parent.id }), ...((goal || !parent) && { level }) }} onDone={close} className="grid gap-4">
    {parent && !goal && <p className="text-muted">Under: {parent.title}</p>}
    {!goal && parent && options.length > 1 && <label className="label">Period<select name="level" className="field" value={level} onChange={e => setLevel(e.target.value as Level)}>{options.map(l => <option key={l} value={l}>{LEVEL_NAME[l]}</option>)}</select></label>}
    {!goal && parent && options.length === 1 && <input type="hidden" name="level" value={level} />}
    {!goal && !parent && <CategorySelect />}
    {(goal || parent) && <input type="hidden" name="category" value="academics" />}
    <label className="label">Goal<input name="title" className="field" required minLength={4} maxLength={160} defaultValue={goal?.title} autoComplete="off" /></label>
    <label className="label">Achieved when<textarea name="done_definition" className="field" required minLength={10} maxLength={600} defaultValue={goal?.done_definition} /><span className="hint">Something you could show another person.</span></label>
    <label className="label max-w-60">Due<input key={due} name="due_date" type="date" required className="field" defaultValue={due} /></label>
    <label className="check"><input type="checkbox" checked={measured} onChange={e => setMeasured(e.target.checked)} /><span>Track a number<span className="hint block">For example class rank, paying customers or revenue.</span></span></label>
    {measured && <div className="grid gap-4 sm:grid-cols-3"><label className="label">What<input name="metric_name" required maxLength={60} className="field" defaultValue={goal?.metric_name ?? ''} /></label><label className="label">Now<input name="metric_start" type="number" step="any" required className="field" defaultValue={goal?.metric_start ?? ''} /></label><label className="label">Target<input name="metric_target" type="number" step="any" required className="field" defaultValue={goal?.metric_target ?? ''} /></label></div>}
    <Submit className="btn btn-main" busy="Saving">Save goal</Submit>
  </Form>
  {goal && <div className="flex flex-wrap gap-2 border-t border-line pt-5">{goal.status === 'active' ? <>
    <Confirm op="goalStatus" values={{ id: goal.id, status: 'achieved' }} label="Mark as achieved" className="btn" question={`You said it is achieved when: "${goal.done_definition}" Is that true today?`} yes="Yes, it is achieved" />
    <Confirm op="goalStatus" values={{ id: goal.id, status: 'dropped' }} label="Drop this goal" question="It moves to the closed goals at the bottom of the page. Its record stays, and you can reopen it." yes="Drop goal" /></> : <Do op="goalStatus" values={{ id: goal.id, status: 'active' }} onDone={close}>Reopen this goal</Do>}</div>}
  </div>;
}
export function MetricDialog({ goal, now }: { goal: GoalView; now: string }) {
  return <Dialog label="Update number" title={goal.metric_name ?? ''}>{close => <Form op="goalMetric" values={{ id: goal.id }} onDone={close} className="grid gap-4">
    <p className="text-muted">Started at {goal.metric_start}, target {goal.metric_target}. Enter only official or counted numbers.</p>
    <div className="grid gap-4 sm:grid-cols-2"><label className="label">New number<input name="value" type="number" step="any" required className="field" defaultValue={goal.current ?? ''} /></label><label className="label">Date<input name="date" type="date" required max={now} defaultValue={now} className="field" /></label></div>
    <label className="label">Where it comes from<input name="note" maxLength={300} className="field" placeholder="First terminal exam result" autoComplete="off" /></label>
    <Submit className="btn btn-main" busy="Saving">Save number</Submit></Form>}</Dialog>;
}
