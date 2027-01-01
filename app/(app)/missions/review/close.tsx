'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HostBar, Left, useDay, Waiting } from '@/components/day.tsx';
import { Check, Field, Form, Submit } from '@/components/form.tsx';
import { ScoreBar } from '@/components/report.tsx';
import { Block } from '@/components/ui.tsx';
import { computeScore, type Weights } from '@/lib/score.ts';
import { OUTCOME } from '@/lib/labels.ts';

const STEPS = ['The record', 'What happened', 'Tomorrow', 'Close it'], EMPTY = { unfinished: '', distracted: '', achievement: '', change: '', sleep_hours: '', difficult: '' };
type Answers = typeof EMPTY;
/** Four short steps. The answers are kept on this device until the day is closed, so leaving halfway loses nothing. */
export function CloseDay({ date, name, long, weights, slips }: { date: string; name: string; long: string; weights: Weights; slips: { id: string; text: string }[] }) {
  const [step, go] = useState(0), [v, setV] = useState<Answers>(EMPTY), [sure, setSure] = useState(false), router = useRouter(), body = useRef<HTMLDivElement>(null), key = `proofos-review-${date}`, tasks = useDay();
  const left = tasks.filter(t => !t.late && t.status !== 'completed').length, sleep = v.sleep_hours === '' ? null : +v.sleep_hours, score = computeScore(tasks, sleep, weights);
  useEffect(() => { try { const old = JSON.parse(localStorage.getItem(key) ?? 'null'); if (old) setV(x => ({ ...x, ...old })); } catch { /* storage is off: the form still works */ } }, [key]);
  const set = (k: keyof Answers, x: string) => setV(o => { const n = { ...o, [k]: x }; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* as above */ } return n; });
  const show = (n: number) => { go(n); scrollTo({ top: 0 }); requestAnimationFrame(() => body.current?.querySelector<HTMLElement>('h1')?.focus()); };
  const next = () => { const bad = [...body.current!.querySelectorAll<HTMLInputElement>(`[data-step="${step}"] :is(input, textarea)`)].find(f => !f.checkValidity()); if (bad) bad.reportValidity(); else show(step + 1); };
  const area = (k: keyof Answers, label: string, min: number, hint?: string) => <Field label={label} hint={hint} className="!text-lg"><textarea name={k} className="field" required minLength={min} maxLength={1000} value={v[k]} onChange={e => set(k, e.target.value)} /></Field>;
  const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => <div data-step={n} hidden={step !== n}>{step === n && <h1 tabIndex={-1} className="mb-7 outline-0">{title}</h1>}{children}</div>;

  return <div ref={body} className="grid gap-8">
    <ol aria-label="Steps" className="grid grid-cols-4 gap-1.5">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined}><button type="button" disabled={i > step} className="grid w-full gap-2 text-left disabled:cursor-default" onClick={() => show(i)}><Block state={i < step ? 'verified' : i === step ? 'completed' : 'planned'} size={0} className="h-3.5" /><span className={`text-sm leading-tight ${i === step ? 'font-semibold' : 'text-soft'}`}>{s}</span></button></li>)}</ol>
    <Form op="closeDay" values={{ date }} onDone={() => { try { localStorage.removeItem(key); } catch { /* as above */ } router.push(`/missions?date=${date}&fresh=1`); }} className="grid gap-8">
      {Step({ n: 0, title: `What ${name} shows`, children: <div className="grid gap-10"><p className="-mt-3 text-soft">{long}. Nothing can change once the day is closed, so prove what you can first.</p><HostBar labels height={52} /><Waiting /><Left />{slips.length > 0 && <section><h2 className="mb-2">Logged distractions and breaks</h2><ul className="rows">{slips.map(s => <li key={s.id} className="py-2.5">{s.text}</li>)}</ul></section>}</div> })}
      {Step({ n: 1, title: 'What happened?', children: <div className="grid gap-6">{area('achievement', `What was your biggest achievement ${name}?`, 2, 'A small one counts.')}{left > 0 && area('unfinished', `What stopped the ${left === 1 ? 'unfinished task' : `${left} unfinished tasks`}?`, 5, 'The real reason, not the polite one.')}{area('distracted', 'What distracted you?', 2, 'If nothing did, write “Nothing”.')}</div> })}
      {Step({ n: 2, title: 'What changes tomorrow?', children: <div className="grid gap-7">{area('change', 'One thing you will do differently', 5)}
        <fieldset><legend className="mb-2.5 text-lg font-[560]">How long did you sleep last night?</legend><div className="seg">{[5, 6, 7, 8, 9].map(h => <label key={h}><input type="radio" name="preset" checked={v.sleep_hours === String(h)} onChange={() => set('sleep_hours', String(h))} />{h} h</label>)}<input name="sleep_hours" type="number" inputMode="decimal" aria-label="Hours slept" step="0.25" min={0} max={16} required className="field !min-h-11 !w-24 !flex-none !py-1" value={v.sleep_hours} onChange={e => set('sleep_hours', e.target.value)} /></div><p className="hint mt-2.5">7 hours or more earns full credit. Losing sleep never pays here.</p></fieldset>
        <Check name="difficult" checked={v.difficult === 'on'} onChange={e => set('difficult', e.target.checked ? 'on' : '')} label="This was a genuinely difficult day" hint="Illness, family or something else outside your control. The score stays honest, and the coach will suggest a lighter plan." /></div> })}
      {Step({ n: 3, title: `${OUTCOME[score.outcome]}, ${score.total} of 100`, children: <div className="grid gap-6"><ScoreBar parts={score.components} total={score.total} height={56} /><ul className="grid gap-1.5">{score.reasons.map(x => <li key={x}>{x}</li>)}</ul><p className="text-soft">This is how {name} will stand in your record. It cannot be changed afterwards.</p>
        <Check required checked={sure} onChange={e => setSure(e.target.checked)} label="This is an honest record of the day." /></div> })}
      <div className="flex flex-wrap gap-2.5 border-t border-line pt-5">{step < 3 ? <button type="button" className="btn btn-now !min-h-13 !px-7 !text-lg max-sm:w-full" onClick={next}>Continue</button> : <Submit className="btn btn-now !min-h-13 !px-7 !text-lg max-sm:w-full" busy="Closing the day">Close the day</Submit>}{step > 0 && <button type="button" className="btn btn-text max-sm:w-full" onClick={() => show(step - 1)}>Back</button>}</div>
    </Form>
  </div>;
}
