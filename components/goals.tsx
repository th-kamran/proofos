'use client';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { AreaPicker } from './compose.tsx';
import { Check, Dialog, Do, Field, Form, Submit, Sure } from './form.tsx';
import { Icon } from './icons.tsx';
import { Metric } from './metric.tsx';
import { More, Sheet, useAddress } from './overlay.tsx';
import { Facts } from './ui.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import { LEVEL_NAME } from '@/lib/labels.ts';
import { dueText, monthEnd, nice, shift, weekStart } from '@/lib/dates.ts';

export type Level = keyof typeof LEVEL_NAME;
export type GoalView = { id: string; level: Level; category: Category; title: string; done_definition: string; due_date: string; status: string; metric_name: string | null; metric_start: number | null; metric_target: number | null; current: number | null; progress: number | null; updates: { date: string; value: number; note: string }[]; chain: string[]; planned: number; done: number; proven: number; has_plan: boolean; steps: number };
type Parent = { id: string; level: Level; title: string; due_date: string };
const ORDER: Level[] = ['year', 'quarter', 'month', 'week'], FULL = { day: 'numeric', month: 'long', year: 'numeric' } as const;
const endOf = (l: Level, now: string) => l === 'year' ? `${now.slice(5) > '11-30' ? +now.slice(0, 4) + 1 : now.slice(0, 4)}-12-31` : l === 'quarter' ? monthEnd(`${now.slice(0, 5)}${String(Math.ceil(+now.slice(5, 7) / 3) * 3).padStart(2, '0')}-01`) : l === 'month' ? monthEnd(now) : shift(weekStart(now), 6);

export const GoalDialog = ({ parent, now, label, className = 'btn' }: { parent?: Parent; now: string; label: ReactNode; className?: string }) => <Dialog label={label} title={parent ? 'Add a step' : 'Add a goal for the year'} className={className}>{close => <Fields {...{ parent, now, done: close }} />}</Dialog>;
function Fields({ parent, goal, now, done }: { parent?: Parent; goal?: GoalView; now: string; done: () => void }) {
  const options = parent ? ORDER.slice(ORDER.indexOf(parent.level) + 1) : ORDER.slice(0, 1), [level, setLevel] = useState<Level>(goal?.level ?? options[0]), [cat, setCat] = useState<Category>(goal?.category ?? 'academics'), [measured, setMeasured] = useState(!!goal?.metric_name);
  const natural = endOf(level, now), due = goal?.due_date ?? (parent && natural > parent.due_date ? parent.due_date : natural);
  return <Form op="saveGoal" values={{ ...(goal && { id: goal.id }), ...(parent && { parent_id: parent.id }), level }} onDone={done} className="grid gap-5">
    {parent && !goal && <p className="text-lg leading-snug"><span className="text-soft">Towards: </span>{parent.title}</p>}
    {!goal && parent && options.length > 1 && <fieldset><legend className="mb-2 font-medium">For which period?</legend><div className="seg">{options.map(l => <label key={l}><input type="radio" name="period" value={l} checked={level === l} onChange={() => setLevel(l)} />{LEVEL_NAME[l]}</label>)}</div></fieldset>}
    {!goal && !parent ? <AreaPicker value={cat} onChange={setCat} /> : <input type="hidden" name="category" value={cat} />}
    <label className="label">{parent || (goal && goal.level !== 'year') ? 'Step' : 'Goal'}<input name="title" className="field !min-h-13 !text-lg" required minLength={4} maxLength={160} defaultValue={goal?.title} autoComplete="off" placeholder={parent ? 'Finish the kinematics chapter' : 'Reach the top 10 academically'} /></label>
    <Field label="Achieved when" hint="Something you could show another person."><textarea name="done_definition" className="field" required minLength={10} maxLength={600} defaultValue={goal?.done_definition} placeholder="50 problems solved and the chapter test passed" /></Field>
    <label className="label">Due<input key={due} name="due_date" type="date" required className="field !w-52" defaultValue={due} /></label>
    <Check checked={measured} onChange={e => setMeasured(e.target.checked)} label="Track a number" hint="For example class rank, paying customers or revenue." />
    {measured && <div className="grid grid-cols-2 gap-4"><label className="label col-span-2">What<input name="metric_name" required maxLength={60} className="field" defaultValue={goal?.metric_name ?? ''} placeholder="Class rank" /></label><label className="label">Starts at<input name="metric_start" type="number" inputMode="decimal" step="any" required className="field" defaultValue={goal?.metric_start ?? ''} /></label><label className="label">Target<input name="metric_target" type="number" inputMode="decimal" step="any" required className="field" defaultValue={goal?.metric_target ?? ''} /></label></div>}
    <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">{goal ? 'Save changes' : parent ? 'Add the step' : 'Add the goal'}</Submit></div>
  </Form>;
}

type View = 'goal' | 'step' | 'number' | 'edit';
const Ctx = createContext<(id: string, v?: View) => void>(() => {});
/** Opens a goal in the panel. The goal is in the address, so Back closes it and a link can point at it. */
export function GoalHost({ goals, now, children }: { goals: GoalView[]; now: string; children: ReactNode }) {
  const at = useAddress('goal'), { id, hide, back } = at, view = (at.view ?? 'goal') as View, found = goals.find(g => g.id === id), last = useRef<GoalView>(undefined), [ask, setAsk] = useState<'achieved' | 'dropped' | null>(null);
  if (found) last.current = found; // the panel keeps its content while it slides away
  const show = (goal: string, v: View = 'goal') => at.show(goal, v === 'goal' ? undefined : v), g = found ?? last.current, parent = g && { id: g.id, level: g.level, title: g.title, due_date: g.due_date }, live = g?.status === 'active';
  return <Ctx value={show}>{children}<Sheet open={!!found} hide={hide} back={view === 'goal' ? undefined : back} title={view === 'step' ? 'Add a step' : view === 'number' ? 'Update the number' : view === 'edit' ? 'Edit' : g ? `${LEVEL_NAME[g.level]} goal` : ''}>{g && (view === 'step' ? <Fields parent={parent} now={now} done={hide} /> : view === 'edit' ? <Fields goal={g} now={now} done={back} /> : view === 'number' ? <Number g={g} now={now} done={back} />
    : <div className="grid gap-6"><div className="grid gap-2"><h3 className="text-2xl leading-[1.08] font-semibold [font-stretch:84%]">{g.title}</h3><Facts items={[CATEGORIES[g.category], !live && (g.status === 'achieved' ? 'Marked as achieved by you' : 'Dropped'), `Due ${nice(g.due_date, FULL)}`, live && g.due_date < shift(now, 15) && <span key="d" className={g.due_date < now ? 'text-bad' : ''}>{dueText(g.due_date, now)}</span>]} /></div>
      <p className="text-lg leading-snug"><span className="text-soft">Achieved when: </span>{g.done_definition}</p>
      {g.metric_name && <div className="grid gap-4"><Metric g={g} />{live && <button type="button" className="btn btn-sm justify-self-start" onClick={() => show(g.id, 'number')}>Update the number</button>}</div>}
      <p className="text-soft">{g.planned ? `${g.planned} linked ${g.planned === 1 ? 'task' : 'tasks'}, ${g.done} done, ${g.proven} verified.` : 'No task has worked towards this yet.'}{g.chain.length > 0 && ` It serves “${g.chain.at(-1)}”.`}</p>
      <div className="flex flex-wrap gap-2">{/* a full page load, because the board has security rules of its own */}<a href={`/goals/${g.id}/plan`} className="btn"><Icon name="board" size={18} />{g.has_plan ? 'Open the planning board' : live ? 'Plan it on a board' : 'Planning board'}</a>{live && <More label="More about this goal" className="btn !px-3.5" items={[{ label: 'Edit', icon: 'edit', onSelect: () => show(g.id, 'edit') }, { label: 'Mark as achieved', icon: 'check', onSelect: () => setAsk('achieved') }, { label: 'Drop this goal', icon: 'close', onSelect: () => setAsk('dropped') }]} />}</div>
      {live ? g.level !== 'week' && <div className="sheet-foot"><button type="button" className={`btn flex-1 ${g.steps ? '' : 'btn-now'}`} onClick={() => show(g.id, 'step')}><Icon name="plus" size={18} />Add a step</button></div> : <div className="sheet-foot"><Do op="goalStatus" values={{ id: g.id, status: 'active' }} className="btn flex-1" busy="Reopening">Reopen this goal</Do></div>}
      <Sure open={ask === 'achieved'} close={() => setAsk(null)} op="goalStatus" values={{ id: g.id, status: 'achieved' }} question="Is this true today?" yes="Yes, it is achieved" onDone={hide}><p className="text-soft">You said it is achieved when: {g.done_definition}</p></Sure>
      <Sure open={ask === 'dropped'} close={() => setAsk(null)} op="goalStatus" values={{ id: g.id, status: 'dropped' }} question="Drop this goal?" yes="Drop it" onDone={hide}><p className="text-soft">It moves to the closed goals at the bottom of the page. Its record stays, and you can reopen it.</p></Sure></div>)}</Sheet></Ctx>;
}
const Number = ({ g, now, done }: { g: GoalView; now: string; done: () => void }) => <Form op="goalMetric" values={{ id: g.id }} onDone={done} className="grid gap-5"><p className="text-soft">{g.metric_name} started at {g.metric_start}, and the target is {g.metric_target}. Enter only official or counted numbers.</p>
  <div className="grid grid-cols-2 gap-4"><label className="label">{g.metric_name} now<input name="value" type="number" inputMode="decimal" step="any" required className="field !min-h-13 !text-lg" defaultValue={g.current ?? ''} /></label><label className="label">Date<input name="date" type="date" required max={now} defaultValue={now} className="field !min-h-13" /></label></div>
  <label className="label">Where it comes from<input name="note" maxLength={300} className="field" placeholder="First terminal exam result" autoComplete="off" /></label><div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save the number</Submit></div></Form>;
/** One goal on the ladder. */
export function GoalButton({ id, children, className = '', view, label }: { id: string; children: ReactNode; className?: string; view?: View; label?: string }) { const show = useContext(Ctx); return <button type="button" aria-label={label} className={className} onClick={() => show(id, view)}>{children}</button>; }
