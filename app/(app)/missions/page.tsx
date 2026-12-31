import type { Metadata } from 'next';
import Link from 'next/link';
import { Confirm, Do, Form, Submit } from '@/components/form.tsx';
import { TaskCard, TaskDialog } from '@/components/tasks.tsx';
import { DistractionDialog } from '@/components/distraction.tsx';
import { DayReport } from '@/components/report.tsx';
import { Empty, Legend, Section, Strip } from '@/components/ui.tsx';
import { LockPlan } from './lock.tsx';
import { requireUser } from '@/lib/session.ts';
import { getDay, getGoals, getReport, getSlips, repeatable, unfinished } from '@/lib/queries.ts';
import { capacityOf, LIMITS } from '@/lib/ops.ts';
import { between, clock, isDay, mins, nice, shift, today } from '@/lib/dates.ts';
import { hasProof } from '@/lib/score.ts';
import { PRIORITY } from '@/lib/labels.ts';
import { goalOptions, taskView } from '@/lib/view.ts';
import { challengePlan } from '@/lib/insights.ts';
export const metadata: Metadata = { title: 'Daily Missions' };

export default async function Missions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), ask = (await searchParams).date, date = isDay(ask) && ask <= shift(now, 7) ? ask : now;
  const ahead = between(now, date), canPlan = ahead >= 0;
  const [{ day, tasks }, goals, back, again, recent, slips] = await Promise.all([getDay(u.id, date), getGoals(u.id), canPlan ? unfinished(u.id, date) : [], canPlan ? repeatable(u.id, date) : [], getReport(u.id, shift(now, -29), now), ahead <= 0 ? getSlips(u.id, date) : []]);
  const locked = !!day.committed_at, closed = !!day.closed_at, options = goalOptions(goals), view = tasks.map(t => taskView(t, goals));
  const plan = view.filter(t => !t.late), late = view.filter(t => t.late), done = plan.filter(t => t.status === 'completed'), total = plan.reduce((a, t) => a + t.est_minutes, 0), cap = capacityOf(u.settings);
  const challenge = canPlan && !locked ? challengePlan(plan, recent) : [];
  const bare = view.filter(t => t.status === 'completed' && !hasProof(t) && !t.self_report_ok);
  const name = ({ '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' } as Record<string, string>)[ahead], outcomes = [...day.outcomes, '', '', ''].slice(0, 3) as string[];
  const log = (slips.length > 0 || (ahead <= 0 && ahead >= -7 && !closed)) && <Section title="Distractions and breaks" aside={ahead >= -7 && !closed && <DistractionDialog date={date} tasks={view.map(t => ({ id: t.id, title: t.title }))} known={recent.topDistractions.map(d => d.what)} />}>
    {slips.length ? <ul className="rows">{slips.map(d => <li key={d.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3"><p>{d.what}<span className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{mins(d.minutes)}{d.kind === 'entertainment' && ` of ${mins(d.planned_minutes)} planned`}</span>{d.avoided && <span>Instead of: {d.avoided}</span>}{d.why && <span>{d.why}</span>}</span></p>{d.removable && <Confirm op="removeDistraction" values={{ id: d.id }} label="Delete" question={`Delete "${d.what}" from the log? This cannot be undone.`} yes="Delete entry" />}</li>)}</ul> : <Empty>Nothing logged. If something pulls you away, write it down as it was.</Empty>}
  </Section>;
  return <div className="grid gap-10">
    <header className="grid gap-4">
      <nav aria-label="Day" className="flex flex-wrap items-center gap-2"><Link className="btn" href={`/missions?date=${shift(date, -1)}`}>Previous day</Link>{ahead < 7 && <Link className="btn" href={`/missions?date=${shift(date, 1)}`}>Next day</Link>}{ahead !== 0 && <Link className="btn btn-text" href="/missions">Go to today</Link>}</nav>
      <h1>{name ?? nice(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
      <p className="text-muted">{name && `${nice(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. `}{closed ? 'Closed and part of your record.' : locked ? `Plan locked at ${clock(day.committed_at)}.` : canPlan ? 'Draft plan.' : 'No plan was locked, so this day has no score.'}</p>
      {locked && plan.length > 0 && !closed && <><Strip tasks={plan} /><p>{done.length} of {plan.length} done, {done.filter(hasProof).length} backed by evidence. Wider blocks count for more.</p></>}
    </header>

    {closed ? <><DayReport day={day} tasks={tasks} />{bare.length > 0 && <Section title="Claims without evidence"><p className="text-muted">You can still add evidence to the vault. The score of a closed day never changes.</p><ul className="rows">{bare.map(t => <TaskCard key={t.id} t={t} date={date} open={false} live={false} draft={false} />)}</ul></Section>}{log}</>
      : locked ? <>
        {outcomes.some(Boolean) && <Section title="Outcomes you committed to"><ul className="list-disc pl-5">{outcomes.filter(Boolean).map((o, i) => <li key={i}>{o}</li>)}</ul>{day.commitments && <p className="mt-3 whitespace-pre-line text-muted">Fixed commitments: {day.commitments}</p>}</Section>}
        <Section title="Commitments" aside={<Legend />}><ul className="rows">{plan.map(t => <TaskCard key={t.id} t={t} date={date} open={ahead <= 0} live={ahead === 0} draft={false} />)}</ul>{ahead > 0 && <p className="text-muted">You can start on these when the day begins.</p>}</Section>
        <Section title="Added after locking" aside={canPlan && <TaskDialog date={date} goals={options} locked label="Add an unplanned task" className="btn" />}>{late.length ? <ul className="rows">{late.map(t => <TaskCard key={t.id} t={t} date={date} open={ahead <= 0} live={ahead === 0} draft={false} />)}</ul> : <Empty>If something urgent comes up, record it here. It goes in your archive but not in today's score.</Empty>}</Section>
        {log}
        {ahead <= 0 && <div className="flex flex-wrap gap-3 border-t border-line pt-8"><Link className="btn btn-main" href={`/missions/review?date=${date}`}>Review and close the day</Link></div>}
      </>
      : canPlan ? <>
        <Section title="Three outcomes that matter most"><Form id="plan" op="savePlan" values={{ date }} className="grid gap-4">
          <div className="grid gap-3">{outcomes.map((o, i) => <input key={i} name="outcome" aria-label={`Outcome ${i + 1}`} className="field" maxLength={200} defaultValue={o} autoComplete="off" placeholder={['By tonight, what must be true?', 'Second outcome', 'Third outcome'][i]} />)}</div>
          <label className="label">Fixed commitments<textarea name="commitments" rows={2} className="field min-h-0" maxLength={1000} defaultValue={day.commitments} placeholder="School 10:00 to 16:00, family dinner at 19:30" /></label>
          <div><Submit busy="Saving">Save draft</Submit></div>
        </Form></Section>
        <Section title="Tasks" aside={<TaskDialog date={date} goals={options} hasMain={plan.some(t => t.is_main)} label="Add a task" className="btn btn-main" />}>
          {plan.length ? <ul className="rows">{plan.map(t => <TaskCard key={t.id} t={t} date={date} goals={options} open={false} live={false} draft />)}</ul> : <Empty>Add the main mission first. Three to five tasks that you finish are worth more than ten you do not.</Empty>}
          {again.length > 0 && <div className="mt-6 grid gap-3"><h3>Repeat from earlier days</h3><div className="flex flex-wrap gap-2">{again.map(t => <Do key={t.id} op="repeatTask" values={{ id: t.id, date }} busy="Adding">{t.title}</Do>)}</div></div>}
        </Section>
        {back.length > 0 && <Section title="Unfinished from earlier days"><ul className="rows">{back.map(t => <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><p>{t.title}<span className="block text-sm text-muted">{PRIORITY[t.priority]} from {nice(t.date)}{t.carried > 0 && `, already moved ${t.carried} ${t.carried === 1 ? 'time' : 'times'}`}</span></p><div className="flex flex-wrap gap-2"><Do op="carryTask" values={{ id: t.id, date }} busy="Adding">Add to this plan</Do>{t.date < now && <Confirm op="letGo" values={{ id: t.id }} label="Let it go" question="It stops appearing here. The day it was missed keeps its record." yes="Let it go"><label className="label">Why?<input name="reason" className="field" required minLength={5} maxLength={300} autoComplete="off" /></label></Confirm>}</div></li>)}</ul></Section>}
        <Section title="Lock the plan" className="panel">
          <dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4"><div><dt className="text-sm text-muted">Planned time</dt><dd className={`text-xl font-semibold ${total > cap ? 'text-bad' : ''}`}>{mins(total)}</dd></div>{PRIORITY.map((p, i) => <div key={p}><dt className="text-sm text-muted">{p}</dt><dd className="text-xl font-semibold">{plan.filter(t => t.priority === i).length} of {LIMITS[i]}</dd></div>)}</dl>
          {total > cap && <p className="mb-4">This is {mins(total - cap)} over your limit of {mins(cap)}. Cut something now, or decide tonight what to miss.</p>}
          {challenge.length > 0 && plan.length > 0 && <div className="mb-4"><h3>Reality check from your own record</h3><ul className="mt-1 grid gap-1">{challenge.map(c => <li key={c}>{c}</li>)}</ul></div>}
          {ahead <= 1 ? <LockPlan date={date} count={plan.length} missing={!plan.length ? 'Add at least one task before you lock the plan.' : !plan.some(t => t.is_main) ? 'Choose one task as the main mission before you lock the plan. Use Edit on that task.' : ''} /> : <p className="text-muted">You can lock this plan from the evening before.</p>}
        </Section>
      </> : tasks.length > 0 && <Section title="Draft that was never locked"><ul className="list-disc pl-5 text-muted">{tasks.map(t => <li key={t.id}>{t.title}</li>)}</ul></Section>}
  </div>;
}
