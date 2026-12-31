'use client';
import { Form, Submit } from '@/components/form.tsx';
export function AskCoach() {
  const review = (kind: string, label: string) => <Form op="askCoach" values={{ kind }}><Submit busy="Reading your records">{label}</Submit></Form>;
  return <div className="grid max-w-[720px] gap-6">
    <div className="flex flex-wrap gap-2">{review('daily', 'Review today')}{review('weekly', 'Review the last 7 days')}{review('monthly', 'Review this month')}</div>
    <Form op="askCoach" values={{ kind: 'question' }} reset className="grid gap-3"><label className="label">Or ask about your last 14 days<textarea name="question" required minLength={5} maxLength={1000} className="field" placeholder="Why do my business tasks keep slipping?" /></label><div><Submit className="btn btn-main" busy="Reading your records">Ask the coach</Submit></div></Form>
    <p className="hint">Each review sends the records of that period to Anthropic and can take up to a minute. Photos, files and goal boards are never sent.</p>
  </div>;
}
