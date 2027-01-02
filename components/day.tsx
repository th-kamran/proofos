'use client';
import { createContext, useContext, useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { Dialog as Full } from '@base-ui/react/dialog';
import { Compose, Repeat } from './compose.tsx';
import { Form, run, Submit, Sure, toast } from './form.tsx';
import { Icon } from './icons.tsx';
import { Sheet, Tip, useAddress } from './overlay.tsx';
import { Prove } from './prove.tsx';
import { Block, blockOf, DayBar, DayLine, Facts } from './ui.tsx';
import { CATEGORIES, hasProof } from '@/lib/score.ts';
import { KINDS, PRIORITY, STATUS, stateText } from '@/lib/labels.ts';
import { mins, weekdaysOf } from '@/lib/dates.ts';
import type { GoalOption, Proof, TaskView } from '@/lib/view.ts';

type View = 'task' | 'prove' | 'notes' | 'edit' | 'focus';
/** `open`: the day can still change. `live`: timers may run. `draft`: the plan is not locked yet. `undo`: it was locked a moment ago and can still be taken back. */
type Flags = { date: string; open: boolean; live: boolean; draft: boolean; closed: boolean; undo?: boolean };
type Host = Flags & { tasks: TaskView[]; proofs: Proof[]; show: (id: string, v?: View) => void; act: (t: TaskView, what: 'start' | 'pause' | 'claim' | 'undo') => void };
const Ctx = createContext<Host | null>(null);
export const usePlan = () => useHost();
const useHost = () => { const h = useContext(Ctx); if (!h) throw new Error('TaskHost is missing'); return h; };

const settled = (t: TaskView) => t.status === 'completed' && (hasProof(t) || t.self_report_ok);
const bare = (t: TaskView) => t.status === 'completed' && !settled(t);
const byTime = (a: TaskView, b: TaskView) => (a.scheduled_time ?? '99').localeCompare(b.scheduled_time ?? '99') || a.priority - b.priority;
export const currentOf = (tasks: TaskView[]) => tasks.find(t => t.running_since) ?? tasks.find(t => t.is_main && t.status !== 'completed') ?? tasks.filter(t => t.status !== 'completed').sort((a, b) => a.priority - b.priority || byTime(a, b))[0];

/** Holds the tasks of one day. Presses show at once and are corrected if the server disagrees. */
export function TaskHost({ tasks, proofs = [], goals = [], children, ...flags }: Flags & { tasks: TaskView[]; proofs?: Proof[]; goals?: GoalOption[]; children: ReactNode }) {
  const [list, bump] = useOptimistic(tasks, (cur, p: Partial<TaskView> & { id: string }) => cur.map(t => t.id === p.id ? { ...t, ...p } : p.running_since ? { ...t, running_since: null } : t)), [, start] = useTransition();
  const loaded = useRef({ tasks, at: 0 }); if (loaded.current.tasks !== tasks || !loaded.current.at) loaded.current = { tasks, at: Date.now() }; // when the minutes of these tasks were counted
  const at = useAddress('task'), { id, hide, back } = at, view = (at.view ?? 'task') as View, found = list.find(t => t.id === id), last = useRef<TaskView>(undefined);
  if (found) last.current = found; // the panel keeps its content while it slides away
  const show = (task: string, v: View = 'task') => at.show(task, v === 'task' ? undefined : v);
  const act: Host['act'] = (t, what) => start(async () => {
    bump({ id: t.id, ...(t.running_since ? { minutes: t.minutes + (Date.now() - loaded.current.at) / 60_000 } : {}), ...(what === 'start' ? { running_since: Date.now() } : what === 'pause' ? { running_since: null } : what === 'claim' ? { status: 'completed', running_since: null } : { status: 'planned' }) });
    const ok = await run(what === 'start' ? 'startTask' : what === 'pause' ? 'pauseTask' : 'completeTask', { id: t.id, ...(what === 'undo' && { undo: '1' }) });
    if (ok && what === 'claim') { navigator.vibrate?.(12); toast(t.self_report_ok || hasProof(t) ? 'Done.' : 'Marked as done. It is a claim until you prove it.', () => act(t, 'undo')); }
  });
  const host: Host = { ...flags, tasks: list, proofs, show, act }, t = found ?? last.current, editing = flags.draft && view === 'task' ? 'edit' : view;
  return <Ctx value={host}>{children}
    <Sheet open={!!found && view !== 'focus'} hide={hide} back={!flags.draft && ['prove', 'notes'].includes(view) ? back : undefined} title={editing === 'prove' ? 'Prove it' : editing === 'notes' ? 'Notes and time' : editing === 'edit' ? 'Edit task' : t?.is_main ? 'Main task' : t?.late ? 'Added after locking' : 'Task'}>
      {t && (editing === 'prove' ? <Prove task={t} close={hide} /> : editing === 'notes' ? <Notes t={t} done={back} /> : editing === 'edit' ? <><Compose task={t} date={flags.date} goals={goals} tasks={list} hasMain={list.some(x => x.is_main && x.id !== t.id)} done={hide} /><Remove t={t} done={hide} /></> : <Task t={t} />)}
    </Sheet>
    {found && view === 'focus' && <Focus t={found} hide={hide} />}
  </Ctx>;
}

/* Time */
const two = (n: number) => String(n).padStart(2, '0'), hms = (s: number) => `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
export function useSeconds(minutes: number, running: boolean, every = 1000) {
  const [extra, setExtra] = useState(0);
  useEffect(() => { setExtra(0); if (!running) return; const t0 = Date.now(), i = setInterval(() => setExtra((Date.now() - t0) / 1000), every); return () => clearInterval(i); }, [minutes, running, every]);
  return Math.floor(minutes * 60 + extra);
}
const Ticking = ({ t }: { t: TaskView }) => <>{hms(useSeconds(t.minutes, true))}</>;
export const Spent = ({ t }: { t: TaskView }) => t.running_since ? <span className="font-semibold text-chalk"><Ticking t={t} /></span> : <>{t.minutes >= 1 ? `${mins(t.minutes)} of ${mins(t.est_minutes)}` : mins(t.est_minutes)}</>;
/** While a task runs, its block is shaded in step with the time. */
export function LiveBlock({ t, ...rest }: { t: TaskView } & Partial<Parameters<typeof Block>[0]>) {
  const { closed, draft } = useHost(), s = useSeconds(t.minutes, !!t.running_since, 5000);
  return <Block {...blockOf(t, closed && !draft)} fill={s / 60 / t.est_minutes} {...rest} />;
}

/* The task in the panel */
const provable = (t: TaskView) => !t.self_report_ok;
function Actions({ t, big }: { t: TaskView; big?: boolean }) {
  const h = useHost(), done = t.status === 'completed', running = !!t.running_since, prove = () => h.show(t.id, 'prove'), now = `btn btn-now ${big ? 'max-sm:w-full !min-h-13 !px-7 !text-lg' : 'flex-1'}`;
  const claim = <button type="button" className={`btn btn-text ${big ? 'max-sm:w-full' : ''}`} onClick={() => h.act(t, 'claim')}>Done, no proof yet</button>, side = big ? 'btn max-sm:flex-1' : 'btn';
  if (h.closed) return hasProof(t) || !done ? null : <button type="button" className="btn flex-1" onClick={prove}>Add late proof</button>;
  if (!h.open) return null;
  if (done) return <>{settled(t) ? <button type="button" className="btn flex-1" onClick={prove}>Add more proof</button> : <button type="button" className={now} onClick={prove}>Prove it</button>}<button type="button" className="btn btn-text" onClick={() => h.act(t, 'undo')}>Not done after all</button></>;
  const finish = provable(t) ? <button type="button" className={running || !h.live ? now : side} onClick={prove}>Prove it</button> : <button type="button" className={running || !h.live ? now : side} onClick={() => h.act(t, 'claim')}>Done</button>;
  return running ? <>{finish}<button type="button" className={side} onClick={() => h.act(t, 'pause')}><Icon name="pause" size={18} />Pause</button><Tip text="Only this task on the screen"><button type="button" className={side} onClick={() => h.show(t.id, 'focus')}><Icon name="focus" size={18} />Focus</button></Tip>{provable(t) && claim}</>
    : <>{h.live && <button type="button" className={now} onClick={() => h.act(t, 'start')}><Icon name="play" size={18} />{t.minutes >= 1 ? 'Continue' : 'Start'}</button>}{finish}{provable(t) && claim}</>;
}
function Task({ t }: { t: TaskView }) {
  const h = useHost(), mine = h.proofs.filter(p => p.task_id === t.id), when = [t.scheduled_time, t.cue].filter(Boolean).join(', ');
  const facts: [string, ReactNode][] = [['Time', <Spent key="t" t={t} />], ['When', when], ['Area', CATEGORIES[t.category]], ['Importance', PRIORITY[t.priority]], ['Goal', t.goal], ['Repeats', t.repeats > 0 && weekdaysOf(t.repeats)], ['Moved forward', t.carried > 0 && `${t.carried} ${t.carried === 1 ? 'time' : 'times'}`]];
  return <div className="grid gap-6">
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4"><LiveBlock t={t} size={34} className="mt-1" /><div><h3 className="text-2xl leading-[1.05] font-semibold [font-stretch:84%]">{t.title}</h3><p className="mt-2 text-soft">{stateText(t, h.closed)}</p></div></div>
    {t.done_definition && <p className="text-lg leading-snug"><span className="text-soft">Done when: </span>{t.done_definition}</p>}
    {t.timer_forgotten && h.open && <p className="rounded-[10px] bg-raise px-4 py-3">A timer ran for more than 5 hours, so it was counted as forgotten. Add the real minutes below.</p>}
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">{facts.filter(f => f[1]).map(([k, v]) => <div key={k} className="contents"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}</dl>
    {mine.length > 0 && <div><h3 className="mb-2">Proof</h3><ul className="grid gap-2">{mine.map(p => <li key={p.id}><Link href={`/evidence?task=${t.id}`} className="flex items-center gap-3 rounded-[10px] bg-raise p-2.5 pr-4">{p.kind === 'image' && p.file_id
      // eslint-disable-next-line @next/next/no-img-element -- private file
      ? <img src={`/api/files/${p.file_id}?thumb=1`} alt="" className="size-13 flex-none rounded-md bg-sink object-cover" /> : <span className="grid size-13 flex-none place-items-center rounded-md bg-sink text-soft"><Icon name={p.kind === 'link' ? 'link' : p.kind === 'document' ? 'file' : p.kind === 'manual' ? 'word' : 'pen'} /></span>}
      <span className="min-w-0"><span className="block truncate font-medium">{p.description}</span><span className="text-sm text-soft">{KINDS[p.kind as keyof typeof KINDS]}, {STATUS[p.status as keyof typeof STATUS].toLowerCase()}</span></span></Link></li>)}</ul></div>}
    {(t.obstacles || t.notes) && <dl className="grid gap-3">{t.obstacles && <div><dt className="text-sm text-soft">What got in the way</dt><dd className="whitespace-pre-line">{t.obstacles}</dd></div>}{t.notes && <div><dt className="text-sm text-soft">Notes</dt><dd className="whitespace-pre-line">{t.notes}</dd></div>}</dl>}
    <div className="grid justify-items-start gap-1">{h.open && <button type="button" className="link py-2 text-soft" onClick={() => h.show(t.id, 'notes')}>{t.obstacles || t.notes ? 'Edit notes, or add minutes' : 'Add a note or extra minutes'}</button>}
      {t.category === 'academics' && t.status === 'completed' && !t.revisit_id && (t.back ? <p className="py-2 text-soft">It comes back as a test from memory.</p> : <button type="button" className="link py-2 text-soft" onClick={() => void run('bringBack', { id: t.id })}>Test me on this again in 2 days</button>)}
      {!t.revisit_id && <Again t={t} />}</div>
    {h.closed && !hasProof(t) && t.status === 'completed' && <p className="text-sm text-soft">You can still add proof to the vault. The score of a closed day never changes.</p>}
    {(h.open || (h.closed && t.status === 'completed' && !hasProof(t))) && <div className="sheet-foot"><Actions t={t} /></div>}
  </div>;
}
/** Turns a task into one that plans itself on the chosen weekdays. */
function Again({ t }: { t: TaskView }) {
  const [open, setOpen] = useState(false), [days, setDays] = useState(t.repeats);
  return !open ? <button type="button" className="link py-2 text-soft" onClick={() => setOpen(true)}>{t.repeats ? 'Change when it repeats' : 'Repeat this task'}</button>
    : <div className="grid w-full gap-3 rounded-xl bg-raise p-4"><Repeat value={days} onChange={setDays} /><button type="button" className="btn btn-sm justify-self-start" onClick={async () => { if (await run('repeat', { id: t.id, days: String(days) })) setOpen(false); }}>Save</button></div>;
}
const Notes = ({ t, done }: { t: TaskView; done: () => void }) => <Form op="saveNotes" values={{ id: t.id }} onDone={done} className="grid gap-5">
  <label className="label">What got in the way<textarea name="obstacles" maxLength={1000} className="field" defaultValue={t.obstacles} placeholder="Phone on the desk, unclear question 14" /></label>
  <label className="label">Notes<textarea name="notes" maxLength={2000} className="field" defaultValue={t.notes} /></label>
  <label className="label">Minutes you worked without the timer<input name="minutes" type="number" inputMode="numeric" min={1} max={600} className="field !w-32" /></label>
  <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save</Submit></div></Form>;
function Remove({ t, done }: { t: TaskView; done: () => void }) {
  const [ask, setAsk] = useState(false);
  return <><button type="button" className="btn btn-text mt-3 -ml-2.5 !text-bad" onClick={() => setAsk(true)}><Icon name="trash" size={18} />Delete this task</button>
    <Sure open={ask} close={() => setAsk(false)} op="deleteTask" values={{ id: t.id }} question={`Delete “${t.title}” from this draft?`} yes="Delete task" onDone={done} /></>;
}

/** Only the running task, for working without looking at anything else. Keeps the screen on. */
function Focus({ t, hide }: { t: TaskView; hide: () => void }) {
  const h = useHost(), s = useSeconds(t.minutes, !!t.running_since), over = Math.floor(s / 60) - t.est_minutes;
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined, gone = false;
    const hold = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { if (gone) l?.release(); else lock = l; }).catch(() => {}); };
    hold(); document.addEventListener('visibilitychange', hold); return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, []);
  return <Full.Root open onOpenChange={o => { if (!o) hide(); }}><Full.Portal><Full.Popup className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-board px-5 pt-[calc(12px+env(safe-area-inset-top,0px))] pb-[calc(24px+env(safe-area-inset-bottom,0px))] outline-0 sm:px-10">
    <div className="flex justify-end"><Full.Close className="btn btn-text"><Icon name="close" size={18} />Leave focus</Full.Close></div>
    <div className="m-auto grid w-full max-w-[860px] justify-items-center gap-7 py-6 text-center">
      <Full.Title className="max-w-[20ch] text-4xl font-semibold [font-stretch:80%]">{t.title}</Full.Title>
      {t.done_definition && <p className="max-w-[44ch] text-lg text-soft">Done when: {t.done_definition}</p>}
      <LiveBlock t={t} size={0} className="!rounded-[4px]" style={{ width: 'min(100%, 460px)', height: 'clamp(88px, 20dvh, 190px)' }} />
      <p role="timer" aria-label={`${Math.floor(s / 60)} minutes worked`} className="text-6xl font-light [font-stretch:84%]">{hms(s)}</p>
      <p className="-mt-4 text-soft">{over > 0 ? `${mins(over)} over the ${mins(t.est_minutes)} you planned` : `of ${mins(t.est_minutes)}`}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5"><button type="button" className="btn btn-now !min-h-13 !px-8 !text-lg" onClick={() => provable(t) ? h.show(t.id, 'prove') : (h.act(t, 'claim'), hide())}>{provable(t) ? 'Prove it' : 'Done'}</button>
        <button type="button" className="btn !min-h-13 !px-6" onClick={() => h.act(t, t.running_since ? 'pause' : 'start')}><Icon name={t.running_since ? 'pause' : 'play'} size={18} />{t.running_since ? 'Pause' : 'Continue'}</button></div>
    </div>
  </Full.Popup></Full.Portal></Full.Root>;
}

/* Lists */
export function Row({ t, line, end }: { t: TaskView; line?: ReactNode; end?: ReactNode }) {
  const h = useHost(), when = t.scheduled_time ?? t.cue;
  return <li className="flex items-start gap-1"><button type="button" className="row-hit grid min-w-0 flex-1 grid-cols-[18px_minmax(0,1fr)] gap-x-4 rounded-md py-3.5 text-left" onClick={() => h.show(t.id)}>
    <LiveBlock t={t} className="mt-[3px]" /><span className="grid gap-0.5"><strong className="text-[17px] leading-snug font-semibold">{t.title}</strong>{line ?? <Facts items={[t.is_main && 'Main task', when, CATEGORIES[t.category], <Spent key="s" t={t} />]} />}</span></button>{end && <span className="flex-none py-1.5">{end}</span>}</li>;
}
const StartButton = ({ t }: { t: TaskView }) => { const h = useHost(); return h.live ? <Tip text={t.minutes >= 1 ? 'Continue' : 'Start'}><button type="button" className="icon-btn" aria-label={`${t.minutes >= 1 ? 'Continue' : 'Start'}: ${t.title}`} onClick={() => h.act(t, 'start')}><Icon name="play" /></button></Tip> : null; };
const ProveNow = ({ t }: { t: TaskView }) => { const h = useHost(); return h.open ? <button type="button" className="btn btn-sm mt-1" onClick={() => h.show(t.id, 'prove')}>Prove it</button> : null; };
/** The next step, on the one row it belongs to. */
const Step = ({ t }: { t: TaskView }) => { const h = useHost(); return !h.live ? <ProveNow t={t} /> : t.running_since ? <button type="button" className="btn btn-now btn-sm mt-1" onClick={() => provable(t) ? h.show(t.id, 'prove') : h.act(t, 'claim')}>{provable(t) ? 'Prove it' : 'Done'}</button>
  : <button type="button" className="btn btn-now btn-sm mt-1" onClick={() => h.act(t, 'start')}>{t.minutes >= 1 ? 'Continue' : 'Start'}</button>; };
const Group = ({ title, children, note }: { title: string; children: ReactNode[]; note?: string }) => children.length > 0 && <section><h2>{title}</h2>{note && <p className="mt-1 text-soft">{note}</p>}<ul className="rows mt-1">{children}</ul></section>;
const provenLine = (t: TaskView) => hasProof(t) ? `${t.level === 'independently_verifiable' ? 'A public link shows it' : 'Evidence attached'}${t.minutes >= 1 ? `, ${mins(t.minutes)}` : ''}` : 'Your word, as agreed';

/** The locked day, in the order things need attention. */
export function DayList({ late }: { late?: boolean }) {
  const h = useHost(), all = h.tasks.filter(t => t.late === !!late), now = all.filter(t => t.running_since), todo = all.filter(t => t.status !== 'completed' && !t.running_since).sort(byTime), wait = all.filter(bare), done = all.filter(settled), cur = h.closed ? undefined : currentOf(h.tasks);
  if (late) return <ul className="rows">{all.map(t => <Row key={t.id} t={t} end={bare(t) ? <ProveNow t={t} /> : t.status !== 'completed' && !t.running_since && <StartButton t={t} />} />)}</ul>;
  return <div className="grid gap-10">
    <Group title="Now">{now.map(t => <Row key={t.id} t={t} end={<Step t={t} />} />)}</Group>
    <Group title={h.closed ? 'Not done' : 'To do'}>{todo.map(t => <Row key={t.id} t={t} end={h.closed ? null : t === cur || !h.live ? <Step t={t} /> : <StartButton t={t} />} />)}</Group>
    <Group title={h.closed ? 'Only claimed' : 'Waiting for proof'} note={h.open ? `You said ${wait.length === 1 ? 'this is' : 'these are'} done. Nothing shows it yet.` : undefined}>{wait.map(t => <Row key={t.id} t={t} end={<ProveNow t={t} />} />)}</Group>
    <Group title="Finished">{done.map(t => <Row key={t.id} t={t} line={<span className="text-sm text-soft">{provenLine(t)}</span>} />)}</Group>
  </div>;
}
export const HostBar = ({ labels, height }: { labels?: boolean; height?: number }) => { const h = useHost(), plan = h.tasks.filter(t => !t.late); return <div className="grid gap-4"><DayBar tasks={plan} closed={h.closed} labels={labels} height={height} open={h.show} />{!h.draft && <div className="flex flex-wrap items-center justify-between gap-x-6"><DayLine tasks={plan} />{h.undo && <button type="button" className="link py-2 text-sm text-soft" onClick={() => void run('unlockPlan', { date: h.date })}>Change the plan</button>}</div>}</div>; };

/* The first thing on the dashboard: what to do now */
export function Now() {
  const h = useHost(), plan = h.tasks.filter(t => !t.late), t = currentOf(h.tasks), wait = plan.filter(bare), big = 'btn btn-now max-sm:w-full !min-h-13 !px-7 !text-lg';
  if (!t) return <section className="grid justify-items-start gap-5"><div className="grid gap-2"><h2 className="!text-3xl lg:!text-4xl">All tasks are done</h2><p className="text-lg text-soft">{wait.length ? `${wait.length} still ${wait.length === 1 ? 'needs' : 'need'} proof. Nothing can change after you close the day.` : 'Close the day to get its score.'}</p></div>
    <div className="flex flex-wrap gap-2.5 max-sm:w-full">{wait.length > 0 && <button type="button" className={big} onClick={() => h.show(wait[0].id, 'prove')}>Prove the next one</button>}<Link href="/missions/review" className={wait.length ? 'btn !min-h-13 max-sm:w-full' : big}>Review the day</Link></div></section>;
  const long = t.title.length > 42;
  return <section className="grid gap-5">
    <div className={`grid gap-x-8 gap-y-3 ${t.running_since ? 'sm:grid-cols-[minmax(0,1fr)_auto]' : ''}`}>
      <div className="grid gap-2.5"><h2 className={long ? '!text-2xl lg:!text-3xl' : '!text-3xl lg:!text-4xl'}><button type="button" className="text-left" onClick={() => h.show(t.id)}>{t.title}</button></h2>{t.done_definition && <p className="leading-snug"><span className="text-soft">Done when: </span>{t.done_definition}</p>}</div>
      <p className={t.running_since ? 'sm:text-right' : ''}>{t.running_since ? <><span role="timer" className="text-3xl leading-none font-medium [font-stretch:84%] sm:block"><Ticking t={t} /></span><span className="text-soft max-sm:ml-2">of {mins(t.est_minutes)}</span></> : <span className="text-soft">{[t.scheduled_time ? `Planned for ${t.scheduled_time}` : t.cue, t.minutes >= 1 ? `${mins(t.minutes)} of ${mins(t.est_minutes)} done` : mins(t.est_minutes)].filter(Boolean).join(', ')}</span>}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2.5"><Actions t={t} big /></div>
  </section>;
}
export function Waiting() {
  const wait = useHost().tasks.filter(bare);
  return wait.length > 0 && <section><h2>Waiting for proof</h2><p className="mt-1 text-soft">You said {wait.length === 1 ? 'this is' : 'these are'} done. Nothing shows it yet.</p><ul className="rows mt-1">{wait.map(t => <Row key={t.id} t={t} end={<ProveNow t={t} />} />)}</ul></section>;
}
/** The day's tasks as they are now, for anything that calculates from them. */
export const useDay = () => useHost().tasks;
export function Next() {
  const h = useHost(), cur = currentOf(h.tasks), next = h.tasks.filter(t => t.status !== 'completed' && t !== cur).sort(byTime);
  return <section><div className="flex min-h-11 items-center justify-between gap-4"><h2>{next.length ? 'Next' : 'Nothing else is waiting'}</h2><Link href="/missions" className="link text-soft">Daily Missions</Link></div>{next.length > 0 && <ul className="rows">{next.map(t => <Row key={t.id} t={t} end={<StartButton t={t} />} />)}</ul>}</section>;
}
/** The running task, visible from every other page. */
export function RunningPill({ t, compact }: { t: TaskView; compact?: boolean }) {
  const s = useSeconds(t.minutes, true), title = useRef('');
  useEffect(() => () => { if (title.current) document.title = title.current; }, []);
  useEffect(() => { if (!/^\d+:\d\d:\d\d /.test(document.title)) title.current = document.title; document.title = `${hms(s)} ${t.title}`; }, [s, t.title]); // the tab shows the time too
  return <Link href={`/missions?date=${t.date}&task=${t.id}`} className={`flex items-center gap-3 rounded-lg border-[1.5px] border-line bg-board ${compact ? 'min-h-10 flex-none px-3 2xl:max-w-72' : 'min-h-13 w-full px-4'}`}><Block state="running" size={18} fill={s / 60 / t.est_minutes} /><span className="font-semibold">{hms(s)}</span><span className={`min-w-0 truncate text-sm text-soft ${compact ? 'sr-only 2xl:not-sr-only' : ''}`}>{t.title}</span></Link>;
}
