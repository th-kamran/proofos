'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Form, Submit } from '@/components/form.tsx';
export function CloseDay({ date, left, sleep }: { date: string; left: number; sleep: string }) {
  const [sure, setSure] = useState(false), router = useRouter();
  const area = (name: string, label: string, min: number, hint?: string) => <label className="label">{label}<textarea name={name} className="field" required minLength={min} maxLength={1000} />{hint && <span className="hint">{hint}</span>}</label>;
  return <Form op="closeDay" values={{ date }} onDone={() => router.push(`/missions?date=${date}`)} className="grid gap-5">
    {left > 0 && area('unfinished', `What stopped the ${left === 1 ? 'unfinished task' : `${left} unfinished tasks`}?`, 5, 'The real reason, not the polite one.')}
    {area('distracted', 'What distracted you?', 2, 'If nothing did, write "Nothing".')}
    {area('achievement', 'What was your biggest achievement?', 2)}
    {area('change', 'What needs to change tomorrow?', 5)}
    <label className="label max-w-60">{sleep}<input name="sleep_hours" type="number" inputMode="decimal" step="0.25" min={0} max={16} required className="field" /></label>
    <label className="check"><input type="checkbox" name="difficult" /><span>This was a genuinely difficult day<span className="hint block">Illness, family or something else outside your control. The score stays honest, and the coach will suggest a lighter plan.</span></span></label>
    <label className="check"><input type="checkbox" required checked={sure} onChange={e => setSure(e.target.checked)} /><span>This is an honest record, and I understand it cannot be changed after closing.</span></label>
    <div><Submit className="btn btn-main" busy="Closing the day">Close the day</Submit></div>
  </Form>;
}
