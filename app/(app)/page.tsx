import Link from 'next/link';
import { HostBar, Next, Now, TaskHost, Waiting } from '@/components/day.tsx';
import { DistractionDialog } from '@/components/distraction.tsx';
import { Do } from '@/components/form.tsx';
import { ProveButton } from '@/components/prove.tsx';
import { DayClock, Planner } from '@/components/time.tsx';
import { Bar3, Block, DayBar, Empty, Facts, Legend, Section } from '@/components/ui.tsx';
import { Gallery, type Item } from '@/components/vault.tsx';
import { requireUser } from '@/lib/session.ts';
import { dayEntries, dayProofs, findEvidence, getDay, getGoals, getReport, yearDays } from '@/lib/queries.ts';
import { between, dayNumber, mins, nice, shift, today } from '@/lib/dates.ts';
import { CATEGORIES, hasProof, type Category } from '@/lib/score.ts';
import { LEVEL_NAME, OUTCOME } from '@/lib/labels.ts';
import { starterIsFor } from '@/lib/starter.ts';
import { fit } from '@/lib/words.ts';
import { goalOptions, taskView, type Proof } from '@/lib/view.ts';

export default async function Overview() {
  const u = await requireUser(), now = today(), year = now.slice(0, 4);
  const [{ day, tasks }, yesterday, r, evidence, goals, entries, proofs, days] = await Promise.all([getDay(u.id, now), getDay(u.id, shift(now, -1)), getReport(u.id, shift(now, -29), now), findEvidence(u.id, { limit: 6 }), getGoals(u.id), dayEntries(u.id, now), dayProofs(u.id, now), yearDays(u.id, year)]);
  const closed = !!day.closed_at, locked = !!day.committed_at, plan = tasks.filter(t => !t.late), total = plan.reduce((a, t) => a + t.est_minutes, 0), fresh = !locked && !days.some(d => d.committed_at) && !r.lockedDays;
  const next = goals.filter(g => g.status === 'active').sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 4), proved = new Set(tasks.filter(t => t.status === 'completed' && hasProof(t as any)).map(t => t.id));
  const big = 'btn btn-now !min-h-13 !px-7 !text-lg max-sm:w-full', date = `${nice(now, { weekday: 'long', day: 'numeric', month: 'long' })}, day ${dayNumber(now)} of ${year}.`;

  const opening = closed ? <div className="grid justify-items-start gap-5"><h1 className={fit('Victory')}>{OUTCOME[day.outcome as keyof typeof OUTCOME]}</h1><p className="max-w-[52ch] text-lg text-soft">Today closed with <strong className="font-semibold text-chalk">{day.score.total} of 100</strong>. {day.score.reasons[0]}</p><div className="flex flex-wrap gap-2.5 max-sm:w-full"><Link href="/missions?date=next" className={big}>Plan tomorrow</Link><Link href="/missions" className="btn !min-h-13">See the report</Link></div></div>
    : fresh ? <First goals={goals.length > 0} starter={starterIsFor(u.name)} tasks={plan.length} big={big} />
    : <div className="grid justify-items-start gap-5"><h1 className={`max-w-[17ch] ${fit('What must be proved today?')}`}>What must be proved today?</h1><p className="max-w-[48ch] text-lg text-soft">{plan.length ? `Your draft has ${plan.length} ${plan.length === 1 ? 'task' : 'tasks'} and ${mins(total)} of work. It becomes a commitment when you lock it.` : 'Choose one main mission and up to three outcomes. It takes about five minutes.'}</p><Link href="/missions" className={big}>{plan.length ? 'Finish the plan' : 'Plan today'}</Link></div>;

  return <TaskHost date={now} tasks={tasks.map(t => taskView(t, goals))} proofs={proofs as Proof[]} goals={goalOptions(goals)} open={locked && !closed} live={locked && !closed} draft={!locked} closed={closed}>
    <div className="grid gap-14 lg:gap-20">
      <div className="grid gap-9 lg:gap-12">
        {locked && !closed ? <Now /> : opening}
        {plan.length > 0 && <div className="grid gap-4">{locked ? <HostBar labels height={52} /> : <DayBar tasks={plan} labels height={52} />}<p className="-mt-3 text-soft">{date}</p></div>}
        {yesterday.day.committed_at && !yesterday.day.closed_at && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-raise px-5 py-4"><p><strong className="font-semibold">Yesterday is still open.</strong> <span className="text-soft">At midnight it closes as it stands.</span></p><Link className="btn btn-sm" href={`/missions/review?date=${shift(now, -1)}`}>Review yesterday</Link></div>}
      </div>

      {(locked || entries.length > 0) && <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid content-start gap-12">{locked && !closed && <><Next /><Waiting /></>}{closed && <Section title="What today came to" aside={<Link href="/missions" className="link text-soft">Full report</Link>}><ul className="grid gap-1.5 text-soft">{(day.score.reasons as string[]).map(x => <li key={x}>{x}</li>)}</ul></Section>}</div>
        <Section title="Where today went"><DayClock entries={entries} date={now} proved={proved} /></Section>
      </div>}

      <Section title="Latest proof" aside={<Link href="/evidence" className="link text-soft">Evidence Vault</Link>}>{evidence.rows.length ? <Gallery items={JSON.parse(JSON.stringify(evidence.rows)) as Item[]} className="grid-cols-3 lg:grid-cols-6" quiet /> : <Empty action={<ProveButton label="Add the first proof" />}>The vault is empty. Finish something, photograph the result and add it here. In December this is your record of the year.</Empty>}</Section>

      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Section title="The last 30 days" aside={<Link href="/analytics?view=month" className="link text-soft">Analytics</Link>}>{r.committed.length ? <div className="grid gap-5"><ul className="grid gap-4">{r.cats.map(c => <li key={c.key} className="grid gap-x-5 gap-y-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_10.5rem] sm:items-center"><span className="font-medium">{c.label}</span>{c.planned ? <><Bar3 proven={c.proven} claimed={c.done - c.proven} open={c.planned - c.done} label={`${c.proven} verified, ${c.done - c.proven} claimed, ${c.planned - c.done} not done`} /><span className="text-sm text-soft sm:text-right">{c.done} of {c.planned} done, {c.proven} verified</span></> : <span className="text-soft sm:col-span-2">Nothing planned</span>}</li>)}</ul><Legend /></div> : <Empty>This fills in once you have locked your first plan.</Empty>}</Section>
        <div className="grid content-start gap-12">
          <Section title="Where time leaked" aside={<DistractionDialog date={now} tasks={tasks.map(t => ({ id: t.id, title: t.title }))} known={r.topDistractions.map(d => d.what)} className="btn btn-sm" label="Log one" />}>{r.topDistractions.length ? <ul className="rows">{r.topDistractions.slice(0, 3).map(d => <li key={d.what} className="flex justify-between gap-4 py-2.5"><span className="truncate">{d.what}</span><span className="flex-none text-soft">{d.times === 1 ? 'Once' : `${d.times} times`}, {mins(d.minutes)}</span></li>)}</ul> : <Empty>Nothing logged in the last 30 days. When you catch yourself drifting, log it. The pattern matters more than any single slip.</Empty>}</Section>
          <Section title="Coming up" aside={<Link href="/goals" className="link text-soft">Goals</Link>}>{next.length ? <ul className="rows">{next.map(g => { const left = between(now, g.due_date); return <li key={g.id}><Link href={`/goals?goal=${g.id}`} className="grid gap-0.5 py-2.5"><span className="font-medium">{g.title}</span><Facts items={[`${LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]} goal`, CATEGORIES[g.category as Category], <span key="d" className={left < 0 ? 'text-bad' : ''}>{left < 0 ? `${-left} days overdue` : left === 0 ? 'Due today' : `${left} ${left === 1 ? 'day' : 'days'} left`}</span>]} /></Link></li>; })}</ul> : <Empty action={<Link href="/goals" className="btn btn-sm">Set your goals</Link>}>Daily work needs somewhere to lead.</Empty>}</Section>
        </div>
      </div>

      <Section title={`${year} on one board`}><Planner year={year} days={days} now={now} /></Section>
    </div>
  </TaskHost>;
}
/** The first visit: three steps, and each one fills its block when it is done. */
function First({ goals, starter, tasks, big }: { goals: boolean; starter: boolean; tasks: number; big: string }) {
  const steps = [['Write down where the year should lead', goals, starter ? 'Your 2027 objectives are ready to add, and you can change every word.' : 'One goal for the year, and how you will know that you reached it.'], ['Plan today and lock it', false, 'One main mission, and a clear line for what finished means.'], ['Prove the first thing you finish', false, 'A photo of the page is enough.']] as const, at = steps.findIndex(s => !s[1]);
  return <div className="grid gap-8"><h1 className={`max-w-[16ch] ${fit('A plan is not progress')}`}>A plan is not progress. Proof is.</h1>
    <ol className="grid max-w-[620px] gap-5">{steps.map(([t, done, hint], i) => <li key={t} className="grid grid-cols-[26px_minmax(0,1fr)] gap-x-4"><Block state={done ? 'verified' : i === at ? 'running' : 'planned'} size={28} /><div className={i === at ? '' : 'text-soft'}><p className="text-lg font-semibold">{t}</p>{i === at && <p className="text-soft">{hint}</p>}</div></li>)}</ol>
    <div className="flex flex-wrap gap-2.5">{goals ? <Link href="/missions" className={big}>{tasks ? 'Finish the plan' : 'Plan today'}</Link> : starter ? <><Do op="starterGoals" className={big} busy="Adding">Add my 2027 objectives</Do><Link href="/goals" className="btn !min-h-13">Write my own</Link></> : <Link href="/goals" className={big}>Write your first goal</Link>}</div></div>;
}
