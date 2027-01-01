import type { Metadata } from 'next';
import Link from 'next/link';
import { HostBar, Next, Now, TaskHost, Waiting } from '@/components/day.tsx';
import { Do } from '@/components/form.tsx';
import { GoalDialog } from '@/components/goals.tsx';
import { SevenDays } from '@/components/seven.tsx';
import { Share } from '@/components/share.tsx';
import { DayClock } from '@/components/time.tsx';
import { Block, DayBar, Section } from '@/components/ui.tsx';
import { Gallery, type Item } from '@/components/vault.tsx';
import { YearMap } from '@/components/year.tsx';
import { boardNow } from '@/lib/board.ts';
import { consistency } from '@/lib/consistency.ts';
import { findPatterns } from '@/lib/insights.ts';
import { capacityOf } from '@/lib/ops.ts';
import { lastSeven } from '@/lib/seven.ts';
import { requireUser } from '@/lib/session.ts';
import { pictures } from '@/lib/share.ts';
import { starterIsFor } from '@/lib/starter.ts';
import { allDays, dayEntries, dayProofs, findEvidence, getDay, getGoals, getReport } from '@/lib/queries.ts';
import { clock, dayNumber, dayOf, dueText, mins, nice, shift, today } from '@/lib/dates.ts';
import { hasProof } from '@/lib/score.ts';
import { OUTCOME } from '@/lib/labels.ts';
import { goalOptions, taskView, type Proof } from '@/lib/view.ts';
import type { Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Dashboard' };

const BIG = 'btn btn-now !min-h-13 !px-7 !text-lg max-sm:w-full', SIDE = 'btn !min-h-13 max-sm:w-full', LATE = 20;
/** Today first, then the numbers, then the year. Everything here is counted from the records. */
export default async function Dashboard() {
  const u = await requireUser(), now = today(), year = now.slice(0, 4);
  const [{ day, tasks }, yesterday, r, evidence, goals, entries, proofs, days, board] = await Promise.all([getDay(u.id, now), getDay(u.id, shift(now, -1)), getReport(u.id, shift(now, -29), now), findEvidence(u.id, { limit: 6 }), getGoals(u.id), dayEntries(u.id, now), dayProofs(u.id, now), allDays(u.id), boardNow()]);
  const closed = !!day.closed_at, locked = !!day.committed_at, plan = tasks.filter(t => !t.late), total = plan.reduce((a, t) => a + t.est_minutes, 0), proved = new Set(tasks.filter(t => t.status === 'completed' && hasProof(t as any)).map(t => t.id)), evening = +clock(new Date()).slice(0, 2) >= LATE;
  const c = consistency(days, year, now, dayOf(new Date(u.created_at))), shown = locked ? { day, tasks } : yesterday.day.committed_at ? yesterday : undefined, [problem] = findPatterns(r, capacityOf(u.settings)).filter(f => f.kind === 'problem');
  const lead = closed ? <Lead title={`${OUTCOME[day.outcome as keyof typeof OUTCOME]}, ${day.score.total} of 100`} text={day.score.reasons[0]}><Link href="/missions?date=next" className={BIG}>Plan tomorrow</Link><Link href="/missions" className={SIDE}>See the report</Link></Lead>
    : plan.length ? <Lead title={`Today’s draft: ${plan.length}\u00a0${plan.length === 1 ? 'task' : 'tasks'}, ${mins(total)}`}><Link href="/missions" className={BIG}>Finish the plan</Link></Lead>
    : <Lead title="No plan for today">{evening ? <><Link href="/missions?date=next" className={BIG}>Plan tomorrow</Link><Link href="/missions" className={SIDE}>Plan today</Link></> : <Link href="/missions" className={BIG}>Plan today</Link>}</Lead>;
  const more = [entries.length > 0 && <Section key="time" title="Where today went"><DayClock entries={entries} date={now} proved={proved} /></Section>, problem && <Section key="fix" title="Fix this first" aside={<Link href="/coach" className="link text-soft">All patterns</Link>}><h3 className="text-lg leading-snug">{problem.title}</h3><p className="mt-1 text-soft">{problem.fact}</p><p className="mt-1">{problem.advice}</p></Section>].filter(Boolean);

  return <TaskHost date={now} tasks={tasks.map(t => taskView(t, goals))} proofs={proofs as Proof[]} goals={goalOptions(goals)} open={locked && !closed} live={locked && !closed} draft={!locked} closed={closed}>
    <div className="grid gap-9 lg:gap-10">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><h1 className="!text-3xl">{nice(now, { weekday: 'long', day: 'numeric', month: 'long' })}</h1><p className="text-soft">Day {dayNumber(now)} of {c.days.length}</p></header>
      {yesterday.day.committed_at && !yesterday.day.closed_at && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-raise px-5 py-4"><p><strong className="font-semibold">Yesterday is still open.</strong> <span className="text-soft">It closes by itself at midnight.</span></p><Link className="btn btn-sm" href={`/missions/review?date=${shift(now, -1)}`}>Review yesterday</Link></div>}
      <div className="dash" style={{ '--areas': plan.length ? `"lead seven" "map map" "goals ${more.length ? 'more' : 'goals'}"` : `"lead seven" "goals seven" "map map"${more.length ? ' "more more"' : ''}` } as React.CSSProperties}>
        <div className="grid content-start gap-9 lg:[grid-area:lead]">{locked && !closed ? <Now /> : lead}{plan.length > 0 && (locked ? <HostBar labels height={52} /> : <DayBar tasks={plan} labels height={52} />)}{locked && !closed && <><div className="lg:hidden"><Next /></div><Waiting /></>}</div>
        <Section className="lg:[grid-area:map]" title="Consistency" aside={<Share pictures={pictures(c, shown)} board={board} />}>
          <p className="mb-5 flex flex-wrap items-baseline gap-x-5 gap-y-1"><strong className="text-3xl font-semibold [font-stretch:80%]">{c.streak} {c.streak === 1 ? 'day' : 'days'} in a row</strong><span className="text-soft">{c.possible ? <>{c.kept} of {c.possible} {c.possible === 1 ? 'day' : 'days'} planned and reviewed.{c.longest > c.streak && ` Longest row: ${c.longest}.`}</> : 'A day counts when you plan it and review it.'}</span></p>
          <YearMap c={c} />
        </Section>
        <Section className="lg:[grid-area:seven]" title="Last 7 days" aside={<Link href="/analytics" className="link text-soft">Analytics</Link>}><SevenDays w={lastSeven(r, now)} /></Section>
        <Section className="lg:[grid-area:goals]" title="Goals" aside={goals.length > 0 && <Link href="/goals" className="link text-soft">All goals</Link>}>{goals.length ? <Goals goals={goals} now={now} /> : starterIsFor(u.name) ? <div className="flex flex-wrap gap-2.5 pt-2"><Do op="starterGoals" className="btn" busy="Adding">Add my 2027 objectives</Do><GoalDialog now={now} label="Write my own" className="btn btn-text" /></div> : <div className="pt-2"><GoalDialog now={now} label="Write your first goal" className="btn" /></div>}</Section>
        {more.length > 0 && <div className={`grid content-start gap-x-16 gap-y-12 lg:[grid-area:more] ${!plan.length && more.length > 1 ? 'lg:grid-cols-2' : ''}`}>{more}</div>}
      </div>
      {evidence.rows.length > 0 && <Section title="Latest proof" className="mt-4" aside={<Link href="/evidence" className="link text-soft">All {evidence.total}</Link>}><Gallery items={JSON.parse(JSON.stringify(evidence.rows)) as Item[]} className="grid-cols-3 lg:grid-cols-6" quiet /></Section>}
    </div>
  </TaskHost>;
}
const Lead = ({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) => <section className="grid justify-items-start gap-5"><div className="grid gap-2"><h2 className="!text-3xl lg:!text-4xl">{title}</h2>{text && <p className="max-w-[52ch] text-lg text-soft">{text}</p>}</div><div className="flex flex-wrap gap-2.5 max-sm:w-full">{children}</div></section>;
/** Each goal of the year: its number if it has one, the work behind it, and the step that is due next. */
function Goals({ goals, now }: { goals: Row[]; now: string }) {
  const live = goals.filter(g => g.status === 'active'), by = new Map(goals.map(g => [g.id, g])), root = (g: Row) => { let x = g; for (let i = 0; x.parent_id && i < 4; i++) x = by.get(x.parent_id) ?? x; return x.id; };
  const tops = live.filter(g => !live.some(x => x.id === g.parent_id)).slice(0, 6);
  return <ul className="rows">{tops.map(g => { const next = live.filter(x => x !== g && root(x) === root(g)).sort((a, b) => a.due_date.localeCompare(b.due_date))[0], due = next ?? g, late = due.due_date < now;
    return <li key={g.id}><Link href={`/goals?goal=${g.id}`} className="row-hit grid gap-1.5 rounded-md py-3.5"><span className="flex items-baseline justify-between gap-5"><strong className="text-[17px] leading-snug font-semibold">{g.title}</strong><span className="flex-none text-right text-sm text-soft">{g.metric_name ? <><strong className="text-lg font-semibold text-chalk">{g.current}</strong> to {g.metric_target}</> : `${g.proven} verified`}</span></span>
      {g.metric_name && <Block state="running" size={0} fill={g.progress} className="h-3" />}
      <span className="text-sm text-soft">{next && `${next.title}, `}<span className={`whitespace-nowrap ${late ? 'text-bad' : ''}`}>{next ? dueText(due.due_date, now).replace(/^D/, 'd') : dueText(due.due_date, now)}</span></span></Link></li>; })}</ul>;
}
