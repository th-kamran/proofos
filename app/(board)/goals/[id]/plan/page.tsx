import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlanScreen } from '@/components/plan.tsx';
import { nice, today } from '@/lib/dates.ts';
import { getPlanGoal } from '@/lib/plans.ts';
import { requireUser } from '@/lib/session.ts';
export const metadata: Metadata = { title: 'Goal plan' };
const due = (d: string) => nice(d, { day: 'numeric', month: 'long', year: 'numeric' });
export default async function Plan({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), found = await getPlanGoal(u.id, (await params).id);
  if (!found) notFound();
  const { goal: g, steps } = found;
  return <PlanScreen now={today()} goal={{ id: g.id, title: g.title, done: g.done_definition, due: due(g.due_date), due_date: g.due_date, level: g.level, category: g.category, closed: g.status !== 'active' }}
    steps={steps.map(s => ({ id: s.id, title: s.title, note: s.status === 'achieved' ? 'Achieved' : `Due ${due(s.due_date)}` }))} />;
}
