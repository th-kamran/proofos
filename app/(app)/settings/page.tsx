import type { Metadata } from 'next';
import { Form, Submit } from '@/components/form.tsx';
import { Section } from '@/components/ui.tsx';
import { leave } from '@/app/actions.ts';
import { requireUser } from '@/lib/session.ts';
import { capacityOf, weightsOf } from '@/lib/ops.ts';
import { DEFAULT_WEIGHTS, WEIGHT_LABELS, type Weights } from '@/lib/score.ts';
export const metadata: Metadata = { title: 'Settings' };
export default async function Settings() {
  const u = await requireUser(), w = weightsOf(u.settings);
  return <div className="grid max-w-[720px] gap-12">
    <h1>Settings</h1>
    <Form op="saveSettings" className="grid gap-8">
      <div className="grid gap-4 sm:grid-cols-2"><label className="label">Name<input name="name" className="field" required maxLength={60} defaultValue={u.name} autoComplete="name" /></label>
        <label className="label">Most planned work in one day, in minutes<input name="capacity" type="number" inputMode="numeric" min={30} max={960} required className="field" defaultValue={capacityOf(u.settings)} /></label></div>
      <fieldset className="grid gap-4"><legend className="mb-1 text-xl font-semibold">What the daily score is made of</legend><p className="text-muted">Higher numbers count for more, and they do not have to add up to 100. When exams are close, raise Academic execution. Days you already closed keep the score they were given.</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{(Object.keys(DEFAULT_WEIGHTS) as (keyof Weights)[]).map(k => <label key={k} className="label content-between">{WEIGHT_LABELS[k]}<input name={k} type="number" inputMode="numeric" min={k === 'priority' ? 1 : 0} max={100} required className="field" defaultValue={w[k]} /><span className="hint">Standard: {DEFAULT_WEIGHTS[k]}</span></label>)}</div></fieldset>
      <div><Submit className="btn btn-main" busy="Saving">Save settings</Submit></div>
    </Form>
    <Section title="Password"><Form op="changePassword" reset className="grid gap-4"><input type="text" name="username" autoComplete="username" defaultValue={u.email} hidden readOnly /><div className="grid gap-4 sm:grid-cols-2"><label className="label">Current password<input name="current" type="password" required maxLength={200} autoComplete="current-password" className="field" /></label><label className="label">New password<input name="next" type="password" required minLength={10} maxLength={200} autoComplete="new-password" className="field" /></label></div><div><Submit busy="Changing">Change password</Submit></div></Form></Section>
    <Section title="Your data"><p className="mb-4 text-muted">Download every goal, plan, task, review, distraction and evidence record as one JSON file. Photos and documents are listed in it but not included; open them from the vault or the goal's board.</p><a href="/api/export" download className="btn">Download my records</a></Section>
    <Section title="This device"><p className="mb-4 text-muted">Signed in as {u.email}.</p><form action={leave}><button className="btn">Sign out</button></form></Section>
  </div>;
}
