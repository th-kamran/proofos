import type { Metadata } from 'next';
import Link from 'next/link';
import { ComposeHere } from '@/components/compose.tsx';
import { DayList, DraftList, HostBar, TaskHost } from '@/components/day.tsx';
import { DistractionDialog } from '@/components/distraction.tsx';
import { Confirm, Do } from '@/components/form.tsx';
import { Icon } from '@/components/icons.tsx';
import { Answers, Result, ScoreTable } from '@/components/report.tsx';
import { DayBar, Empty, Facts, Section } from '@/components/ui.tsx';
import { Week } from '@/components/week.tsx';
import { LockBar, Outcomes } from './plan.tsx';
import { requireUser } from '@/lib/session.ts';
import { dayProofs, getDay, getGoals, getReport, getSlips, repeatable, unfinished, weekDays } from '@/lib/queries.ts';
import { capacityOf, LIMITS } from '@/lib/ops.ts';
import { between, clock, isDay, mins, nice, shift, today, weekStart } from '@/lib/dates.ts';
import { PRIORITY } from '@/lib/labels.ts';
import { goalOptions, taskView, type Proof } from '@/lib/view.ts';
import { challengePlan } from '@/lib/insights.ts';
import { hasProof, type Score } from '@/lib/score.ts';
export const metadata: Metadata = { title: 'Daily Missions' };

export default async function Missions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), { date: ask, fresh } = await searchParams, date = ask === 'next' ? shift(now, 1) : isDay(ask) && ask <= shift(now, 7) ? ask : now;
  const ahead = between(now, date), canPlan = ahead >= 0, from = weekStart(date);
  const [{ day, tasks }, goals, proofs, week, back, again, recent, slips] = await Promise.all([getDay(u.id, date), getGoals(u.id), dayProofs(u.id, date), weekDays(u.id, from, shift(from, 6)), canPlan ? unfinished(u.id, date) : [], canPlan ? repeatable(u.id, date) : [], getReport(u.id, shift(now, -29), now), ahead <= 0 ? getSlips(u.id, date) : []]);
  const locked = !!day.committed_at, closed = !!day.closed_at, options = goalOptions(goals), view = tasks.map(t => taskView(t, goals)), plan = view.filter(t => !t.late), late = view.filter(t => t.late);
  const total = plan.reduce((a, t) => a + t.est_minutes, 0), challenge = canPlan && !locked && plan.length ? challengePlan(plan, recent) : [], room = LIMITS.map((n, i) => n - view.filter(t => t.priority === i).length), main = plan.some(t => t.is_main);
  const name = ({ '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' } as Record<string, string>)[ahead], long = nice(date, { weekday: 'long', day: 'numeric', month: 'long', ...(date.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }) }), outcomes = (day.outcomes as string[]).filter(Boolean), over = plan.length > 0 && plan.every(t => t.status === 'completed' && (hasProof(t) || t.self_report_ok));
  const state = closed ? 'Closed and part of your record.' : locked ? `Plan locked at ${clock(day.committed_at)}.` : canPlan ? 'A draft until you lock it.' : 'No plan was locked, so this day has no score.';

  const log = (slips.length > 0 || (ahead <= 0 && ahead >= -7 && locked && !closed)) && <Section title="Distractions and breaks" aside={ahead >= -7 && !closed && <DistractionDialog date={date} tasks={view.map(t => ({ id: t.id, title: t.title }))} known={recent.topDistractions.map(d => d.what)} className="btn btn-sm" label="Log one" />}>
    {slips.length ? <ul className="rows">{slips.map(d => <li key={d.id} className="flex items-start justify-between gap-x-4 py-3"><div className="min-w-0"><p className="font-medium">{d.what}</p><Facts items={[`${mins(d.minutes)}${d.kind === 'entertainment' ? ` of ${mins(d.planned_minutes)} planned` : ''}`, d.avoided && `Instead of: ${d.avoided}`, d.why]} /></div>{d.removable && <Confirm op="removeDistraction" values={{ id: d.id }} label={<><Icon name="trash" size={18} /><span className="sr-only">Delete {d.what}</span></>} className="icon-btn -my-1.5" question={`Delete “${d.what}” from the log?`} yes="Delete entry"><p className="text-soft">This cannot be undone.</p></Confirm>}</li>)}</ul> : <Empty>Nothing logged. If something pulls you away, write it down as it was.</Empty>}
  </Section>;
  const aims = (outcomes.length > 0 || day.commitments) && <Section title={closed ? 'What you set out to do' : 'True by tonight'}><ul className="grid gap-2.5">{outcomes.map((o, i) => <li key={i} className="text-lg leading-snug">{o}</li>)}</ul>{day.commitments && <p className="mt-3 whitespace-pre-line text-soft">Already fixed: {day.commitments}</p>}</Section>;
  const columns = 'grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]';

  return <TaskHost key={date} date={date} tasks={view} proofs={proofs as Proof[]} goals={options} room={room} open={locked && !closed && ahead <= 0} live={locked && !closed && ahead === 0} draft={!locked && canPlan} closed={closed}><div className="grid gap-10">
    <Week date={date} now={now} days={week} />
    <header className="grid gap-5"><div className="grid gap-2"><h1>{name ?? long}</h1><p className="text-soft">{name && `${long}. `}{state}</p></div>
      {plan.length > 0 && !closed && (locked ? <HostBar labels height={40} /> : <DayBar tasks={plan} labels height={40} />)}</header>

    {closed ? <><Result day={day} reveal={!!fresh} /><div className={columns}><div className="grid content-start gap-12"><DayList />{late.length > 0 && <Section title="Added after locking"><DayList late /></Section>}</div>
        <div className="grid content-start gap-12"><Section title="How the score was calculated"><ScoreTable score={day.score as Score} /></Section>{day.review && <Section title="Your review"><Answers review={day.review} /></Section>}{aims}{log}</div></div></>
      : locked ? <div className={columns}><div className="grid content-start gap-12"><DayList />
          <Section title="Added after locking"><div className="grid gap-4">{late.length > 0 && <DayList late />}{canPlan && <ComposeHere date={date} goals={options} locked room={room} label="Something urgent came up" />}{!late.length && <p className="text-sm text-soft">It goes in your record, but not in today’s score.</p>}</div></Section>
          {ahead <= 0 ? <Link className={`btn justify-self-start ${over ? 'btn-now !min-h-13 !px-7 !text-lg' : ''}`} href={`/missions/review?date=${date}`}>Review and close the day</Link> : <p className="text-soft">You can start on these when the day begins.</p>}</div>
        <div className="grid content-start gap-12">{aims}{log}</div></div>
      : canPlan ? <><div className={columns}><div className="grid content-start gap-12"><Outcomes date={date} when={ahead === 0 ? 'tonight' : ahead === 1 ? 'tomorrow night' : 'that night'} outcomes={day.outcomes} commitments={day.commitments} />
          <section className="grid gap-4"><div><h2>Which tasks get you there?</h2><p className="mt-1 text-soft">{plan.length ? 'Three to five tasks that you finish are worth more than ten you do not.' : 'Start with the main mission: the one task that decides whether the day was worth it.'}</p></div>{plan.length > 0 && <DraftList />}<ComposeHere key={`${date}${plan.length > 0}`} date={date} goals={options} room={room} hasMain={main} start={!plan.length && ahead <= 1} label={plan.length ? 'Add another task' : 'Add the main mission'} /></section></div>
          <div className="grid content-start gap-12">
            {challenge.length > 0 && <Section title="A check against your own record"><ul className="grid gap-2.5">{challenge.map(c => <li key={c}>{c}</li>)}</ul></Section>}
            {back.length > 0 && <Section title="Left over from earlier"><ul className="rows">{back.map(t => <li key={t.id} className="grid gap-2 py-3.5"><div><p className="font-medium">{t.title}</p><Facts items={[`From ${nice(t.date)}`, PRIORITY[t.priority], t.carried > 0 && `Moved ${t.carried} ${t.carried === 1 ? 'time' : 'times'} already`]} /></div><div className="flex flex-wrap gap-2"><Do op="carryTask" values={{ id: t.id, date }} className="btn btn-sm" busy="Adding" label={`Add to this plan: ${t.title}`}>Add to this plan</Do>{t.date < now && <Confirm op="letGo" values={{ id: t.id }} label="Let it go" className="btn btn-sm btn-text" question={`Let go of “${t.title}”?`} yes="Let it go"><p className="text-soft">It stops appearing here. The day it was missed keeps its record.</p><label className="label">Why?<input name="reason" className="field" required minLength={5} maxLength={300} autoComplete="off" /></label></Confirm>}</div></li>)}</ul></Section>}
            {again.length > 0 && <Section title="Do it again"><p className="mb-3 text-soft">One tap adds it with the same details.</p><div className="flex flex-wrap gap-2">{again.map(t => <Do key={t.id} op="repeatTask" values={{ id: t.id, date }} className="btn btn-sm" busy="Adding"><Icon name="plus" size={16} />{t.title}</Do>)}</div></Section>}
          </div></div>
          <LockBar date={date} count={plan.length} total={total} limit={capacityOf(u.settings)} early={ahead > 1} missing={!plan.length ? 'Add a task, then you can lock the plan.' : !main ? 'Open one task and make it the main mission.' : ''} /></>
      : tasks.length > 0 ? <Section title="A draft that was never locked"><ul className="rows">{tasks.map(t => <li key={t.id} className="py-3 text-soft">{t.title}</li>)}</ul></Section> : <><Empty action={<Link href="/missions" className="btn">Go to today</Link>}>Nothing was planned on this day, and nothing can be added to it now.</Empty>{log}</>}
  </div></TaskHost>;
}
