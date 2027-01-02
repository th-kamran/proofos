import type { Metadata } from 'next';
import Link from 'next/link';
import { Note, ScorePlot, Stacks, type Column } from '@/components/charts.tsx';
import { Icon } from '@/components/icons.tsx';
import { Areas, Findings, Slips } from '@/components/insight.tsx';
import { Metric } from '@/components/metric.tsx';
import { Result, ScoreTable } from '@/components/report.tsx';
import { Block, DayBar, DayLine, Empty, Facts, Legend, Section } from '@/components/ui.tsx';
import { YearMap } from '@/components/year.tsx';
import { consistency } from '@/lib/consistency.ts';
import { requireUser } from '@/lib/session.ts';
import { getGoals, getReport, type Report } from '@/lib/queries.ts';
import { findPatterns } from '@/lib/insights.ts';
import { capacityOf } from '@/lib/ops.ts';
import { daysOff } from '@/lib/plan.ts';
import { hasProof, type Score } from '@/lib/score.ts';
import { PRIORITY } from '@/lib/labels.ts';
import { between, dayOf, isDay, monthEnd, monthStart, nice, shift, today, weekStart } from '@/lib/dates.ts';
export const metadata: Metadata = { title: 'Analytics' };

const VIEWS = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' } as const;
type View = keyof typeof VIEWS;
const bounds = (v: View, d: string): [string, string] => v === 'day' ? [d, d] : v === 'week' ? [weekStart(d), shift(weekStart(d), 6)] : v === 'month' ? [monthStart(d), monthEnd(d)] : [`${d.slice(0, 4)}-01-01`, `${d.slice(0, 4)}-12-31`];
const FULL = { day: 'numeric', month: 'long', year: 'numeric' } as const, pct = (a: number, b: number) => b ? Math.round(a / b * 100) : null;
/** The period in words, and its dates when the words alone do not say them. */
function heading(v: View, a: string, b: string, now: string): [string, string] {
  const dates = `${nice(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : a.slice(0, 4) === b.slice(0, 4) ? { day: 'numeric', month: 'long' } : FULL)} to ${nice(b, FULL)}`;
  if (v === 'day') { const near = a === now ? 'Today' : a === shift(now, -1) ? 'Yesterday' : '', long = nice(a, { weekday: 'long', day: 'numeric', month: 'long', ...(a.slice(0, 4) !== now.slice(0, 4) && { year: 'numeric' }) }); return near ? [near, long] : [long, '']; }
  if (v === 'week') return [b >= now && a <= now ? 'This week' : a === shift(weekStart(now), -7) ? 'Last week' : `Week of ${nice(a, { day: 'numeric', month: 'long' })}`, dates];
  return v === 'month' ? [nice(a, { month: 'long', year: 'numeric' }), ''] : [a.slice(0, 4), ''];
}

export default async function Analytics({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), sp = await searchParams, now = today(), v: View = typeof sp.view === 'string' && Object.hasOwn(VIEWS, sp.view) ? sp.view as View : 'week', date = isDay(sp.date) && sp.date <= now ? sp.date : now;
  const [from, full] = bounds(v, date), to = full > now ? now : full, [pf, pt] = bounds(v, shift(from, -1)), [title, dates] = heading(v, from, full, now), name = VIEWS[v].toLowerCase();
  const [r, prev, goals] = await Promise.all([getReport(u.id, from, to), v === 'day' ? null : getReport(u.id, pf, pt), v === 'month' || v === 'year' ? getGoals(u.id) : []]), found = v === 'day' ? [] : findPatterns(r, capacityOf(u.settings));
  const move = (d: string, label: string, icon: 'left' | 'right', off = false) => off ? <span className="icon-btn opacity-30"><Icon name={icon} /></span> : <Link href={`/analytics?view=${v}&date=${d}`} scroll={false} aria-label={label} className="icon-btn"><Icon name={icon} /></Link>;
  return <div className="grid gap-12">
    <header className="grid gap-6"><nav aria-label="Period length" className="seg">{(Object.keys(VIEWS) as View[]).map(k => <Link key={k} href={`/analytics?view=${k}&date=${date}`} scroll={false} aria-current={k === v ? 'page' : undefined}>{VIEWS[k]}</Link>)}</nav>
      <div className="flex items-start justify-between gap-3"><div className="grid gap-2"><h1>{title}</h1>{dates && <p className="text-soft">{dates}</p>}</div>
        <nav aria-label="Move through time" className="-mr-2.5 flex flex-none">{move(shift(from, -1), `Previous ${name}`, 'left')}{move(shift(full, 1), `Next ${name}`, 'right', full >= now)}</nav></div></header>
    {!r.lockedDays ? <><Empty>No plan was locked in this period, so there is nothing to measure. Analytics only show what you recorded.</Empty>{r.distractions.length > 0 && <Section title="Distractions"><Slips r={r} /></Section>}</> : v === 'day' ? <Day r={r} /> : <Period v={v} r={r} prev={prev!} now={now} first={dayOf(new Date(u.created_at))} off={daysOff(u.settings)} />}
    {(v === 'month' || v === 'year') && <GoalProgress goals={goals} from={from} to={to} />}
    {r.lockedDays > 0 && v !== 'day' && <Section title={v === 'year' ? 'What the year shows so far' : 'What to work on'} className="max-w-[760px]">{found.length ? <Findings list={found} /> : <Empty>No clear pattern yet. Patterns need several closed days, because one bad day is not a trend.</Empty>}</Section>}
  </div>;
}

function Day({ r }: { r: Report }) {
  const d = r.days[0], plan = r.tasks.filter(t => !t.late);
  return <>
    {d.closed_at ? <><Result day={d} /><Section title="How the score was calculated" className="max-w-[760px]"><ScoreTable score={d.score as Score} /></Section></> : <div className="grid gap-4"><DayBar tasks={plan} labels height={52} /><DayLine tasks={plan} /><p className="text-soft">This day is still open, so it has no score yet.</p></div>}
    <Section title="By area"><Areas r={r} /></Section>
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2"><Section title="Distractions"><Slips r={r} /></Section><div><Link href={`/missions?date=${d.date}`} className="btn">Open this day</Link></div></div>
  </>;
}

/** Days that could have been planned. Days before the account existed do not count as unplanned. */
const daysIn = (r: Report, first: string) => { const start = [first, r.days[0]?.date ?? first].sort()[0]; return between(start > r.from ? start : r.from, r.to) + 1; };
const kept = (r: Report) => r.settled.filter(t => t.status === 'completed');
function Period({ v, r, prev, now, first, off }: { v: View; r: Report; prev: Report; now: string; first: string; off: number[] }) {
  const done = kept(r), proven = done.filter(t => hasProof(t as any)).length, closed = r.days.filter(d => d.closed_at).length, span = daysIn(r, first), name = VIEWS[v].toLowerCase(), rate = pct(done.length, r.settled.length), before = pct(kept(prev).length, prev.settled.length), o = r.outcomes;
  const months = v === 'year' ? Array.from({ length: 12 }, (_, i) => `${r.from.slice(0, 5)}${String(i + 1).padStart(2, '0')}`) : [], sum = (l: Report['perDay'], k: 'proven' | 'claimed' | 'open') => l.reduce((a, d) => a + d[k], 0), month = (m: string, o: Intl.DateTimeFormatOptions) => nice(m + '-01', o);
  const label = (d: string) => v === 'week' ? nice(d, { weekday: 'short' }) : nice(d, { day: 'numeric' }), title = (d: string) => nice(d, { weekday: 'long', day: 'numeric', month: 'short' });
  const columns: Column[] = v === 'year' ? months.map(m => { const l = r.perDay.filter(d => d.date.startsWith(m)); return { key: m, label: month(m, { month: 'short' }), title: month(m, { month: 'long' }), proven: sum(l, 'proven'), claimed: sum(l, 'claimed'), open: sum(l, 'open'), closed: false, href: `/analytics?view=month&date=${m}-01`, now: now.startsWith(m) }; }) : r.perDay.map(d => ({ key: d.date, label: label(d.date), title: title(d.date), proven: d.proven, claimed: d.claimed, open: d.open, closed: !!d.outcome, href: `/missions?date=${d.date}`, now: d.date === now }));
  const scores = v === 'year' ? months.map(m => { const l = r.perDay.filter(d => d.date.startsWith(m) && d.score != null); return { key: m, label: month(m, { month: 'short' }), title: `${month(m, { month: 'long' })}, ${l.length} ${l.length === 1 ? 'day' : 'days'}`, score: l.length ? Math.round(l.reduce((a, d) => a + d.score!, 0) / l.length) : null, now: now.startsWith(m) }; }) : r.perDay.map(d => ({ key: d.date, label: label(d.date), title: title(d.date), score: d.score, now: d.date === now }));
  const wins = r.tasks.filter(t => t.status === 'completed' && hasProof(t as any)).reverse(), win = (t: Report['tasks'][number]) => <li key={t.id} className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-baseline gap-x-4 py-3"><Block state="verified" seen={t.level === 'independently_verifiable'} className="self-start mt-[3px]" /><Link href={`/evidence?task=${t.id}`} className="font-medium hover:underline">{t.title}</Link><span className="text-sm text-soft">{nice(t.date)}</span></li>;
  const worst = [...r.missed].sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date));
  return <>
    <div className="grid gap-3"><p className="max-w-[26ch] text-3xl leading-[1.12] font-medium [font-stretch:84%]">{closed ? <>{done.length} of {r.settled.length} {r.settled.length === 1 ? 'commitment' : 'commitments'} kept{done.length > 0 && <>, {proven === done.length ? (done.length === 1 ? 'with evidence' : 'all with evidence') : proven ? `${proven} of them with evidence` : 'none with evidence'}</>}.</> : <>{r.committed.length} {r.committed.length === 1 ? 'commitment' : 'commitments'}, and no day closed yet.</>}</p>
      <p className="max-w-[62ch] text-lg text-soft">{closed ? <>That is {rate}%{before != null && (rate === before ? `, the same as the ${name} before` : `, ${rate! > before ? 'up' : 'down'} from ${before}% the ${name} before`)}. </> : 'Commitments count as kept or missed once their day is closed. '}You planned {r.lockedDays} of {span} {span === 1 ? 'day' : 'days'}{closed > 0 && `: ${[[o.victory, 'victory', 'victories'], [o.partial, 'partial', 'partial'], [o.missed, 'missed', 'missed']].filter(x => x[0]).map(([n, a, b]) => `${n} ${n === 1 ? a : b}`).join(', ')}`}. {r.sleep ? `You slept ${r.sleep.avg.toFixed(1)} h on average over ${r.sleep.nights} recorded ${r.sleep.nights === 1 ? 'night' : 'nights'}.` : 'No sleep was recorded.'}</p></div>
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2"><Section title={v === 'year' ? 'Commitments by month' : 'Every commitment'}><div className="mb-5"><Legend missed={v !== 'year'} /></div><Stacks data={columns} single={v !== 'year'} /></Section>
      <Section title={v === 'year' ? 'Average score by month' : 'Score by day'}>{scores.some(s => s.score != null) ? <><Note>{v === 'year' ? 'The average of the closed days in each month.' : 'Days without a closed plan are left blank.'} The dashed line is 70, the least a victory needs.</Note><ScorePlot data={scores} name={v === 'year' ? 'Average score' : 'Score'} /></> : <Empty>Scores appear once a day is reviewed and closed.</Empty>}</Section></div>
    {v === 'year' && <Section className="later" title={`Every day of ${r.from.slice(0, 4)}`}><YearMap c={consistency(r.days.map(d => ({ ...d, total: d.score?.total ?? null })), r.from.slice(0, 4), now, first, off)} table /></Section>}
    <Section className="later" title="By area"><Areas r={r} /></Section>
    <div className="later grid gap-x-16 gap-y-12 lg:grid-cols-2">
      <Section title="Missed commitments">{worst.length ? <><ul className="rows">{worst.slice(0, 8).map(t => <li key={t.id} className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-4 py-3"><Block state="missed" className="mt-[3px]" /><div><p className="font-medium">{t.title}</p><Facts items={[PRIORITY[t.priority], nice(t.date), t.carried > 0 && `Moved ${t.carried} ${t.carried === 1 ? 'time' : 'times'}`]} /></div></li>)}</ul>{worst.length > 8 && <p className="mt-2 text-sm text-soft">The 8 most important of {worst.length}.</p>}</> : <Empty>{closed ? 'None. Every commitment on a closed day was completed.' : 'No day is closed yet.'}</Empty>}</Section>
      <Section title="Distractions"><Slips r={r} /></Section>
      <Section title="What you can show for it">{wins.length ? <><ul className="rows">{wins.slice(0, 8).map(win)}</ul>{wins.length > 8 && <details><summary className="link w-fit py-3 text-soft">Show {wins.length - 8} more</summary><ul className="rows">{wins.slice(8).map(win)}</ul></details>}</> : <Empty>No finished task in this period has evidence yet.</Empty>}</Section>
    </div>
  </>;
}
function GoalProgress({ goals, from, to }: { goals: Awaited<ReturnType<typeof getGoals>>; from: string; to: string }) {
  const metrics = goals.filter(g => g.metric_name && g.status === 'active'), achieved = goals.filter(g => g.status === 'achieved' && g.closed_at && dayOf(new Date(g.closed_at)) >= from && dayOf(new Date(g.closed_at)) <= to), tops = goals.filter(g => g.level === 'year' && g.status === 'active');
  if (!goals.length) return null;
  return <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
    <Section title="Numbers you are moving">{metrics.length ? <div className="grid gap-8">{metrics.map(g => <div key={g.id} className="grid gap-2"><h3>{g.title}</h3><Metric g={g} /></div>)}</div> : <Empty>No goal has a number to track yet.</Empty>}</Section>
    <div className="grid content-start gap-12"><Section title="Verified work behind each goal, all time"><ul className="rows">{tops.map(g => <li key={g.id} className="flex justify-between gap-4 py-3"><Link href={`/goals?goal=${g.id}`} className="hover:underline">{g.title}</Link><span className="flex-none text-soft">{g.proven} {g.proven === 1 ? 'task' : 'tasks'}</span></li>)}</ul></Section>
      <Section title="Goals reached in this period">{achieved.length ? <ul className="rows">{achieved.map(g => <li key={g.id} className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-4 py-3"><Block state="completed" className="mt-[3px]" /><div><p className="font-medium">{g.title}</p><p className="text-sm text-soft">Marked as achieved by you, with {g.proven} verified {g.proven === 1 ? 'task' : 'tasks'} behind it</p></div></li>)}</ul> : <Empty>None yet.</Empty>}</Section></div>
  </div>;
}
