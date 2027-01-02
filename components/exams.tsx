'use client';
import { useState } from 'react';
import { Check, Dialog, Form, run, Submit, toast } from './form.tsx';
import { Icon } from './icons.tsx';
import { nice, until } from '@/lib/dates.ts';

export type Exam = { id: string; title: string; date: string; expected: boolean; bs: string; at: { y: number; m: number; d: number } | null };
const MONTHS = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
export function Exams({ exams, now, bs }: { exams: Exam[]; now: string; bs: { y: number; m: number; d: number } | null }) {
  return <div className="grid gap-4">{exams.length > 0 && <ul className="rows">{exams.map(e => <li key={e.id} className="flex items-center gap-2 py-1.5"><div className="min-w-0 flex-1"><p className="font-semibold">{e.title}</p><p className="text-sm text-soft">{nice(e.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}{e.bs && `, ${e.bs}`}{e.expected && ', expected'}</p></div><strong className="flex-none text-right text-lg font-semibold">{until(e.date, now)}</strong>
    <Dialog label={<><Icon name="edit" size={18} /><span className="sr-only">Change {e.title}</span></>} title="Exam" className="icon-btn">{close => <ExamForm exam={e} now={now} bs={bs} close={close} />}</Dialog></li>)}</ul>}
    <div><Dialog label={<><Icon name="plus" size={18} />Add an exam</>} title="Exam" className="btn btn-sm !min-h-11">{close => <ExamForm now={now} bs={bs} close={close} />}</Dialog></div></div>;
}
function ExamForm({ exam, now, bs, close }: { exam?: Exam; now: string; bs: { y: number; m: number; d: number } | null; close: () => void }) {
  const [cal, setCal] = useState(bs ? 'bs' : 'ad'), at = exam?.at ?? bs;
  return <Form op="saveExam" values={{ calendar: cal, ...(exam && { id: exam.id }) }} onDone={close} className="grid gap-5">
    <label className="label">Exam<input name="title" className="field !min-h-13 !text-lg" required minLength={2} maxLength={80} defaultValue={exam?.title} autoComplete="off" placeholder="Physics, annual exam" autoFocus={!exam} /></label>
    {bs && <div role="radiogroup" aria-label="Calendar" className="seg">{[['bs', 'Nepali date'], ['ad', 'English date']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={cal === k} data-pressed={cal === k || undefined} className="flex-1" onClick={() => setCal(k)}>{l}</button>)}</div>}
    {cal === 'bs' && at ? <div className="grid grid-cols-[1fr_1.5fr_1fr] gap-3"><label className="label">Year<select name="bs_y" className="field" defaultValue={at.y}>{[bs!.y, bs!.y + 1, bs!.y + 2].map(y => <option key={y}>{y}</option>)}</select></label><label className="label">Month<select name="bs_m" className="field" defaultValue={at.m}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label><label className="label">Day<select name="bs_d" className="field" defaultValue={at.d}>{Array.from({ length: 32 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label></div>
      : <label className="label">Date<input name="date" type="date" required min={now} className="field !w-52" defaultValue={exam?.date} /></label>}
    <Check name="expected" defaultChecked={exam?.expected} label="The date is not announced yet" />
    <div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">Save</Submit>{exam && <button type="button" className="btn btn-text !text-bad" onClick={async () => { if (await run('deleteExam', { id: exam.id })) { close(); toast('Deleted.'); } }}>Delete</button>}</div>
  </Form>;
}
