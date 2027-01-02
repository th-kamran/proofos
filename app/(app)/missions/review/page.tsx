import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TaskHost } from '@/components/day.tsx';
import { Icon } from '@/components/icons.tsx';
import { CloseDay } from './close.tsx';
import { requireUser } from '@/lib/session.ts';
import { dayProofs, getDay, getGoals, getShell, getSlips } from '@/lib/queries.ts';
import { weightsOf } from '@/lib/ops.ts';
import { isDay, shift, today } from '@/lib/dates.ts';
import { taskView, type Proof } from '@/lib/view.ts';
export const metadata: Metadata = { title: 'Night review' };

export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), ask = (await searchParams).date, date = isDay(ask) ? ask : now;
  const [{ day, tasks }, goals, proofs, slips, { known }] = await Promise.all([getDay(u.id, date), getGoals(u.id), dayProofs(u.id, date), getSlips(u.id, date), getShell(u.id, date)]);
  if (day.closed_at || !day.committed_at || date > now || date < shift(now, -1)) redirect(`/missions?date=${date}`);
  return <TaskHost date={date} tasks={tasks.map(t => taskView(t, goals))} proofs={proofs as Proof[]} open live={date === now} draft={false} closed={false}>
    <div className="mx-auto grid max-w-[760px] gap-8">
      <Link href={`/missions?date=${date}`} className="btn btn-text -ml-2.5 justify-self-start"><Icon name="left" size={18} />Back to the day</Link>
      <CloseDay date={date} name={date === now ? 'today' : 'yesterday'} next={date === now ? 'tomorrow' : 'today'} weights={weightsOf(u.settings)} known={known} slips={slips.filter(d => d.kind === 'distraction').map(d => d.what)} />
    </div>
  </TaskHost>;
}
