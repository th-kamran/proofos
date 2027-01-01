'use client';
import { useRef, useState } from 'react';
import { Check, Field, Form, Submit } from './form.tsx';
import { Icon } from './icons.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import { readTitle } from '@/lib/words.ts';
import { PRIORITY } from '@/lib/labels.ts';
import { mins } from '@/lib/dates.ts';
import type { GoalOption, TaskView } from '@/lib/view.ts';

const AREAS = Object.entries(CATEGORIES) as [Category, string][], TIMES = [15, 25, 45, 60, 90, 120];
type Props = { date: string; goals: GoalOption[]; task?: TaskView; locked?: boolean; hasMain?: boolean; room?: number[]; done: () => void; stay?: boolean; focus?: boolean };
export const AreaPicker = ({ value, onChange, name = 'category' }: { value: Category; onChange: (c: Category) => void; name?: string }) =>
  <fieldset><legend className="mb-2 font-medium">Area</legend><div className="seg">{AREAS.map(([k, l]) => <label key={k}><input type="radio" name={name} value={k} checked={value === k} onChange={() => onChange(k)} />{l}</label>)}</div></fieldset>;

/** One task. `stay` keeps the form open for the next one, because a plan is rarely a single task. */
export function Compose(p: Props) {
  const [round, next] = useState(0);
  return <Fields key={round} {...p} after={p.stay ? () => next(round + 1) : p.done} again={round > 0} />;
}
function Fields({ date, goals, task, locked, hasMain, room, done, stay, focus, after, again }: Props & { after: () => void; again: boolean }) {
  const [title, setTitle] = useState(task?.title ?? ''), [minutes, setMinutes] = useState(String(task?.est_minutes ?? 60)), [cat, setCat] = useState<Category>(task?.category ?? 'academics');
  const [time, setTime] = useState(task?.scheduled_time ?? ''), [read, setRead] = useState(''), full = (i: number) => room && room[i] <= 0 && task?.priority !== i;
  const firstFree = [0, 1, 2].find(i => (i > 0 || !hasMain) && !full(i)) ?? 1, [priority, setPriority] = useState(task?.priority ?? (locked ? 1 : firstFree));
  const why = useRef<HTMLTextAreaElement>(null), routine = cat === 'health' || cat === 'discipline', options = goals.filter(g => g.category === cat), extra = !!(task?.cue || task?.goal_id);
  const settle = () => {
    const r = readTitle(title); if (!r.found.length) return;
    setTitle(r.title); if (r.minutes) setMinutes(String(r.minutes)); if (r.time) setTime(r.time); if (r.priority != null) setPriority(r.priority); setRead(r.found.join(', '));
  };
  return <Form op="saveTask" values={{ date, ...(task && { id: task.id }) }} onDone={after} className="grid gap-6">
    {locked && <p className="hint">The plan is locked, so this task is recorded but does not count in today’s score.</p>}
    <div className="grid gap-5">
      <Field label="Task" live hint={read ? `Read from the title: ${read}.` : 'Write 90m, 1h30 or 19:30 in the title and it fills in the rest.'}><input name="title" className="field !min-h-13 !text-lg" required minLength={4} maxLength={140} value={title} onChange={e => setTitle(e.target.value)} onBlur={settle} autoComplete="off" autoFocus={again || focus} placeholder="Solve 20 kinematics numericals 90m" enterKeyHint="next"
        onKeyDown={e => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !why.current?.value) { e.preventDefault(); settle(); why.current?.focus(); } }} /></Field>
      <Field label="Done when" hint="Someone else should be able to tell whether you finished."><textarea ref={why} name="done_definition" className="field !min-h-20" required minLength={12} maxLength={600} defaultValue={task?.done_definition} placeholder="20 solved, every mistake listed on one page" /></Field>
      <AreaPicker value={cat} onChange={setCat} />
      <fieldset><legend className="mb-2 font-medium">How long?</legend><div className="seg">{TIMES.map(m => <label key={m}><input type="radio" name="preset" checked={minutes === String(m)} onChange={() => setMinutes(String(m))} />{mins(m)}</label>)}
        <input name="est_minutes" type="number" inputMode="numeric" aria-label="Estimated minutes" required min={5} max={600} value={minutes} onChange={e => setMinutes(e.target.value)} className="field !w-24 !min-h-11 !flex-none !border-[1.5px] !py-1" /></div></fieldset>
      <fieldset><legend className="mb-2 font-medium">How important?</legend><div className="seg">{PRIORITY.map((l, i) => <label key={l} className={full(i) ? 'opacity-50' : ''}><input type="radio" name="priority" value={i} disabled={full(i)} checked={priority === i} onChange={() => setPriority(i)} />{l}{room && !task && <span className="ml-1.5 font-normal text-soft">{full(i) ? 'full' : `${room[i]} left`}</span>}</label>)}</div></fieldset>
      <details className="group" open={extra || undefined}><summary className="flex min-h-11 items-center gap-2 font-medium text-soft hover:text-chalk [&::-webkit-details-marker]:hidden"><Icon name="right" size={18} className="transition-transform duration-150 group-open:rotate-90" />{options.length ? 'When, where and which goal' : 'When and where'}{time && <span className="font-normal">, at {time}</span>}</summary><div className="grid gap-5 pt-3">
      <div className="grid gap-5 sm:grid-cols-[1fr_auto]"><Field label="When and where" hint="A plan tied to a moment is kept more often."><input name="cue" className="field" maxLength={120} defaultValue={task?.cue} autoComplete="off" placeholder="After dinner, at my desk" /></Field>
        <label className="label">Fixed time<input name="scheduled_time" type="time" className="field" value={time} onChange={e => setTime(e.target.value)} /></label></div>
      {options.length > 0 && <label className="label">Goal it serves<select key={cat} name="goal_id" className="field" defaultValue={task?.goal_id ?? ''}><option value="">No goal</option>{options.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>}
      </div></details>
      {!locked && <Check name="is_main" defaultChecked={task ? task.is_main : !hasMain} label="Main mission" hint="The one task that decides whether the day was worth it." />}
      {routine && <Check name="self_report_ok" defaultChecked={task ? task.self_report_ok : true} label="My word is enough" hint="For things like hygiene that cannot sensibly be proved. It stays labelled as self-reported." />}
    </div>
    <div className={stay ? 'flex flex-wrap gap-2' : 'sheet-foot'}><Submit className={`btn btn-now ${stay ? '' : 'flex-1'}`} busy="Saving">{task ? 'Save changes' : 'Add to the plan'}</Submit>{stay && <button type="button" className="btn btn-text" onClick={done}>{again ? 'Done adding' : 'Cancel'}</button>}</div>
  </Form>;
}
/** The form opens in place, so several tasks can be written one after the other. */
export function ComposeHere(p: Omit<Props, 'done' | 'stay'> & { label?: string; start?: boolean }) {
  const [open, setOpen] = useState(!!p.start), [asked, ask] = useState(false);
  return open ? <div data-composing className="rounded-xl bg-raise p-5 sm:p-7"><Compose {...p} stay focus={asked} done={() => setOpen(false)} /></div>
    : <button type="button" className="btn w-full !justify-start gap-3 !border-dashed !py-3.5 text-soft" onClick={() => { ask(true); setOpen(true); }}><Icon name="plus" />{p.label ?? 'Add a task'}</button>;
}
