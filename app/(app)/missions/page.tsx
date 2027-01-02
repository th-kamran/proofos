import type { Metadata } from 'next';
import Link from 'next/link';
import { DayList, HostBar, TaskHost } from '@/components/day.tsx';
import { DistractionDialog } from '@/components/distraction.tsx';
import { Confirm } from '@/components/form.tsx';
import { Icon } from '@/components/icons.tsx';
import { AddLate, Planner } from '@/components/planner.tsx';
import { Answers, Result, ScoreTable } from '@/components/report.tsx';
import { PlanAnyway, RestButton } from '@/components/rest.tsx';
import { Empty, Facts, Section } from '@/components/ui.tsx';
import { Week } from '@/components/week.tsx';
import { Outcomes } from './plan.tsx';
import { requireUser } from '@/lib/session.ts';
import { dayProofs, getDay, getGoals, getReport, getSlips, weekDays } from '@/lib/queries.ts';
import { capacityOf } from '@/lib/ops.ts';
import { canUnlock, fillDraft, planData } from '@/lib/plan.ts';
import { niceBS } from '@/lib/bs.ts';
import { between, clock, isDay, mins, nice, shift, today, weekStart } from '@/lib/dates.ts';
import { RESTS, type Rest } from '@/lib/labels.ts';
import { goalOptions, taskView, type Proof } from '@/lib/view.ts';
import { challengePlan } from '@/lib/insights.ts';
import { hasProof, type Score } from '@/lib/score.ts';
export const metadata: Metadata = { title: 'Daily Missions' };

export default async function Missions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), { date: ask, fresh } = await searchParams, date = ask === 'next' ? shift(now, 1) : isDay(ask) && ask <= shift(now, 7) ? ask : now;
  const ahead = between(now, date), canPlan = ahead >= 0, from = weekStart(date); if (ahead > 0) await fillDraft(u.id, date);
  const [{ day, tasks }, goals, proofs, week, recent, slips, undo] = await Promise.all([getDay(u.id, date), getGoals(u.id), dayProofs(u.id, date), weekDays(u.id, from, shift(from, 6)), getReport(u.id, shift(now, -29), now), ahead <= 0 ? getSlips(u.id, date) : [], canPlan ? canUnlock(u.id, date) : false]);
  const locked = !!day.committed_at, closed = !!day.closed_at, draft = !locked && canPlan, help = draft && !day.rest ? await planData(u.id, date) : null, options = goalOptions(goals), view = tasks.map(t => taskView(t, goals)), plan = view.filter(t => !t.late), late = view.filter(t => t.late);
  const challenge = draft && plan.length ? challengePlan(plan, recent) : [], over = plan.length > 0 && plan.every(t => t.status === 'completed' && (hasProof(t) || t.self_report_ok)), bs = u.settings?.bs === false ? '' : niceBS(date);
  const name = ({ '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' } as Record<string, string>)[ahead], long = nice(date, { weekday: 'long', day: 'numeric', month: 'long', ...(date.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }) }), outcomes = (day.outcomes as string[]).filter(Boolean);
  const state = day.rest ? `${RESTS[day.rest as Rest]}.` : closed ? 'Closed.' : locked ? `Locked at ${clock(day.committed_at)}.` : canPlan ? '' : 'No plan.';

  const log = (slips.length > 0 || (ahead <= 0 && ahead >= -7 && locked && !closed)) && <Section title="Distractions and breaks" aside={ahead >= -7 && !closed && <DistractionDialog date={date} tasks={view.map(t => ({ id: t.id, title: t.title }))} known={recent.topDistractions.map(d => d.what)} className="btn btn-sm" label="Log one" />}>
    {slips.length ? <ul className="rows">{slips.map(d => <li key={d.id} className="flex items-start justify-between gap-x-4 py-3"><div className="min-w-0"><p className="font-medium">{d.what}</p><Facts items={[`${mins(d.minutes)}${d.kind === 'entertainment' ? ` of ${mins(d.planned_minutes)} planned` : ''}`, d.avoided && `Instead of: ${d.avoided}`, d.why]} /></div>{d.removable && <Confirm op="removeDistraction" values={{ id: d.id }} label={<><Icon name="trash" size={18} /><span className="sr-only">Delete {d.what}</span></>} className="icon-btn -my-1.5" question={`Delete “${d.what}” from the log?`} yes="Delete entry"><p className="text-soft">This cannot be undone.</p></Confirm>}</li>)}</ul> : <p className="text-soft">None logged.</p>}
  </Section>;
  const aims = (outcomes.length > 0 || day.commitments) && <Section title={closed ? 'What you set out to do' : 'True by tonight'}><ul className="grid gap-2.5">{outcomes.map((o, i) => <li key={i} className="text-lg leading-snug">{o}</li>)}</ul>{day.commitments && <p className="mt-3 whitespace-pre-line text-soft">Already fixed: {day.commitments}</p>}</Section>;
  const columns = 'grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]';

  return <TaskHost key={date} date={date} tasks={view} proofs={proofs as Proof[]} goals={options} open={locked && !closed && ahead <= 0} live={locked && !closed && ahead === 0} draft={draft} closed={closed} undo={undo}><div className="grid grid-cols-1 gap-9">
    <Week date={date} now={now} days={week} />
    <header className="grid gap-5"><div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h1>{name ?? long}</h1><p className="text-soft">{[name && long, bs].filter(Boolean).join(', ')}{(name || bs) && state && '. '}{state}</p></div>
      {plan.length > 0 && locked && !closed && <HostBar labels height={40} />}</header>

    {closed ? <><Result day={day} reveal={!!fresh} /><div className={columns}><div className="grid content-start gap-12"><DayList />{late.length > 0 && <Section title="Added after locking"><DayList late /></Section>}</div>
        <div className="grid content-start gap-12"><Section title="How the score was calculated"><ScoreTable score={day.score as Score} /></Section>{day.review && Object.values(day.review).some(Boolean) && <Section title="Your review"><Answers review={day.review} /></Section>}{aims}{log}</div></div></>
      : locked ? <div className={columns}><div className="grid content-start gap-12"><DayList />
          <div className="grid gap-4">{late.length > 0 && <Section title="Added after locking"><DayList late /></Section>}{canPlan && <AddLate goals={options} />}</div>
          {ahead <= 0 ? <Link className={`btn justify-self-start ${over ? 'btn-now !min-h-13 !px-7 !text-lg' : ''}`} href={`/missions/review?date=${date}`}>Review and close the day</Link> : <p className="text-soft">You can start on these when the day begins.</p>}</div>
        <div className="grid content-start gap-12">{aims}{log}</div></div>
      : day.rest ? <div className="grid justify-items-start gap-5"><p className="text-lg text-soft">Nothing is expected of you {ahead > 0 ? 'on this day' : 'today'}. Your days in a row stay as they are.</p>{(canPlan || ahead === -1) && <PlanAnyway date={date} />}</div>
      : help ? <div className={columns}><div className="grid grid-cols-1 content-start gap-8"><Planner date={date} goals={options} known={help.known} suggest={help.suggest} limit={capacityOf(u.settings)} early={ahead > 1} />{!plan.length && <RestButton date={date} />}</div>
          <div className="grid content-start gap-10">{challenge.length > 0 && <Section title="Compared with your own record"><ul className="grid gap-2.5">{challenge.map(c => <li key={c}>{c}</li>)}</ul></Section>}
            <details className="group" open={outcomes.length > 0 || !!day.commitments || undefined}><summary className="flex min-h-11 items-center gap-2 font-medium text-soft hover:text-chalk [&::-webkit-details-marker]:hidden"><Icon name="right" size={18} className="transition-transform duration-150 group-open:rotate-90" />Outcomes and fixed times, if you want them</summary><div className="pt-4"><Outcomes date={date} outcomes={day.outcomes} commitments={day.commitments} /></div></details></div></div>
      : tasks.length > 0 ? <Section title="A draft that was never locked"><ul className="rows">{tasks.map(t => <li key={t.id} className="py-3 text-soft">{t.title}</li>)}</ul></Section> : <><Empty action={<div className="flex flex-wrap gap-2.5"><Link href="/missions" className="btn">Go to today</Link>{ahead === -1 && <RestButton date={date} label="It was a day off" className="btn btn-text" />}</div>}>Nothing was planned on this day.</Empty>{log}</>}
  </div></TaskHost>;
}
