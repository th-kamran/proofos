import type { Metadata } from 'next';
import Link from 'next/link';
import { HostBar, Next, Now, TaskHost, Waiting } from '@/components/day.tsx';
import { Do } from '@/components/form.tsx';
import { GoalDialog } from '@/components/goals.tsx';
import { Planner } from '@/components/planner.tsx';
import { AskReminders } from '@/components/reminders.tsx';
import { PlanAnyway, RestButton } from '@/components/rest.tsx';
import { SevenDays } from '@/components/seven.tsx';
import { Share } from '@/components/share.tsx';
import { DayClock } from '@/components/time.tsx';
import { Block, DayBar, Section } from '@/components/ui.tsx';
import { Gallery, type Item } from '@/components/vault.tsx';
import { YearMap } from '@/components/year.tsx';
import { boardNow } from '@/lib/board.ts';
import { niceBS } from '@/lib/bs.ts';
import { consistency } from '@/lib/consistency.ts';
import { findPatterns } from '@/lib/insights.ts';
import { capacityOf } from '@/lib/ops.ts';
import { unread } from '@/lib/partner.ts';
import { canUnlock, daysOff, fillDraft, planData } from '@/lib/plan.ts';
import { publicKey } from '@/lib/push.ts';
import { reminders } from '@/lib/remind.ts';
import { lastSeven } from '@/lib/seven.ts';
import { requireUser } from '@/lib/session.ts';
import { pictures } from '@/lib/share.ts';
import { starterIsFor } from '@/lib/starter.ts';
import { exams } from '@/lib/study.ts';
import { allDays, dayEntries, dayProofs, findEvidence, getDay, getGoals, getReport } from '@/lib/queries.ts';
import { clock, dayNumber, dayOf, dueText, mins, nice, shift, today, until, weekday } from '@/lib/dates.ts';
import { hasProof } from '@/lib/score.ts';
import { OUTCOME, RESTS, type Rest } from '@/lib/labels.ts';
import { goalOptions, taskView, type Proof } from '@/lib/view.ts';
import type { Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Dashboard' };

const LATE = 20;
/** Today first, then the numbers, then the year. Everything here is counted from the records. */
export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), ask = (await searchParams).plan, now = today(), next = shift(now, 1), year = now.slice(0, 4);
  const [{ day, tasks }, yesterday, r, evidence, goals, entries, proofs, days, board, tests, undo, said] = await Promise.all([getDay(u.id, now), getDay(u.id, shift(now, -1)), getReport(u.id, shift(now, -29), now), findEvidence(u.id, { limit: 6 }), getGoals(u.id), dayEntries(u.id, now), dayProofs(u.id, now), allDays(u.id), boardNow(), exams(u.id, now), canUnlock(u.id, now), unread(u.id)]);
  const closed = !!day.closed_at, locked = !!day.committed_at, plan = tasks.filter(t => !t.late), proved = new Set(tasks.filter(t => t.status === 'completed' && hasProof(t as any)).map(t => t.id)), late = +clock(new Date()).slice(0, 2) >= LATE;
  // After the day is closed, and on an evening without a plan, the plan to write is tomorrow's.
  const ahead = closed || (late && !locked && !plan.length && !day.rest && ask !== 'today'), date = ahead ? next : now; if (ahead) await fillDraft(u.id, next);
  const target = ahead ? await getDay(u.id, next) : { day, tasks }, writing = !target.day.committed_at && !target.day.rest, help = writing ? await planData(u.id, date) : null;
  const off = daysOff(u.settings), c = consistency(days, year, now, dayOf(new Date(u.created_at)), off), shown = locked ? { day, tasks } : yesterday.day.committed_at ? yesterday : undefined, [problem] = findPatterns(r, capacityOf(u.settings)).filter(f => f.kind === 'problem');
  const offer = locked && !u.settings?.no_reminders && !Object.keys(await reminders(u.id)).length ? await publicKey() : ''; // asked once there is a plan to remind of
  const word = ahead ? 'tomorrow' : 'today', note = c.away > 2 ? `Your last plan was ${c.away} days ago. One task is enough for a start.` : !days.some(d => d.committed_at) ? 'One line for each task. Two or three are plenty.' : off.includes(weekday(date)) ? `${nice(date, { weekday: 'long' })} is one of your days off. Plan only if you want to.` : '';
  const write = help && <section className="grid grid-cols-1 gap-5"><div className="grid gap-1.5"><h2 className={closed ? '!text-2xl' : '!text-3xl lg:!text-4xl'}>What will you finish {word}?</h2>{note && <p className="text-soft">{note}</p>}</div>
    <Planner date={date} goals={goalOptions(goals)} known={help.known} suggest={help.suggest} limit={capacityOf(u.settings)} />
    {!target.tasks.length && <div className="-mt-1 flex flex-wrap items-center gap-x-4"><RestButton date={date} label={`Take ${ahead ? 'tomorrow' : 'the day'} off`} />{ahead && !closed && <Link href="/?plan=today" className="btn btn-text -ml-2.5">Plan today instead</Link>}</div>}</section>;
  const rest = (d: Row, when: string) => <Lead title={RESTS[d.rest as Rest]} text={`Nothing is expected of you ${when}.${c.streak ? ` Your ${c.streak} ${c.streak === 1 ? 'day' : 'days'} in a row stay.` : ''}`}><PlanAnyway date={date} /></Lead>;
  const lead = closed ? <><Lead title={`${OUTCOME[day.outcome as keyof typeof OUTCOME]}, ${day.score.total} of 100`} text={day.score.reasons[0]}><Link href="/missions" className="btn">See the report</Link></Lead><DayBar tasks={plan} labels closed height={52} />
      {write || (target.day.rest ? rest(target.day, 'tomorrow') : <section className="grid gap-4"><h2 className="!text-2xl">Tomorrow is planned</h2><DayBar tasks={target.tasks.filter(t => !t.late)} labels height={40} /></section>)}</>
    : locked ? <><Now /><HostBar labels height={52} /><div className="lg:hidden"><Next /></div><Waiting />{offer && <AskReminders publicKey={offer} />}</> : day.rest ? rest(day, 'today') : ahead && !writing ? <section className="grid gap-4"><h2 className="!text-3xl">Tomorrow is planned</h2><DayBar tasks={target.tasks.filter(t => !t.late)} labels height={52} /><Link href="/?plan=today" className="btn btn-text -ml-2.5 justify-self-start">Plan today as well</Link></section> : write;
  const more = [entries.length > 0 && <Section key="time" title="Where today went"><DayClock entries={entries} date={now} proved={proved} /></Section>, problem && <Section key="fix" title="Fix this first" aside={<Link href="/coach" className="link text-soft">All patterns</Link>}><h3 className="text-lg leading-snug">{problem.title}</h3><p className="mt-1 text-soft">{problem.fact}</p><p className="mt-1">{problem.advice}</p></Section>].filter(Boolean), bs = u.settings?.bs === false ? '' : niceBS(now), exam = tests[0];

  return <TaskHost key={date} date={date} tasks={target.tasks.map(t => taskView(t, goals))} proofs={(ahead ? [] : proofs) as Proof[]} goals={goalOptions(goals)} open={locked && !closed} live={locked && !closed} draft={writing} closed={false} undo={undo}>
    <div className="grid gap-9 lg:gap-10">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"><div className="flex flex-wrap items-baseline gap-x-3"><h1 className="!text-3xl">{nice(now, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>{bs && <p className="text-soft">{bs}</p>}</div>
        <p className="text-soft">{exam && <><Link href="/goals#exams" className="link font-semibold text-chalk">{exam.title}</Link> {until(exam.date, now)}, </>}{exam ? 'day' : 'Day'} {dayNumber(now)} of {c.days.length}</p></header>
      {yesterday.day.committed_at && !yesterday.day.closed_at && <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-raise px-5 py-4"><p><strong className="font-semibold">Yesterday is still open.</strong> <span className="text-soft">It closes by itself at midnight.</span></p><Link className="btn btn-sm" href={`/missions/review?date=${shift(now, -1)}`}>Review yesterday</Link></div>}
      {said.length > 0 && <Said list={said} />}
      <div className="dash" style={{ '--areas': `"lead seven" "map map" "goals ${more.length ? 'more' : 'goals'}"` } as React.CSSProperties}>
        <div className="grid grid-cols-1 content-start gap-9 lg:[grid-area:lead]">{lead}</div>
        <Section className="lg:[grid-area:map]" title="Consistency" aside={<Share pictures={pictures(c, shown)} board={board} />}>
          <p className="mb-5 flex flex-wrap items-baseline gap-x-5 gap-y-1"><strong className="text-3xl font-semibold [font-stretch:84%]">{c.streak} {c.streak === 1 ? 'day' : 'days'} in a row</strong><span className="text-soft">{c.possible ? <>{c.kept} of {c.possible} {c.possible === 1 ? 'day' : 'days'} planned and reviewed.{c.longest > c.streak && ` Longest row: ${c.longest}.`}</> : 'A day counts when you plan it and review it.'}</span></p>
          <YearMap c={c} />
        </Section>
        <Section className="lg:[grid-area:seven]" title="Last 7 days" aside={<Link href="/analytics" className="link text-soft">Analytics</Link>}><SevenDays w={lastSeven(r, now)} /></Section>
        <Section className="lg:[grid-area:goals]" title="Goals" aside={goals.length > 0 && <Link href="/goals" className="link text-soft">All goals</Link>}>{goals.length ? <Goals goals={goals} now={now} /> : starterIsFor(u.name) ? <div className="flex flex-wrap gap-2.5 pt-2"><Do op="starterGoals" className="btn" busy="Adding">Add my 2027 objectives</Do><GoalDialog now={now} label="Write my own" className="btn btn-text" /></div> : <div className="pt-2"><GoalDialog now={now} label="Write your first goal" className="btn" /></div>}</Section>
        {more.length > 0 && <div className="grid content-start gap-12 lg:[grid-area:more]">{more}</div>}
      </div>
      {evidence.rows.length > 0 && <Section title="Latest proof" className="mt-4" aside={<Link href="/evidence" className="link text-soft">All {evidence.total}</Link>}><Gallery items={JSON.parse(JSON.stringify(evidence.rows)) as Item[]} className="grid-cols-3 lg:grid-cols-6" quiet /></Section>}
    </div>
  </TaskHost>;
}
/** What a proof partner said since the last look: questions first, because they need an answer. */
function Said({ list }: { list: Row[] }) {
  const names = [...new Set(list.map(c => c.name as string))], asks = list.filter(c => c.verdict === 'question'), right = list.length - asks.length, to = (c: Row) => c.task_id ? `/missions?date=${c.task_date}&task=${c.task_id}` : '/evidence';
  return <section className="grid gap-3 rounded-xl bg-raise px-5 py-4"><div className="flex items-start justify-between gap-4"><p><strong className="font-semibold">{names.join(' and ')} looked at your proof.</strong> <span className="text-soft">{[right > 0 && `${right} ${right === 1 ? 'piece looks' : 'pieces look'} right`, asks.length > 0 && `${asks.length} ${asks.length === 1 ? 'question' : 'questions'}`].filter(Boolean).join(', ')}.</span></p><Do op="readChecks" className="btn btn-sm flex-none" busy="Saving">Seen</Do></div>
    {asks.length > 0 && <ul className="grid gap-2">{asks.slice(0, 5).map(c => <li key={c.id + c.name}><Link href={to(c)} className="link">{c.note ? `“${c.note}”` : 'A question without words'}</Link> <span className="text-soft">about {c.description}</span></li>)}</ul>}</section>;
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
