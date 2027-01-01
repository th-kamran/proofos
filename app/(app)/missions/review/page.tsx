import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { TaskHost } from '@/components/day.tsx';
import { Icon } from '@/components/icons.tsx';
import { CloseDay } from './close.tsx';
import { requireUser } from '@/lib/session.ts';
import { dayProofs, getDay, getGoals, getSlips } from '@/lib/queries.ts';
import { weightsOf } from '@/lib/ops.ts';
import { isDay, mins, nice, shift, today } from '@/lib/dates.ts';
import { taskView, type Proof } from '@/lib/view.ts';
export const metadata: Metadata = { title: 'Night review' };

export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), ask = (await searchParams).date, date = isDay(ask) ? ask : now;
  const [{ day, tasks }, goals, proofs, slips] = await Promise.all([getDay(u.id, date), getGoals(u.id), dayProofs(u.id, date), getSlips(u.id, date)]);
  if (day.closed_at || !day.committed_at || date > now || date < shift(now, -1)) redirect(`/missions?date=${date}`);
  return <TaskHost date={date} tasks={tasks.map(t => taskView(t, goals))} proofs={proofs as Proof[]} open live={date === now} draft={false} closed={false}>
    <div className="mx-auto grid max-w-[760px] gap-8">
      <Link href={`/missions?date=${date}`} className="btn btn-text -ml-2.5 justify-self-start"><Icon name="left" size={18} />Back to the day</Link>
      <CloseDay date={date} name={date === now ? 'today' : 'yesterday'} long={nice(date, { weekday: 'long', day: 'numeric', month: 'long' })} weights={weightsOf(u.settings)} slips={slips.map(d => ({ id: d.id, text: `${d.what}, ${mins(d.minutes)}${d.kind === 'entertainment' ? `, a planned break of ${mins(d.planned_minutes)}` : ''}` }))} />
    </div>
  </TaskHost>;
}
