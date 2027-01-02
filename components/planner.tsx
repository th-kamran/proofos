'use client';
import { useOptimistic, useRef, useState, useTransition, type ChangeEvent, type ReactNode } from 'react';
import { run, toast } from './form.tsx';
import { Icon } from './icons.tsx';
import { usePlan } from './day.tsx';
import { Block, Facts } from './ui.tsx';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import { LIMITS, PRIORITY } from '@/lib/labels.ts';
import { areaOf, goalOf, isVague, readTitle } from '@/lib/words.ts';
import { mins, weekdaysOf } from '@/lib/dates.ts';
import type { GoalOption, TaskView } from '@/lib/view.ts';

export type Known = { title: string; category: Category; est_minutes: number; done_definition: string; goal_id: string | null };
export type Suggest = { last?: { date: string; text: string }; left: { id: string; title: string; from: string }[]; tests: { id: string; title: string }[]; often: { id: string; title: string; est_minutes: number }[] };
const USUAL: Record<Category, number> = { academics: 45, business: 30, health: 30, discipline: 15 }, TIMES = [5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];
const ENDS: Partial<Record<Category, string[]>> = { academics: ['10 problems solved', '1 page of notes from memory', '1 past paper done'], business: ['1 draft ready to show', '3 messages sent', '1 page finished'] };
/** First tasks for someone who has none yet. */
const IDEAS: { title: string; category: Category; est_minutes: number }[] = [{ title: 'Solve 10 problems', category: 'academics', est_minutes: 45 }, { title: 'Message 2 customers', category: 'business', est_minutes: 20 }, { title: 'Workout', category: 'health', est_minutes: 30 }, { title: 'Phone in another room until 10:00', category: 'discipline', est_minutes: 15 }];

/** A value the app read out of the words. One tap opens the phone's own list to change it. */
const Pick = ({ label, value, onChange, children }: { label: string; value: string | number; onChange: (v: string) => void; children: ReactNode }) => <span className="pick"><select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>{children}</select></span>;
type Draft = { title: string; category: Category; est_minutes: number; scheduled_time: string; priority: number; done_definition: string; goal_id: string; self_report_ok: string; is_main: string };
type Own = { area?: Category; minutes?: number; time?: string; priority?: number };

/** One line for one task. Area, minutes, time and importance are read from the words and from earlier tasks. */
export function Entry({ date, tasks, goals, known = [], main, focus, added, children }: { date: string; tasks: { priority: number; is_main: boolean }[]; goals: GoalOption[]; known?: Known[]; main: boolean; focus?: boolean; added: (d: Draft) => Promise<boolean>; children?: ReactNode }) {
  const [title, setTitle] = useState(''), [own, setOwn] = useState<Own>({}), [done, setDone] = useState(''), [ask, setAsk] = useState(false), box = useRef<HTMLInputElement>(null), ends = useRef<HTMLInputElement>(null);
  const r = readTitle(title), name = r.title.trim(), old = known.find(k => k.title.toLowerCase() === name.toLowerCase()), goal = goalOf(name, goals), free = (p: number) => tasks.filter(t => t.priority === p).length < LIMITS[p], full = ![0, 1, 2].some(free);
  const category = own.area ?? old?.category ?? goal?.category ?? areaOf(name) ?? 'academics', minutes = own.minutes ?? r.minutes ?? old?.est_minutes ?? USUAL[category], time = own.time ?? r.time ?? '', guess = main && !tasks.some(t => t.is_main) && free(0) ? 0 : [1, 2, 0].find(free) ?? 1, priority = own.priority ?? r.priority ?? guess;
  const draft = (k?: Known | typeof IDEAS[number]): Draft => { const c = k?.category ?? category; return { title: k?.title ?? name, category: c, est_minutes: k?.est_minutes ?? minutes, scheduled_time: k ? '' : time, priority: k ? guess : priority, done_definition: k ? ('done_definition' in k ? k.done_definition : '') : done.trim() || old?.done_definition || '', goal_id: (k && 'goal_id' in k ? k.goal_id : k ? null : old?.goal_id ?? goal?.id) ?? '', self_report_ok: c === 'health' || c === 'discipline' ? 'on' : '', is_main: main && !tasks.some(t => t.is_main) ? 'on' : '' }; };
  const clear = () => { setTitle(''); setOwn({}); setDone(''); setAsk(false); };
  const add = async (d: Draft) => {
    if (d.title.length < 3) return box.current?.focus(); if (isVague(d.title, d.category) && !d.done_definition) { setAsk(true); requestAnimationFrame(() => ends.current?.focus()); return; }
    const keep = { title, own, done }; clear(); box.current?.focus(); if (!await added(d)) { setTitle(keep.title); setOwn(keep.own); setDone(keep.done); } // what was typed comes back if it was refused
  };
  const like = name.length > 1 ? known.filter(k => k.title.toLowerCase() !== name.toLowerCase() && k.title.toLowerCase().split(/\s+/).some(w => w.startsWith(name.toLowerCase())) || (name.length > 3 && k.title.toLowerCase().includes(name.toLowerCase()) && k.title.toLowerCase() !== name.toLowerCase())).slice(0, 3) : [], set = (o: Own) => setOwn(x => ({ ...x, ...o }));
  return <form onSubmit={e => { e.preventDefault(); void add(draft()); }} className="grid grid-cols-1 gap-3" data-composing={title ? '' : undefined}>
    <div className="flex gap-2"><input ref={box} className="field !min-h-14 flex-1 !text-lg" aria-label="Task" value={title} maxLength={140} onChange={e => { setTitle(e.target.value); setAsk(false); }} placeholder="Solve 20 numericals 45m" autoComplete="off" enterKeyHint="done" autoFocus={focus} disabled={full} />
      <button className={`btn !min-h-14 ${tasks.length ? '' : 'btn-now'}`} aria-disabled={full || name.length < 3}>Add</button></div>
    {full ? <p className="hint">Eight tasks are the most one day can hold.</p> : name.length > 2 && !ask && <div className="flex flex-wrap gap-2" role="group" aria-label="Read from your words">
      <Pick label="Area" value={category} onChange={v => set({ area: v as Category })}>{Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Pick>
      <Pick label="Time needed" value={minutes} onChange={v => set({ minutes: +v })}>{[...new Set([...TIMES, minutes])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{mins(m)}</option>)}</Pick>
      <Pick label="Importance" value={priority} onChange={v => set({ priority: +v })}>{PRIORITY.map((l, i) => <option key={l} value={i} disabled={!free(i)}>{l}{free(i) ? '' : ', full'}</option>)}</Pick>
      <span className="pick">{!time && <span aria-hidden="true" className="pick-none">Any time</span>}<input type="time" aria-label="Start at" value={time} className={time ? '' : 'absolute inset-0 !min-h-0 w-full cursor-pointer opacity-0'} onClick={e => { try { e.currentTarget.showPicker(); } catch { /* it opens by itself, or takes the keyboard */ } }} onChange={(e: ChangeEvent<HTMLInputElement>) => set({ time: e.target.value })} /></span></div>}
    {ask && <div className="grid gap-3 rounded-xl bg-raise p-4"><label className="label">What will be finished?<input ref={ends} className="field" value={done} maxLength={300} onChange={e => setDone(e.target.value)} placeholder="So that you can show it" autoComplete="off" enterKeyHint="done" /></label>
      <div className="flex flex-wrap gap-2">{ENDS[category]?.map(x => <button key={x} type="button" className="btn btn-sm" onClick={() => void add({ ...draft(), done_definition: x })}>{x}</button>)}</div></div>}
    {like.length > 0 && !ask && <ul className="grid gap-1" aria-label="Used before">{like.map(k => <li key={k.title}><button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-raise active:bg-raise" onClick={() => void add(draft(k))}><Icon name="plus" size={16} className="text-soft" /><span className="min-w-0 flex-1 truncate">{k.title}</span><span className="text-sm text-soft">{mins(k.est_minutes)}</span></button></li>)}</ul>}
    {children}
    {!tasks.length && !known.length && !name && <div className="flex flex-wrap gap-2">{IDEAS.map(x => <button key={x.title} type="button" className="btn btn-sm !border-line !font-medium" onClick={() => void add(draft(x))}><Icon name="plus" size={15} />{x.title}</button>)}</div>}
  </form>;
}

const chip = 'btn btn-sm !min-h-11 max-w-full !border-line !font-medium whitespace-nowrap';
/** Something to add with one tap, or to get rid of with another. */
const Chip = ({ text, from, add, drop, dropped }: { text: string; from?: string; add: () => void; drop: () => void; dropped: string }) => <span className="inline-flex max-w-full"><button type="button" className={`${chip} min-w-0 !rounded-r-none !border-r-0`} onClick={add}><Icon name="plus" size={16} /><span className="truncate">{text}</span>{from && <span className="flex-none font-normal text-soft">{from}</span>}</button><button type="button" className={`${chip} flex-none !rounded-l-none !px-2.5 text-soft`} aria-label={dropped} onClick={drop}><Icon name="close" size={15} /></button></span>;
/** The whole plan of one day: write, add what is already known, lock. */
export function Planner({ date, goals, known, suggest, limit, early, focus }: { date: string; goals: GoalOption[]; known: Known[]; suggest: Suggest; limit: number; early?: boolean; focus?: boolean }) {
  const h = usePlan(), [list, ghost] = useOptimistic(h.tasks as (TaskView & { ghost?: boolean })[], (cur, d: Draft) => [...cur, { ...d, id: `new-${d.title}`, ghost: true, is_main: !!d.is_main } as unknown as TaskView & { ghost?: boolean }]), [, start] = useTransition(), locking = useRef(false), total = list.reduce((a, t) => a + t.est_minutes, 0), over = total > limit;
  const added = (d: Draft) => new Promise<boolean>(ok => start(async () => { ghost(d); ok(await run('saveTask', { date, quiet: '1', ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)])) })); }));
  const act = (op: string, values: Record<string, string>) => start(async () => { await run(op, { date, ...values }); });
  const lock = () => { if (locking.current) return; locking.current = true; start(async () => { const ok = await run('lockPlan', { date }); locking.current = false; if (ok) toast('Plan locked. You can still take it back for 10 minutes.', () => run('unlockPlan', { date })); }); }; // operations run one after the other, so a task that is still on its way is part of it
  const remove = (t: TaskView) => start(async () => { if (await run('deleteTask', { id: t.id })) toast('Removed.', () => run('saveTask', { date, quiet: '1', title: t.title, done_definition: t.done_definition, category: t.category, priority: String(t.priority), est_minutes: String(t.est_minutes), scheduled_time: t.scheduled_time ?? '', cue: t.cue, goal_id: t.goal_id ?? '', is_main: t.is_main ? 'on' : '', self_report_ok: t.self_report_ok ? 'on' : '' })); });
  const any = suggest.last || suggest.left.length || suggest.tests.length || suggest.often.length;
  return <div className="grid grid-cols-1 gap-5">
    <Entry date={date} tasks={list} goals={goals} known={known} main focus={focus} added={added} />
    {list.length > 0 && <ul className="rows" aria-label="The plan">{list.map(t => <li key={t.id} className="flex items-center gap-1" aria-busy={t.ghost || undefined}><button type="button" disabled={t.ghost} className="row-hit grid min-w-0 flex-1 grid-cols-[18px_minmax(0,1fr)] gap-x-4 rounded-md py-3 text-left" onClick={() => h.show(t.id)}><Block state="planned" size={20} className="mt-[3px]" /><span className="grid gap-0.5"><strong className="text-[17px] leading-snug font-semibold">{t.title}</strong><Facts items={[t.is_main && <span key="m" className="font-semibold text-chalk">Main task</span>, CATEGORIES[t.category], mins(t.est_minutes), t.scheduled_time || t.cue, t.repeats > 0 && weekdaysOf(t.repeats)]} /></span></button>
      {!t.ghost && <button type="button" className="icon-btn" aria-label={`Remove ${t.title}`} onClick={() => remove(t)}><Icon name="close" size={18} /></button>}</li>)}</ul>}
    {!!any && <div className="flex flex-wrap gap-2" role="group" aria-label="Add with one tap">
      {suggest.last && !list.length && <button type="button" className={chip} onClick={() => act('samePlan', { from: suggest.last!.date })}><Icon name="undo" size={16} /><span className="truncate">{suggest.last.text}</span></button>}
      {suggest.tests.map(t => <Chip key={t.id} text={`Test yourself: ${t.title}`} add={() => act('planRevisit', { id: t.id })} drop={() => act('endRevisit', { id: t.id })} dropped={`Stop testing ${t.title}`} />)}
      {suggest.left.map(t => <Chip key={t.id} text={t.title} from={t.from} add={() => act('carryTask', { id: t.id })} drop={() => act('letGo', { id: t.id })} dropped={`Drop ${t.title}`} />)}
      {suggest.often.map(t => <button key={t.id} type="button" className={chip} onClick={() => act('repeatTask', { id: t.id })}><Icon name="plus" size={16} /><span className="truncate">{t.title}</span></button>)}
      {suggest.left.length > 2 && <button type="button" className="btn btn-text btn-sm !min-h-11" onClick={() => act('dropAll', { ids: JSON.stringify(suggest.left.map(t => t.id)) })}>Drop everything left over</button>}</div>}
    {list.length > 0 && <div className="grid gap-3 border-t border-line pt-4"><div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><p><strong className={`text-lg font-semibold ${over ? 'text-bad' : ''}`}>{mins(total)}</strong> <span className="text-soft">{over ? `is ${mins(total - limit)} more than you allow yourself` : 'planned'}</span></p>
      {early ? <p className="text-soft">You can lock it the evening before.</p> : <button type="button" className="btn btn-now !min-h-13 !px-7 !text-lg max-sm:w-full" onClick={lock}>Lock the plan</button>}</div>
      {!early && <p className="hint">Only locked tasks count. What you do not finish stays on the record.</p>}</div>}
  </div>;
}
/** A task that came up after the plan was locked, or one written from anywhere with the plus button. */
export function QuickAdd({ date, tasks, goals, locked, done, focus }: { date: string; tasks: TaskView[]; goals: GoalOption[]; locked: boolean; done?: () => void; focus?: boolean }) {
  const added = async (d: Draft) => { const ok = await run('saveTask', { date, quiet: '1', ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)])) }); if (ok) { toast(locked ? 'Added to the record of today.' : 'Added to the plan.'); done?.(); } return ok; };
  return <Entry date={date} tasks={tasks} goals={goals} main={!locked} focus={focus} added={added} known={NONE}>{locked && <p className="hint">The plan is locked, so this goes on the record but not into the score.</p>}</Entry>;
}
const NONE: Known[] = [];
export function AddLate({ goals }: { goals: GoalOption[] }) {
  const h = usePlan(), [open, setOpen] = useState(false);
  return open ? <div className="rounded-xl bg-raise p-4 sm:p-5"><QuickAdd date={h.date} tasks={h.tasks} goals={goals} locked focus /></div> : <button type="button" className="btn w-full !justify-start gap-3 !border-dashed !py-3.5 text-soft" onClick={() => setOpen(true)}><Icon name="plus" />Something unplanned came up</button>;
}
