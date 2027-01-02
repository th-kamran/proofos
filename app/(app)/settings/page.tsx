import type { Metadata } from 'next';
import { BoardPick } from '@/components/board-pick.tsx';
import { Check, Do, Form, Submit } from '@/components/form.tsx';
import { Icon } from '@/components/icons.tsx';
import { WeeklyOff } from '@/components/rest.tsx';
import { Facts, Section } from '@/components/ui.tsx';
import { Account } from './account.tsx';
import { Capacity, WeightSliders } from './weights.tsx';
import { leave } from '@/app/actions.ts';
import { boardNow } from '@/lib/board.ts';
import { niceBS } from '@/lib/bs.ts';
import { mins, today, weekdaysOf } from '@/lib/dates.ts';
import { neonOn } from '@/lib/neon.ts';
import { requireUser } from '@/lib/session.ts';
import { capacityOf, weightsOf } from '@/lib/ops.ts';
import { daysOff, routines } from '@/lib/plan.ts';
export const metadata: Metadata = { title: 'Settings' };
export default async function Settings() {
  const [u, board] = await Promise.all([requireUser(), boardNow()]), again = await routines(u.id), date = niceBS(today());
  return <div className="grid max-w-[760px] gap-14">
    <h1>Settings</h1>
    <Section title="Board"><p className="mb-4 text-soft">Only for this device. The whiteboard is easier to read in bright daylight.</p><BoardPick board={board} /></Section>
    <Form op="saveSettings" className="grid gap-12">
      <Section title="What the daily score is made of"><p className="mb-5 max-w-[62ch] text-soft">When exams are close, raise Academic execution. Days you already closed keep the score they were given.</p><WeightSliders weights={weightsOf(u.settings)} /></Section>
      <Section title="Your day"><div className="grid gap-6"><Capacity value={capacityOf(u.settings)} /><label className="label">Name<input name="name" className="field sm:!w-80" required maxLength={60} defaultValue={u.name} autoComplete="name" /></label>{date && <><input type="hidden" name="calendar" value="1" /><Check name="bs" defaultChecked={u.settings?.bs !== false} label="Show the Nepali date too" hint={`Today is ${date}.`} /></>}</div></Section>
      <div className="-mt-4"><Submit className="btn btn-now" busy="Saving">Save settings</Submit></div>
    </Form>
    <Section title="Days off"><p className="mb-4 max-w-[62ch] text-soft">Weekdays you never plan on, such as Saturday. They neither count nor end your days in a row. A single day off is declared on the day itself.</p><WeeklyOff days={daysOff(u.settings)} /></Section>
    <Section title="Repeating tasks">{again.length ? <ul className="rows">{again.map(r => <li key={r.id} className="flex items-center justify-between gap-4 py-2.5"><div className="min-w-0"><p className="font-medium">{r.title}</p><Facts items={[weekdaysOf(r.days), mins(r.est_minutes), r.scheduled_time]} /></div><Do op="stopRoutine" values={{ id: r.id }} className="btn btn-sm flex-none" busy="Stopping">Stop</Do></li>)}</ul> : <p className="max-w-[62ch] text-soft">None. Open any task and choose “Repeat this task” to have it planned for you.</p>}</Section>
    <Section title="Account"><Account email={u.email} mail={neonOn()} moved={u.in_neon} confirmed={u.email_confirmed} /></Section>
    <Section title="Your data"><p className="mb-4 max-w-[62ch] text-soft">Every goal, plan, task, review, distraction and evidence record in one JSON file. Photos and documents are listed in it but not included. You can open them from the vault or a goal’s board.</p><a href="/api/export" download className="btn"><Icon name="download" size={18} />Download my records</a></Section>
    <form action={leave}><button className="btn btn-text -ml-2.5"><Icon name="out" size={18} />Sign out on this device</button></form>
  </div>;
}
