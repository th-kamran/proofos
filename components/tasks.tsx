'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Confirm, Dialog, Do, Form, LocalError, Submit, toast } from './form.tsx';
import { Cat, Mark } from './ui.tsx';
import { CATEGORIES, hasProof, type Category, type EvidenceLevel } from '@/lib/score.ts';
import { KINDS, PRIORITY, stateOf, stateText } from '@/lib/labels.ts';
import { mins } from '@/lib/dates.ts';

export type TaskView = { id: string; title: string; done_definition: string; category: Category; priority: number; est_minutes: number; scheduled_time: string | null; goal_id: string | null; goal: string | null; is_main: boolean; self_report_ok: boolean; late: boolean; carried: number; status: string; level: EvidenceLevel; evidence_count: number; minutes: number; running_since: unknown; timer_forgotten: boolean; notes: string; obstacles: string };
export type GoalOption = { id: string; label: string; category: Category };

export function CategorySelect({ value, onChange, name = 'category' }: { value?: Category; onChange?: (c: Category) => void; name?: string }) {
  return <label className="label">Area<select name={name} className="field" defaultValue={value} onChange={e => onChange?.(e.target.value as Category)}>{Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;
}

export function TaskDialog({ date, goals, task, locked, hasMain, label, className }: { date: string; goals: GoalOption[]; task?: TaskView; locked?: boolean; hasMain?: boolean; label: string; className?: string }) {
  return <Dialog label={label} title={task ? 'Edit task' : locked ? 'Add an unplanned task' : 'Add a task'} className={className}>{close => <TaskFields {...{ date, goals, task, locked, hasMain, close }} />}</Dialog>;
}
function TaskFields({ date, goals, task, locked, hasMain, close }: { date: string; goals: GoalOption[]; task?: TaskView; locked?: boolean; hasMain?: boolean; close: () => void }) {
  const [cat, setCat] = useState<Category>(task?.category ?? 'academics'), routine = cat === 'health' || cat === 'discipline', options = goals.filter(g => g.category === cat);
  return <Form op="saveTask" values={{ date, ...(task && { id: task.id }) }} onDone={close} className="grid gap-4">
    {locked && <p className="hint">The plan is locked, so this task is recorded but does not count in today's score.</p>}
    <label className="label">Task<input name="title" className="field" required minLength={4} maxLength={140} defaultValue={task?.title} autoComplete="off" placeholder="Physical quantities: chapter and numericals" /></label>
    <label className="label">Definition of done<textarea name="done_definition" className="field" required minLength={12} maxLength={600} defaultValue={task?.done_definition} placeholder="Chapter finished, 20 numericals solved, mistakes listed, photo of the solutions submitted" /><span className="hint">Write it so that someone else could tell whether you finished.</span></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <CategorySelect value={cat} onChange={setCat} />
      <label className="label">Priority<select name="priority" className="field" defaultValue={task?.priority ?? (hasMain || locked ? 1 : 0)}>{PRIORITY.map((p, i) => <option key={p} value={i}>{p}</option>)}</select></label>
      <label className="label">Estimated minutes<input name="est_minutes" type="number" inputMode="numeric" className="field" required min={5} max={600} defaultValue={task?.est_minutes ?? 60} /></label>
      <label className="label">Start time, if fixed<input name="scheduled_time" type="time" className="field" defaultValue={task?.scheduled_time ?? ''} /></label>
    </div>
    {options.length > 0 && <label className="label">Goal it serves<select key={cat} name="goal_id" className="field" defaultValue={task?.goal_id ?? ''}><option value="">No goal</option>{options.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>}
    {!locked && <label className="check"><input type="checkbox" name="is_main" defaultChecked={task ? task.is_main : !hasMain} /><span>This is the main mission<span className="hint block">The one task that decides whether the day was worth it.</span></span></label>}
    {routine && <label className="check"><input type="checkbox" name="self_report_ok" defaultChecked={task ? task.self_report_ok : true} /><span>Self-report is enough<span className="hint block">For things like hygiene that cannot sensibly be proved. It stays labelled as self-reported.</span></span></label>}
    <Submit className="btn btn-main" busy="Saving">Save task</Submit>
  </Form>;
}

/** Photos are resized on the device, which also removes hidden data such as location. */
async function shrink(fd: FormData) {
  const f = fd.get('file');
  if (!(f instanceof File) || !f.size) return;
  let out: Blob = f;
  if (fd.get('kind') === 'image') try {
    const bmp = await createImageBitmap(f);
    const scaled = (longest: number, quality: number) => {
      const k = Math.min(1, longest / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', quality));
    };
    if (f.type === 'image/jpeg' || f.size > 900_000) out = await scaled(1800, 0.85) ?? f;
    const thumb = await scaled(320, 0.7); if (thumb) fd.set('thumb', thumb, 'thumb.jpg');
  } catch { /* not readable here: the server decides whether it accepts the original */ }
  if (out.size > 4_000_000) throw new LocalError('Files can be up to 4 MB. Choose a smaller one, or share it as a link.');
  fd.set('file', out, f.name);
}
type Kind = keyof typeof KINDS;
const MEANS: Record<Kind, string> = {
  image: 'Counts as evidence attached. It is stored privately, and nobody checks what it shows.',
  document: 'Counts as evidence attached. PDF, Office or text file, up to 4 MB.',
  link: 'The link is opened once to see whether it loads without a login. If it does, it is marked independently verifiable. If not, it only counts as your own record, so add a screenshot too.',
  text: 'Your own summary, notes or answers, at least 80 characters. Counts as evidence attached.',
  manual: 'For something only you can vouch for, such as a workout log. It stays self-reported and does not verify the task.',
};
export function EvidenceDialog({ task, label = 'Add evidence', className }: { task?: { id: string; title: string }; label?: string; className?: string }) {
  return <Dialog label={label} title="Add evidence" className={className}>{close => <EvidenceFields task={task} close={close} />}</Dialog>;
}
function EvidenceFields({ task, close }: { task?: { id: string; title: string }; close: () => void }) {
  const [kind, setKind] = useState<Kind>('image');
  return <Form op="addEvidence" values={task && { task_id: task.id }} prepare={shrink} onDone={close} className="grid gap-4">
    {task ? <p className="text-muted">For: {task.title}</p> : <CategorySelect />}
    <fieldset className="grid gap-2"><legend className="mb-1.5 font-medium">Type</legend><div className="seg">{(Object.keys(KINDS) as Kind[]).map(k => <label key={k}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} />{KINDS[k]}</label>)}</div><p className="hint">{MEANS[kind]}</p></fieldset>
    {(kind === 'image' || kind === 'document') && <label key={kind} className="label">File<input name="file" type="file" required accept={kind === 'image' ? 'image/*' : '.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv'} className="field file:mr-3 file:rounded-md file:border-0 file:bg-raised file:px-3 file:py-1 file:text-ink" /></label>}
    {kind === 'link' && <label className="label">Link<input name="url" type="url" required maxLength={2000} className="field" placeholder="https://github.com/you/project/commit/..." autoComplete="off" /></label>}
    {(kind === 'text' || kind === 'manual') && <label key={kind} className="label">{kind === 'text' ? 'Your work' : 'What you did'}<textarea name="body" required minLength={kind === 'text' ? 80 : 10} maxLength={20000} rows={6} className="field" placeholder={kind === 'manual' ? 'Push-ups 3 x 12, squats 3 x 20, plank 3 x 45 s' : ''} /></label>}
    <label className="label">What it shows<input name="description" required minLength={5} maxLength={300} className="field" placeholder="20 solved numericals with corrections" autoComplete="off" /></label>
    <Submit className="btn btn-main" busy={kind === 'link' ? 'Checking the link' : 'Saving'}>Save evidence</Submit>
  </Form>;
}

export function Clock({ minutes, running, est }: { minutes: number; running: boolean; est: number }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => { setExtra(0); if (!running) return; const t0 = Date.now(), i = setInterval(() => setExtra((Date.now() - t0) / 1000), 1000); return () => clearInterval(i); }, [minutes, running]);
  if (!running) return <span className="text-muted">{minutes >= 1 ? `${mins(minutes)} of ${mins(est)}` : mins(est)}</span>;
  const s = Math.floor(minutes * 60 + extra), p = (n: number) => String(n).padStart(2, '0');
  return <span className="font-semibold">{Math.floor(s / 3600)}:{p(Math.floor(s / 60) % 60)}:{p(s % 60)} <span className="font-normal text-muted">of {mins(est)}</span></span>;
}

/** One commitment. `open`: the day can still change. `live`: timers may run. `draft`: the plan is not locked yet. */
export function TaskCard({ t, date, open, live, draft, goals = [] }: { t: TaskView; date: string; open: boolean; live: boolean; draft: boolean; goals?: GoalOption[] }) {
  const id = { id: t.id }, done = t.status === 'completed', closed = !open && !draft, proven = hasProof(t);
  return <li className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3 py-5">
    <Mark state={stateOf(t, closed)} />
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h3 className="text-[17px] leading-snug">{t.title}</h3><Clock minutes={t.minutes} running={!!t.running_since} est={t.est_minutes} /></div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{t.is_main && <strong className="font-semibold text-ink">Main mission</strong>}<span>{PRIORITY[t.priority]}</span><Cat c={t.category} />{t.scheduled_time && <span>Starts {t.scheduled_time}</span>}{t.carried > 0 && <span>Moved {t.carried} {t.carried === 1 ? 'time' : 'times'}</span>}</p>
      <p><span className="text-muted">Done when: </span>{t.done_definition}</p>
      {t.goal && <p className="text-sm text-muted">Serves: {t.goal}</p>}
      {(t.obstacles || t.notes) && <div className="text-sm text-muted">{t.obstacles && <p>Obstacle: {t.obstacles}</p>}{t.notes && <p className="whitespace-pre-line">Notes: {t.notes}</p>}</div>}
      {t.timer_forgotten && open && <p>A timer ran for more than 5 hours, so it was counted as forgotten. Add the real minutes under Notes and time.</p>}
      {!draft && <p className={done && !proven && !t.self_report_ok ? 'font-medium' : 'text-muted'}>{stateText(t, closed)}{t.evidence_count > 0 && <>, <Link href={`/evidence?task=${t.id}`} className="link">{t.evidence_count} {t.evidence_count === 1 ? 'item' : 'items'} in the vault</Link></>}</p>}
      {draft ? <div className="flex flex-wrap gap-2"><TaskDialog date={date} goals={goals} task={t} label="Edit" /><Confirm op="deleteTask" values={id} label="Delete" question={`Delete "${t.title}" from this draft?`} yes="Delete task" /></div>
        : open ? <div className="mt-1 flex flex-wrap gap-2">
          {!done && (live || !!t.running_since) && (t.running_since ? <Do op="pauseTask" values={id} className="btn">Pause</Do> : <Do op="startTask" values={id} className="btn">{t.minutes >= 1 ? 'Resume' : 'Start'}</Do>)}
          {!done && <Do op="completeTask" values={id} className="btn btn-main" busy="Saving" onDone={() => { if (!proven && !t.self_report_ok) toast('Marked complete. It is a claim until you attach evidence.'); }}>Complete</Do>}
          <EvidenceDialog task={t} className={done && !proven && !t.self_report_ok ? 'btn btn-main' : 'btn'} />
          <Dialog label="Notes and time" title="Notes and time" className="btn btn-text">{close => <Form op="saveNotes" values={id} onDone={close} className="grid gap-4">
            <label className="label">What got in the way<textarea name="obstacles" maxLength={1000} className="field" defaultValue={t.obstacles} /></label>
            <label className="label">Notes<textarea name="notes" maxLength={2000} className="field" defaultValue={t.notes} /></label>
            <label className="label">Add minutes you worked without the timer<input name="minutes" type="number" inputMode="numeric" min={1} max={600} className="field" /></label>
            <Submit className="btn btn-main" busy="Saving">Save</Submit></Form>}</Dialog>
          {done && <Do op="completeTask" values={{ ...id, undo: '1' }} className="btn btn-text">Not done after all</Do>}
        </div> : !proven && done && <div><EvidenceDialog task={t} label="Add late evidence" className="btn btn-text -ml-2" /></div>}
    </div>
  </li>;
}
