'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HostBar, useDay, Waiting } from '@/components/day.tsx';
import { Check, Form, Submit } from '@/components/form.tsx';
import { ScoreBar } from '@/components/report.tsx';
import { computeScore, type Weights } from '@/lib/score.ts';
import { REASONS } from '@/lib/insights.ts';
import { OUTCOME } from '@/lib/labels.ts';

const WHY = Object.keys(REASONS), PULLS = ['Nothing', 'Phone', 'Instagram', 'YouTube', 'Games', 'Friends', 'Tiredness'];
const EMPTY = { sleep: '', pulls: [] as string[], best: '', change: '', hard: false, why: [] as string[], leave: [] as string[] };
/** The whole review on one page, answered with taps. Nothing has to be written. Answers stay on this device until the day is closed. */
export function CloseDay({ date, name, next, weights, known, slips }: { date: string; name: string; next: string; weights: Weights; known: string[]; slips: string[] }) {
  const [v, setV] = useState(EMPTY), router = useRouter(), key = `proofos-review-${date}`, tasks = useDay(), left = tasks.filter(t => !t.late && t.status !== 'completed'), score = computeScore(tasks, v.sleep === '' ? null : +v.sleep, weights);
  useEffect(() => { try { const old = JSON.parse(localStorage.getItem(key) ?? 'null'); if (old) setV(x => ({ ...x, ...old })); else if (slips.length) setV(x => ({ ...x, pulls: [...new Set(slips)].slice(0, 4) })); } catch { /* storage is off: the page still works */ } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (o: Partial<typeof EMPTY>) => setV(x => { const n = { ...x, ...o }; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* as above */ } return n; });
  const pull = (p: string) => set({ pulls: p === 'Nothing' ? (v.pulls.includes(p) ? [] : [p]) : v.pulls.includes(p) ? v.pulls.filter(x => x !== p) : [...v.pulls.filter(x => x !== 'Nothing'), p] }), chip = (on: boolean) => `btn btn-sm !min-h-11 !font-medium ${on ? '!border-chalk !bg-raise' : '!border-line text-soft'}`, all = [...new Set([PULLS[0], ...slips, ...known.slice(0, 5), ...PULLS.slice(1)])].slice(0, 9);
  return <Form op="closeDay" values={{ date, sleep_hours: v.sleep, difficult: v.hard ? 'on' : '', distracted: v.pulls.join(', '), achievement: v.best, change: v.change, reasons: JSON.stringify(v.why.length ? Object.fromEntries(left.map(t => [t.id, v.why.join(', ')])) : {}), next: JSON.stringify(left.filter(t => !v.leave.includes(t.id)).map(t => t.id)) }}
    onDone={() => { try { localStorage.removeItem(key); } catch { /* as above */ } router.push('/'); }} className="grid gap-10">
    <header className="grid gap-5"><div className="grid gap-1.5"><h1>Close {name}</h1><p className="text-lg text-soft">{OUTCOME[score.outcome]} as it stands, {score.total} of 100.</p></div><HostBar labels height={52} /></header>
    <Waiting />
    {left.length > 0 && <section className="grid gap-4"><div><h2>Not done</h2><ul className="rows">{left.map(t => <li key={t.id} className="flex items-center justify-between gap-4 py-1.5"><strong className="leading-snug font-semibold">{t.title}</strong>
      <label className="check flex-none"><input type="checkbox" checked={!v.leave.includes(t.id)} onChange={e => set({ leave: e.target.checked ? v.leave.filter(x => x !== t.id) : [...v.leave, t.id] })} /><span><span className="sr-only">Move {t.title} to </span><span className="first-letter:uppercase inline-block">{next}</span></span></label></li>)}</ul></div>
      <fieldset><legend className="mb-2.5 font-medium">What stopped {left.length === 1 ? 'it' : 'these'}?</legend><div className="flex flex-wrap gap-1.5">{WHY.map(r => <button key={r} type="button" aria-pressed={v.why.includes(r)} className={chip(v.why.includes(r))} onClick={() => set({ why: v.why.includes(r) ? v.why.filter(x => x !== r) : [...v.why, r] })}>{r}</button>)}</div></fieldset></section>}
    <fieldset><legend className="mb-2.5"><h2>How long did you sleep last night?</h2></legend><div className="flex flex-wrap gap-1.5">{['4', '5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '10'].map(h => <button key={h} type="button" aria-pressed={v.sleep === h} className={chip(v.sleep === h)} onClick={() => set({ sleep: v.sleep === h ? '' : h })}>{h} h</button>)}</div></fieldset>
    <fieldset><legend className="mb-2.5"><h2>What pulled you away?</h2></legend><div className="flex flex-wrap gap-1.5">{all.map(p => <button key={p} type="button" aria-pressed={v.pulls.includes(p)} className={chip(v.pulls.includes(p))} onClick={() => pull(p)}>{p}</button>)}</div></fieldset>
    <section className="grid gap-4"><h2>In a few words, if you like</h2><label className="label">Best thing {name}<input className="field" maxLength={300} value={v.best} onChange={e => set({ best: e.target.value })} autoComplete="off" /></label><label className="label">One thing to do differently<input className="field" maxLength={300} value={v.change} onChange={e => set({ change: e.target.value })} autoComplete="off" /></label>
      <Check checked={v.hard} onChange={e => set({ hard: e.target.checked })} label="It was a difficult day" hint="Illness, family or something else outside your control." /></section>
    <div className="grid gap-3 border-t border-line pt-5"><ScoreBar parts={score.components} total={score.total} height={22} /><Submit className="btn btn-now !min-h-13 !px-7 !text-lg sm:justify-self-start" busy="Closing">Close the day</Submit><p className="hint">A closed day cannot be changed.</p></div>
  </Form>;
}
