import Link from 'next/link';
import { Bar3, Cat, Empty, Legend, Mark, Section, Strip } from '@/components/ui.tsx';
import { DistractionDialog } from '@/components/distraction.tsx';
import { Clock } from '@/components/tasks.tsx';
import { Do } from '@/components/form.tsx';
import { runningTask } from '@/lib/ops.ts';
import { requireUser } from '@/lib/session.ts';
import { findEvidence, getDay, getGoals, getReport, recentWins } from '@/lib/queries.ts';
import { between, dayNumber, mins, nice, shift, today } from '@/lib/dates.ts';
import { hasProof } from '@/lib/score.ts';
import { LEVEL_NAME, OUTCOME, PRIORITY, STATUS, stateOf, stateText } from '@/lib/labels.ts';
import { goalPath } from '@/lib/view.ts';

export default async function Overview() {
  const u = await requireUser(), now = today(), from = shift(now, -29);
  const [running, { day, tasks }, yesterday, r, wins, evidence, goals] = await Promise.all([runningTask(u.id), getDay(u.id, now), getDay(u.id, shift(now, -1)), getReport(u.id, from, now), recentWins(u.id, from, 5), findEvidence(u.id, { limit: 5 }), getGoals(u.id)]);
  const plan = tasks.filter(t => !t.late), main = plan.find(t => t.is_main), done = plan.filter(t => t.status === 'completed'), proven = done.filter(t => hasProof(t as any));
  const bare = tasks.filter(t => t.status === 'completed' && !t.self_report_ok && !hasProof(t as any)), closed = !!day.closed_at, locked = !!day.committed_at;
  const status = closed ? `${OUTCOME[day.outcome as keyof typeof OUTCOME]}, ${day.score.total} of 100. The day is closed.` : locked ? `${done.length} of ${plan.length} commitments done, ${proven.length} backed by evidence.` : plan.length ? `A draft with ${plan.length} ${plan.length === 1 ? 'task' : 'tasks'}. It becomes a commitment when you lock it.` : 'Nothing is committed yet.';
  const cta = closed ? ['/missions', 'See the report'] : !locked ? ['/missions', plan.length ? 'Finish the plan' : 'Plan today'] : done.length === plan.length ? ['/missions/review', 'Review the day'] : ['/missions', 'Continue the work'];
  const serves = goals.filter(g => plan.some(t => t.goal_id === g.id)), next = goals.filter(g => g.status === 'active').sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 5);
  return <div className="grid gap-12">
    <header className="grid gap-5">
      <p className="flex flex-wrap gap-x-5 text-muted"><span>{nice(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span><span>Day {dayNumber(now)} of {now.slice(0, 4)}</span></p>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5"><div className="grid gap-2"><p className="font-medium text-muted">{main ? "Today's main mission" : 'No main mission yet'}</p><h1 className="max-w-[22ch]">{main?.title ?? 'What would make today count?'}</h1></div><Link href={cta[0]} className="btn btn-main">{cta[1]}</Link></div>
      {plan.length > 0 && <Strip tasks={plan} closed={closed} />}
      <p>{status}</p>
      {running && <div className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><p className="flex gap-3"><Mark state="running" /><span>{running.title}{running.date !== now && ' (yesterday\'s plan)'}<span className="block"><Clock minutes={running.minutes} running est={running.est_minutes} /></span></span></p><div className="flex flex-wrap gap-2"><Do op="pauseTask" values={{ id: running.id }}>Pause</Do><Do op="completeTask" values={{ id: running.id }} className="btn btn-main">Complete</Do></div></div>}
      {yesterday.day.committed_at && !yesterday.day.closed_at && <p className="panel flex flex-wrap items-center justify-between gap-4"><span>Yesterday has not been reviewed. At midnight it closes as it stands.</span><Link className="btn" href={`/missions/review?date=${shift(now, -1)}`}>Review yesterday</Link></p>}
    </header>

    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
      <Section title="Priority tasks" aside={plan.length > 0 && <Link href="/missions" className="link">Open Daily Missions</Link>}>
        {plan.some(t => t.priority < 2) ? <ul className="rows">{plan.filter(t => t.priority < 2).map(t => <li key={t.id} className="grid grid-cols-[22px_minmax(0,1fr)_auto] gap-x-3 py-3.5"><Mark state={stateOf(t as any, closed)} /><div><p className="font-medium">{t.title}</p><p className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{PRIORITY[t.priority]}</span><Cat c={t.category} /><span>{stateText(t as any, closed)}</span></p></div><span className="text-sm text-muted">{t.minutes >= 1 ? `${mins(t.minutes)} of ` : ''}{mins(t.est_minutes)}</span></li>)}</ul>
          : <Empty>No P0 or P1 tasks are planned for today. Start with the one thing that matters most.</Empty>}
        {serves.length > 0 && <div className="mt-5"><h3 className="mb-1">What today builds towards</h3><ul className="grid gap-1 text-muted">{serves.map(g => <li key={g.id}>{goalPath(g)}</li>)}</ul></div>}
      </Section>
      <div className="grid content-start gap-10">
        <Section title="Evidence status">
          {bare.length ? <><p className="mb-1">{bare.length} completed {bare.length === 1 ? 'task is' : 'tasks are'} still only a claim.</p><ul className="rows">{bare.map(t => <li key={t.id} className="flex items-center gap-3 py-2.5"><Mark state="completed" /><span>{t.title}</span></li>)}</ul></> : <Empty>{done.length ? 'Every completed task has what it needs.' : 'Nothing is completed yet, so nothing needs evidence.'}</Empty>}
        </Section>
        <Section title="Last 30 days by area">
          {r.committed.length ? <><ul className="mb-4 grid gap-4">{r.cats.map(c => <li key={c.key} className="grid gap-1.5"><p className="flex justify-between gap-4"><Cat c={c.key} /><span className="text-sm text-muted">{c.planned ? `${c.done} of ${c.planned} done, ${c.proven} verified` : 'Nothing planned'}</span></p>{c.planned > 0 && <Bar3 proven={c.proven} claimed={c.done - c.proven} open={c.planned - c.done} label={`${c.label}: ${c.proven} verified, ${c.done - c.proven} claimed only, ${c.planned - c.done} not done`} />}</li>)}</ul><Legend /></> : <Empty>This fills in once you have locked your first plan.</Empty>}
        </Section>
      </div>
    </div>

    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
      <Section title="Recent achievements">{wins.length ? <ul className="rows">{wins.map(w => <li key={w.id} className="flex gap-3 py-3"><Mark state="verified" /><p>{w.title}<span className="block text-sm text-muted">{nice(w.date)}</span></p></li>)}</ul> : <Empty>Tasks appear here when they are completed and backed by evidence.</Empty>}</Section>
      <Section title="Recent evidence" aside={<Link href="/evidence" className="link">Open the vault</Link>}>{evidence.rows.length ? <ul className="rows">{evidence.rows.map(e => <li key={e.id} className="py-3"><p>{e.description}</p><p className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{e.code}</span><span>{nice(e.date)}</span><span>{STATUS[e.status as keyof typeof STATUS]}</span></p></li>)}</ul> : <Empty>Your vault is empty. The first photo of finished work goes here.</Empty>}</Section>
      <Section title="Distraction patterns" aside={<DistractionDialog date={now} tasks={tasks.map(t => ({ id: t.id, title: t.title }))} known={r.topDistractions.map(d => d.what)} />}>{r.topDistractions.length ? <ul className="rows">{r.topDistractions.slice(0, 4).map(d => <li key={d.what} className="flex justify-between gap-4 py-3"><span>{d.what}</span><span className="text-right text-muted">{d.times === 1 ? 'Once' : `${d.times} times`}, about {mins(d.minutes)}</span></li>)}</ul> : <Empty>Nothing logged in the last 30 days. When you catch yourself drifting, log it here.</Empty>}</Section>
      <Section title="Upcoming milestones" aside={<Link href="/goals" className="link">Open Goals</Link>}>{next.length ? <ul className="rows">{next.map(g => { const left = between(now, g.due_date); return <li key={g.id} className="py-3"><p>{g.title}</p><p className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]}</span><Cat c={g.category} /><span className={left < 0 ? 'text-bad' : ''}>{left < 0 ? `${-left} days overdue` : left === 0 ? 'Due today' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span></p></li>; })}</ul> : <Empty>Set your goals for the year so that daily work has somewhere to lead.</Empty>}</Section>
    </div>
  </div>;
}
