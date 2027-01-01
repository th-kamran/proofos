'use client';
import { Form, Submit } from '@/components/form.tsx';
export function AskCoach() {
  const review = (kind: string, label: string) => <Form op="askCoach" values={{ kind }}><Submit className="btn" busy="Reading your records">{label}</Submit></Form>;
  return <div className="grid max-w-[760px] gap-6">
    <Form op="askCoach" values={{ kind: 'question' }} reset className="grid gap-3"><label className="label !text-lg">Ask about your last 14 days<textarea name="question" required minLength={5} maxLength={1000} className="field" placeholder="Why do my business tasks keep slipping?" /></label><div><Submit className="btn btn-now" busy="Reading your records">Ask the coach</Submit></div></Form>
    <div className="grid gap-2.5"><p className="font-medium">Or let it review</p><div className="flex flex-wrap gap-2">{review('daily', 'Today')}{review('weekly', 'The last 7 days')}{review('monthly', 'This month')}</div></div>
    <p className="hint max-w-[62ch]">Each review sends the records of that period to Anthropic and can take up to a minute. Photos, files and goal boards are never sent.</p>
  </div>;
}
