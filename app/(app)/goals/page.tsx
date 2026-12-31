import type { Metadata } from 'next';
import Link from 'next/link';
import { Do } from '@/components/form.tsx';
import { GoalDialog, MetricDialog, type GoalView } from '@/components/goals.tsx';
import { Metric } from '@/components/metric.tsx';
import { Cat, Empty, Mark, Section } from '@/components/ui.tsx';
import { requireUser } from '@/lib/session.ts';
import { getDay, getGoals } from '@/lib/queries.ts';
import { between, nice, today } from '@/lib/dates.ts';
import { LEVEL_NAME, stateOf } from '@/lib/labels.ts';
import type { Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Goals' };
const view = (g: Row): GoalView => ({ id: g.id, level: g.level, title: g.title, done_definition: g.done_definition, due_date: g.due_date, status: g.status, metric_name: g.metric_name, metric_start: g.metric_start, metric_target: g.metric_target, current: g.current });

export default async function Goals() {
  const u = await requireUser(), now = today(), [goals, { tasks }] = await Promise.all([getGoals(u.id), getDay(u.id, now)]);
  const live = goals.filter(g => g.status === 'active'), ids = new Set(live.map(g => g.id)), roots = live.filter(g => !ids.has(g.parent_id)), closed = goals.filter(g => g.status !== 'active');
  return <div className="grid gap-12">
    <header className="flex flex-wrap items-start justify-between gap-4"><div className="grid gap-2"><h1>Goals</h1><p className="max-w-[52ch] text-muted">Year, quarter, month, week, and then today. Every task you link here counts for each goal above it.</p></div>{goals.length > 0 && <GoalDialog now={now} label="Add a year goal" className="btn btn-main" />}</header>
    {!goals.length && <section className="panel grid max-w-[640px] justify-items-start gap-4"><h2>Start from your 2027 objectives</h2><p>This adds the five objectives you wrote down: the top 10 in class (from rank 224), Zeyks, Uhaam, health and discipline, each with a first step for January to March. You can edit all of them.</p><div className="flex flex-wrap gap-2"><Do op="starterGoals" className="btn btn-main" busy="Adding">Add my 2027 objectives</Do><GoalDialog now={now} label="Write my own" /></div></section>}
    {roots.map(g => <Goal key={g.id} g={g} live={live} tasks={tasks} now={now} />)}
    {closed.length > 0 && <Section title="Closed goals"><ul className="rows">{closed.map(g => <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><p className="flex gap-3"><Mark state={g.status === 'achieved' ? 'completed' : 'missed'} /><span>{g.title}<span className="block text-sm text-muted">{g.status === 'achieved' ? 'Marked as achieved by you' : 'Dropped'}. {g.proven} {g.proven === 1 ? 'task' : 'tasks'} with evidence.</span></span></p><div className="flex flex-wrap gap-2">{g.has_plan && <Link href={`/goals/${g.id}/plan`} prefetch={false} className="btn btn-text">View the plan</Link>}<GoalDialog goal={view(g)} now={now} label="Edit" className="btn btn-text" /></div></li>)}</ul></Section>}
    {goals.length > 0 && !live.length && <Empty>Every goal is closed. Add the next one.</Empty>}
  </div>;
}
function Goal({ g, live, tasks, now }: { g: Row; live: Row[]; tasks: Row[]; now: string }) {
  const children = live.filter(x => x.parent_id === g.id), mine = tasks.filter(t => t.goal_id === g.id), left = between(now, g.due_date), H = g.level === 'year' ? 'h2' : 'h3', open = g.level !== 'week';
  return <article id={g.id} className={`scroll-mt-6 ${g.level === 'year' ? 'border-t border-line pt-8' : ''}`}>
    <div className="grid gap-2">
      <p className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]}</span>{g.level === 'year' && <Cat c={g.category} />}<span className={left < 0 ? 'text-bad' : ''}>{left < 0 ? `${-left} days overdue` : `Due ${nice(g.due_date, { day: 'numeric', month: 'short', year: 'numeric' })}`}</span></p>
      <H className={g.level === 'year' ? 'text-2xl' : 'text-lg leading-snug'}>{g.title}</H>
      <p className="max-w-[70ch]"><span className="text-muted">Achieved when: </span>{g.done_definition}</p>
      {g.metric_name && <Metric g={g} />}
      <p className="text-muted">{g.planned ? `${g.planned} linked ${g.planned === 1 ? 'task' : 'tasks'}, ${g.done} done, ${g.proven} with evidence.` : 'No task has worked towards this yet.'}</p>
      {mine.length > 0 && <div><p className="text-sm text-muted">Today</p><ul>{mine.map(t => <li key={t.id} className="flex items-center gap-2 py-1"><Mark state={stateOf(t as any)} size={18} />{t.title}</li>)}</ul></div>}
      <div className="flex flex-wrap gap-2">{g.metric_name && <MetricDialog goal={view(g)} now={now} />}<Link href={`/goals/${g.id}/plan`} prefetch={false} className="btn">{g.has_plan ? 'Open the plan' : 'Plan this goal'}</Link>{open && <GoalDialog parent={{ id: g.id, level: g.level, title: g.title, due_date: g.due_date }} now={now} label="Add a step" />}<GoalDialog goal={view(g)} parent={g.parent_id ? { id: g.parent_id, level: 'year', title: '', due_date: '' } : undefined} now={now} label="Edit" className="btn btn-text" /></div>
    </div>
    {children.length > 0 && <div className="mt-6 grid gap-8 border-l-2 border-line pl-4 sm:pl-7">{children.map(c => <Goal key={c.id} g={c} live={live} tasks={tasks} now={now} />)}</div>}
  </article>;
}
