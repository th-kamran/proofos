import type { Metadata } from 'next';
import Link from 'next/link';
import { Exams } from '@/components/exams.tsx';
import { Do } from '@/components/form.tsx';
import { GoalButton, GoalDialog, GoalHost, type GoalView } from '@/components/goals.tsx';
import { Icon } from '@/components/icons.tsx';
import { Block, blockOf, Empty, Head, Section } from '@/components/ui.tsx';
import { requireUser } from '@/lib/session.ts';
import { getDay, getGoals } from '@/lib/queries.ts';
import { niceBS, toBS } from '@/lib/bs.ts';
import { dueText, nice, shift, today, weekStart } from '@/lib/dates.ts';
import { LEVEL_NAME } from '@/lib/labels.ts';
import { LEVELS } from '@/lib/ops.ts';
import { starterIsFor } from '@/lib/starter.ts';
import { exams } from '@/lib/study.ts';
import { CATEGORIES, type Category } from '@/lib/score.ts';
import type { Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Goals' };
const view = (g: Row, goals: Row[]): GoalView => ({ id: g.id, level: g.level, category: g.category, title: g.title, done_definition: g.done_definition, due_date: g.due_date, status: g.status, metric_name: g.metric_name, metric_start: g.metric_start, metric_target: g.metric_target, current: g.current, progress: g.progress, updates: g.updates.map((x: Row) => ({ date: x.date, value: x.value, note: x.note })), chain: g.chain, planned: g.planned, done: g.done, proven: g.proven, has_plan: g.has_plan, steps: goals.filter(x => x.parent_id === g.id && x.status === 'active').length });

export default async function Goals() {
  const u = await requireUser(), now = today(), bs = u.settings?.bs !== false, [goals, { tasks }, tests] = await Promise.all([getGoals(u.id), getDay(u.id, now), exams(u.id, now)]), live = goals.filter(g => g.status === 'active'), ids = new Set(live.map(g => g.id)), roots = live.filter(g => !ids.has(g.parent_id)), closed = goals.filter(g => g.status !== 'active');
  const q = Math.floor((+now.slice(5, 7) - 1) / 3) * 3, month = (i: number) => nice(`${now.slice(0, 5)}${String(i).padStart(2, '0')}-01`, { month: 'long' }), week = weekStart(now), end = shift(week, 6);
  const heads = [['Year', now.slice(0, 4)], ['Quarter', `${month(q + 1)} to ${month(q + 3)}`], ['Month', month(+now.slice(5, 7))], ['Week', `${nice(week, week.slice(5, 7) === end.slice(5, 7) ? { day: 'numeric' } : undefined)} to ${nice(end)}`], ['Today', nice(now)]];
  return <GoalHost goals={goals.map(g => view(g, goals))} now={now}><div className="grid gap-10">
    <Head title="Goals" aside={goals.length > 0 && <GoalDialog now={now} label={<><Icon name="plus" size={18} />Add a year goal</>} />}>{goals.length > 0 && 'Each goal steps down from the year to today. Work you link to a step also counts for the goals it belongs to.'}</Head>
    {!goals.length && (starterIsFor(u.name) ? <section className="grid max-w-[620px] justify-items-start gap-5"><p className="text-2xl leading-snug">Start from the objectives you wrote for 2027.</p><p className="text-lg text-soft">This adds all five: the top 10 in class from rank 224, Zeyks, Uhaam, health and discipline. Each comes with a first step for January to March, and you can edit every word.</p><div className="flex flex-wrap gap-2.5"><Do op="starterGoals" className="btn btn-now !min-h-13 !px-7 !text-lg" busy="Adding">Add my 2027 objectives</Do><GoalDialog now={now} label="Write my own" className="btn !min-h-13" /></div></section>
      : <section className="grid max-w-[620px] justify-items-start gap-5"><p className="text-2xl leading-snug">Where should this year lead?</p><p className="text-lg text-soft">Start with one goal for the year and how you will know that you reached it. Then step it down to what you do this week.</p><GoalDialog now={now} label="Write your first goal" className="btn btn-now !min-h-13 !px-7 !text-lg" /></section>)}
    {roots.length > 0 && <div><div aria-hidden="true" className="grid grid-cols-5 border-b border-line pb-3 max-lg:hidden">{heads.map(([a, b]) => <p key={a} className="pr-5"><strong className="block font-semibold">{a}</strong><span className="text-sm text-soft">{b}</span></p>)}</div>
      <ul className="rows">{roots.map(g => <li key={g.id} className="py-6 lg:py-5"><Rung g={g} live={live} tasks={tasks} now={now} /></li>)}</ul></div>}
    {goals.length > 0 && !live.length && <Empty>Every goal is closed. Add the next one.</Empty>}
    <Section id="exams" title="Exams" className="scroll-mt-28">{!tests.length && <p className="mb-4 text-soft">Add a date and the dashboard counts down to it.</p>}<Exams now={now} bs={bs ? toBS(now) : null} exams={tests.map(e => ({ id: e.id, title: e.title, date: e.date, expected: e.expected, bs: bs ? niceBS(e.date) : '', at: toBS(e.date) }))} /></Section>
    {closed.length > 0 && <Section title="Closed goals"><ul className="rows">{closed.map(g => <li key={g.id}><GoalButton id={g.id} className="row-hit grid w-full grid-cols-[18px_minmax(0,1fr)] gap-x-4 py-3.5 text-left"><Block state={g.status === 'achieved' ? 'completed' : 'missed'} className="mt-[3px]" /><span><strong className="font-semibold">{g.title}</strong><span className="block text-sm text-soft">{g.status === 'achieved' ? 'Marked as achieved by you' : 'Dropped'}, {g.proven} {g.proven === 1 ? 'task' : 'tasks'} verified</span></span></GoalButton></li>)}</ul></Section>}
  </div></GoalHost>;
}
/** A goal and everything below it. On a wide screen every level has its own column; on a phone the steps are indented. */
function Rung({ g, live, tasks, now }: { g: Row; live: Row[]; tasks: Row[]; now: string }) {
  const at = LEVELS.indexOf(g.level), rest = 4 - at, steps = live.filter(x => x.parent_id === g.id), mine = tasks.filter(t => t.goal_id === g.id), year = g.level === 'year', over = g.due_date < now, due = dueText(g.due_date, now);
  const skip = (cols: number) => ({ '--skip': `${cols / rest * 100}%` }) as React.CSSProperties, into = 'lg:pl-(--skip)';
  return <div id={g.id} className="grid scroll-mt-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,var(--rest))]" style={{ '--rest': `${rest}fr` } as React.CSSProperties}>
    <div className="lg:pr-5"><GoalButton id={g.id} className="row-hit -mx-2 grid w-[calc(100%+1rem)] gap-1 rounded-md px-2 py-1.5 text-left"><strong className={year ? 'text-2xl leading-[1.05] font-semibold [font-stretch:84%] lg:text-xl lg:leading-[1.1]' : 'leading-snug font-semibold'}>{g.title}</strong>
      <span className="text-sm text-soft">{year ? CATEGORIES[g.category as Category] : <span className="lg:hidden">{LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]}</span>}<span className={year ? '' : 'lg:hidden'}>, </span><span className={`${over ? 'text-bad' : ''} ${year ? '' : 'lg:inline-block lg:first-letter:uppercase'}`}>{due.charAt(0).toLowerCase() + due.slice(1)}</span>{g.proven > 0 && `, ${g.proven} verified`}</span>
      {g.metric_name && <span className="mt-1.5 grid gap-1.5"><Block state="running" size={0} fill={g.progress} className="h-3.5" /><span className="text-sm text-soft">{g.metric_name} {g.current}, target {g.metric_target}</span></span>}</GoalButton></div>
    <div className="grid content-start gap-4 max-lg:mt-2 max-lg:ml-1.5 max-lg:border-l max-lg:border-line max-lg:pl-4">
      {steps.map(s => <div key={s.id} className={into} style={skip(LEVELS.indexOf(s.level) - at - 1)}><Rung g={s} live={live} tasks={tasks} now={now} /></div>)}
      {mine.length > 0 && <ul className={`grid gap-1.5 ${into}`} style={skip(rest - 1)}>{mine.map(t => <li key={t.id}><Link href={`/missions?task=${t.id}`} className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-3 rounded-md py-1.5 leading-snug hover:underline"><Block {...blockOf(t)} size={18} className="mt-0.5" />{t.title}</Link></li>)}</ul>}
      {!steps.length && !mine.length && g.level !== 'week' && <div className="lg:pr-5" style={{ maxWidth: '100%' }}><GoalButton id={g.id} view="step" label={`Add a step towards ${g.title}`} className="inline-flex min-h-11 items-center gap-2 rounded-md text-soft hover:text-chalk"><Icon name="plus" size={18} />Add a step</GoalButton></div>}
      {g.level === 'week' && !mine.length && <p className="py-1.5 text-sm text-soft max-lg:hidden">Nothing today</p>}
    </div>
  </div>;
}
