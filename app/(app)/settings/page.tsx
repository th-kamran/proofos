import type { Metadata } from 'next';
import { BoardPick } from '@/components/board-pick.tsx';
import { Form, Submit } from '@/components/form.tsx';
import { Icon } from '@/components/icons.tsx';
import { Section } from '@/components/ui.tsx';
import { Account } from './account.tsx';
import { Capacity, WeightSliders } from './weights.tsx';
import { leave } from '@/app/actions.ts';
import { boardNow } from '@/lib/board.ts';
import { neonOn } from '@/lib/neon.ts';
import { requireUser } from '@/lib/session.ts';
import { capacityOf, weightsOf } from '@/lib/ops.ts';
export const metadata: Metadata = { title: 'Settings' };
export default async function Settings() {
  const [u, board] = await Promise.all([requireUser(), boardNow()]);
  return <div className="grid max-w-[760px] gap-14">
    <h1>Settings</h1>
    <Section title="Board"><p className="mb-4 text-soft">Only for this device. The whiteboard is easier to read in bright daylight.</p><BoardPick board={board} /></Section>
    <Form op="saveSettings" className="grid gap-12">
      <Section title="What the daily score is made of"><p className="mb-5 max-w-[62ch] text-soft">When exams are close, raise Academic execution. Days you already closed keep the score they were given.</p><WeightSliders weights={weightsOf(u.settings)} /></Section>
      <Section title="Your day"><div className="grid gap-6"><Capacity value={capacityOf(u.settings)} /><label className="label">Name<input name="name" className="field sm:!w-80" required maxLength={60} defaultValue={u.name} autoComplete="name" /></label></div></Section>
      <div className="-mt-4"><Submit className="btn btn-now" busy="Saving">Save settings</Submit></div>
    </Form>
    <Section title="Account"><Account email={u.email} mail={neonOn()} moved={u.in_neon} confirmed={u.email_confirmed} /></Section>
    <Section title="Your data"><p className="mb-4 max-w-[62ch] text-soft">Every goal, plan, task, review, distraction and evidence record in one JSON file. Photos and documents are listed in it but not included. You can open them from the vault or a goal’s board.</p><a href="/api/export" download className="btn"><Icon name="download" size={18} />Download my records</a></Section>
    <form action={leave}><button className="btn btn-text -ml-2.5"><Icon name="out" size={18} />Sign out on this device</button></form>
  </div>;
}
