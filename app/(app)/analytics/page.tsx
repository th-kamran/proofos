import type { Metadata } from 'next';
import Link from 'next/link';
import { CommitChart, ScoreChart } from '@/components/charts.tsx';
import { Findings, TimeByArea, YearMap } from '@/components/insight.tsx';
import { DayReport, Promises } from '@/components/report.tsx';
import { Cat, Empty, Legend, Mark, Section } from '@/components/ui.tsx';
import { requireUser } from '@/lib/session.ts';
import { getGoals, getReport, type Report } from '@/lib/queries.ts';
import { findPatterns } from '@/lib/insights.ts';
import { capacityOf } from '@/lib/ops.ts';
import { hasProof } from '@/lib/score.ts';
import { PRIORITY } from '@/lib/labels.ts';
import { between, dayOf, isDay, mins, monthEnd, monthStart, nice, shift, today, weekStart } from '@/lib/dates.ts';
import { Metric } from '@/components/metric.tsx';
export const metadata: Metadata = { title: 'Analytics' };

const VIEWS = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' } as const;
type View = keyof typeof VIEWS;
const bounds = (v: View, d: string): [string, string] => v === 'day' ? [d, d] : v === 'week' ? [weekStart(d), shift(weekStart(d), 6)] : v === 'month' ? [monthStart(d), monthEnd(d)] : [`${d.slice(0, 4)}-01-01`, `${d.slice(0, 4)}-12-31`];
const FULL = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const heading = (v: View, a: string, b: string) => v === 'day' ? nice(a, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : v === 'week' ? `${nice(a, a.slice(0, 4) === b.slice(0, 4) ? undefined : FULL)} to ${nice(b, FULL)}` : v === 'month' ? nice(a, { month: 'long', year: 'numeric' }) : a.slice(0, 4);
const pct = (a: number, b: number) => b ? Math.round(a / b * 100) : null;

export default async function Analytics({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), sp = await searchParams, now = today(), v: View = typeof sp.view === 'string' && Object.hasOwn(VIEWS, sp.view) ? sp.view as View : 'week', date = isDay(sp.date) && sp.date <= now ? sp.date : now;
  const [from, full] = bounds(v, date), to = full > now ? now : full, [pf, pt] = bounds(v, shift(from, -1));
  const [r, prev, goals] = await Promise.all([getReport(u.id, from, to), v === 'day' ? null : getReport(u.id, pf, pt), v === 'month' || v === 'year' ? getGoals(u.id) : []]);
  return <div className="grid gap-10">
    <header className="grid gap-4"><h1>Analytics</h1>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><nav aria-label="Period length" className="seg">{(Object.keys(VIEWS) as View[]).map(k => <Link key={k} href={`/analytics?view=${k}&date=${date}`} aria-current={k === v ? 'page' : undefined}>{VIEWS[k]}</Link>)}</nav>
        <nav aria-label="Move through time" className="flex gap-2"><Link className="btn" href={`/analytics?view=${v}&date=${shift(from, -1)}`}>Previous</Link>{full < now && <Link className="btn" href={`/analytics?view=${v}&date=${shift(full, 1)}`}>Next</Link>}</nav></div>
      <h2>{heading(v, from, full)}</h2></header>
    {!r.lockedDays ? <><Empty>No plan was locked in this period, so there is nothing to measure. Analytics only show what you recorded.</Empty>{r.distractions.length > 0 && <Distractions r={r} />}</> : v === 'day' ? <Day r={r} /> : <Period v={v} r={r} prev={prev!} now={now} first={dayOf(new Date(u.created_at))} />}
    {v === 'month' || v === 'year' ? <GoalProgress goals={goals} from={from} to={to} /> : null}
    {r.lockedDays > 0 && v !== 'day' && <Section title={v === 'year' ? 'What the year shows so far' : 'What to work on'}>{(l => l.length ? <Findings list={l} /> : <Empty>No clear pattern yet. Patterns need several closed days, because one bad day is not a trend.</Empty>)(findPatterns(r, capacityOf(u.settings)))}</Section>}
  </div>;
}

function Day({ r }: { r: Report }) {
  const d = r.days[0], main = r.tasks.find(t => t.is_main);
  return <>
    {d.closed_at ? <DayReport day={d} tasks={r.tasks} /> : <><p>This day is still open. {main && <>The main mission is {main.title}, {main.status === 'completed' ? 'completed' : 'not completed yet'}.</>}</p><Section title="Promises and proof"><Promises tasks={r.tasks} closed={false} /></Section></>}
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2"><Section title="Time by area"><TimeByArea cats={r.cats} /></Section><Distractions r={r} /></div>
  </>;
}

/** Days that could have been planned. Days before the account existed do not count as unplanned. */
const daysIn = (r: Report, first: string) => { const start = [first, r.days[0]?.date ?? first].sort()[0]; return between(start > r.from ? start : r.from, r.to) + 1; };
const kept = (r: Report) => r.settled.filter(t => t.status === 'completed');
function Period({ v, r, prev, now, first }: { v: View; r: Report; prev: Report; now: string; first: string }) {
  const done = kept(r), proven = done.filter(t => hasProof(t as any)), closed = r.days.filter(d => d.closed_at).length, span = daysIn(r, first), name = VIEWS[v].toLowerCase(), had = prev.settled.length > 0, pDone = kept(prev);
  const figures: [string, string, string, string][] = [
    ['Commitments kept', closed ? `${pct(done.length, r.settled.length)}%` : 'None', closed ? `${done.length} of ${r.settled.length} on closed days` : 'No day is closed yet', had ? `${pct(pDone.length, prev.settled.length)}%` : ''],
    ['Backed by evidence', done.length ? `${pct(proven.length, done.length)}%` : 'None', `${proven.length} of ${done.length} completed`, pDone.length ? `${pct(pDone.filter(t => hasProof(t as any)).length, pDone.length)}%` : ''],
    ['Days planned', `${r.lockedDays}`, r.to === now && v !== 'day' && r.to < bounds(v, r.to)[1] ? `of ${span} ${span === 1 ? 'day' : 'days'} so far` : `of ${span} ${span === 1 ? 'day' : 'days'}`, prev.lockedDays ? `${prev.lockedDays} of ${daysIn(prev, first)}` : ''],
    ['Victories', `${r.outcomes.victory}`, `${r.outcomes.partial} partial, ${r.outcomes.missed} missed`, had ? `${prev.outcomes.victory}` : ''],
  ];
  const months = v === 'year' ? Array.from({ length: +r.to.slice(5, 7) }, (_, i) => `${r.from.slice(0, 5)}${String(i + 1).padStart(2, '0')}`) : [], sum = (l: Report['perDay'], k: 'proven' | 'claimed' | 'open') => l.reduce((a, d) => a + d[k], 0);
  const label = (d: string) => v === 'week' ? nice(d, { weekday: 'short' }) : nice(d, { day: 'numeric' }), title = (d: string) => nice(d, { weekday: 'long', day: 'numeric', month: 'short' });
  const commits = v === 'year' ? months.map(m => { const l = r.perDay.filter(d => d.date.startsWith(m)); return { key: m, label: nice(m + '-01', { month: 'short' }), title: nice(m + '-01', { month: 'long' }), proven: sum(l, 'proven'), claimed: sum(l, 'claimed'), open: sum(l, 'open') }; }) : r.perDay.map(d => ({ key: d.date, label: label(d.date), title: title(d.date), proven: d.proven, claimed: d.claimed, open: d.open }));
  const scores = v === 'year' ? months.map(m => { const l = r.perDay.filter(d => d.date.startsWith(m) && d.score != null); return { key: m, label: nice(m + '-01', { month: 'short' }), title: `${nice(m + '-01', { month: 'long' })}, ${l.length} days`, score: l.length ? Math.round(l.reduce((a, d) => a + d.score!, 0) / l.length) : null }; }) : r.perDay.map(d => ({ key: d.date, label: label(d.date), title: title(d.date), score: d.score }));
  const wins = r.tasks.filter(t => t.status === 'completed' && hasProof(t as any)).reverse(), win = (t: Report['tasks'][number]) => <li key={t.id} className="grid grid-cols-[4.5rem_22px_minmax(0,1fr)] gap-x-3 py-2.5"><span className="text-muted">{nice(t.date)}</span><Mark state="verified" /><p>{t.title}{t.is_main && <span className="block text-sm text-muted">Main mission</span>}</p></li>;
  return <>
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">{figures.map(([l, big, small, was]) => <div key={l} className="grid content-start"><dt className="text-muted">{l}</dt><dd className="text-3xl font-semibold">{big}</dd><dd className="text-sm text-muted">{small}</dd>{was && <dd className="text-sm text-muted">{was} the {name} before</dd>}</div>)}</dl>
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2"><Section title={v === 'year' ? 'Commitments by month' : 'Commitments by day'}><div className="mb-3"><Legend /></div><CommitChart data={commits} /></Section>
      <Section title={v === 'year' ? 'Average score by month' : 'Score by day'}>{scores.some(s => s.score != null) ? <><p className="mb-3 text-sm text-muted">{v === 'year' ? 'Average of the closed days in each month.' : 'Days without a closed plan are left blank.'} The dashed line is 70, the lowest score a victory needs.</p><ScoreChart data={scores} note={v === 'year' ? 'Average score' : 'Score'} /></> : <Empty>Scores appear once a day is reviewed and closed.</Empty>}</Section></div>
    {v !== 'week' && v === 'year' && <Section title={`Every day of ${r.from.slice(0, 4)}`}><YearMap year={r.from.slice(0, 4)} days={r.perDay} now={now} /></Section>}
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <Section title="Consistency by area"><div className="overflow-x-auto"><table className="table"><thead><tr><th>Area</th><th className="n">Done</th><th className="n">Verified</th><th className="n">Active days</th></tr></thead><tbody>{r.cats.map(c => <tr key={c.key}><td><Cat c={c.key} /></td>{c.planned ? <><td className="n">{c.done} of {c.planned}</td><td className="n">{c.proven}</td><td className="n">{c.days} of {r.lockedDays}</td></> : <td className="n text-muted" colSpan={3}>Nothing planned</td>}</tr>)}</tbody></table></div><p className="mt-3 text-sm text-muted">{r.sleep ? `Sleep: ${r.sleep.avg.toFixed(1)} h on average over ${r.sleep.nights} recorded ${r.sleep.nights === 1 ? 'night' : 'nights'}.` : 'No sleep was recorded.'}</p></Section>
      <Section title="Time by area"><TimeByArea cats={r.cats} /></Section>
      <Section title="Missed commitments">{r.missed.length ? <><p className="text-muted">{r.missed.length} on closed days.</p><ul className="rows">{[...r.missed].sort((a, b) => a.priority - b.priority || b.date.localeCompare(a.date)).slice(0, 8).map(t => <li key={t.id} className="flex gap-3 py-2.5"><Mark state="missed" /><p>{t.title}<span className="flex flex-wrap gap-x-4 text-sm text-muted"><span>{PRIORITY[t.priority]}</span><span>{nice(t.date)}</span>{t.carried > 0 && <span>Moved {t.carried} {t.carried === 1 ? 'time' : 'times'}</span>}</span></p></li>)}</ul>{r.missed.length > 8 && <p className="text-sm text-muted">The 8 most important are shown.</p>}</> : <Empty>{closed ? 'None. Every commitment on a closed day was completed.' : 'No day is closed yet.'}</Empty>}</Section>
      <Distractions r={r} />
    </div>
    <Section title="Evidence-backed achievements">{wins.length ? <><ul className="rows">{wins.slice(0, 10).map(win)}</ul>{wins.length > 10 && <details><summary className="link w-fit py-3">Show {wins.length - 10} more</summary><ul className="rows">{wins.slice(10).map(win)}</ul></details>}</> : <Empty>No completed task in this period has evidence yet.</Empty>}</Section>
  </>;
}
function Distractions({ r }: { r: Report }) {
  const fun = r.distractions.filter(d => d.kind === 'entertainment'), inTime = fun.filter(d => d.minutes <= d.planned_minutes).length, total = r.topDistractions.reduce((a, d) => a + d.minutes, 0);
  return <Section title="Distractions">{r.topDistractions.length ? <><p className="text-muted">About {mins(total)} in total, by your own estimates.</p><ul className="rows">{r.topDistractions.slice(0, 6).map(d => <li key={d.what} className="flex justify-between gap-4 py-2.5"><span>{d.what}</span><span className="text-right text-muted">{d.times === 1 ? 'Once' : `${d.times} times`}, {mins(d.minutes)}</span></li>)}</ul></> : <Empty>None logged in this period.</Empty>}
    {fun.length > 0 && <p className="mt-3 text-muted">Planned breaks: {fun.length}, of which {inTime} stayed within the time you set.</p>}</Section>;
}
function GoalProgress({ goals, from, to }: { goals: Awaited<ReturnType<typeof getGoals>>; from: string; to: string }) {
  const metrics = goals.filter(g => g.metric_name && g.status === 'active'), achieved = goals.filter(g => g.status === 'achieved' && g.closed_at && dayOf(new Date(g.closed_at)) >= from && dayOf(new Date(g.closed_at)) <= to), tops = goals.filter(g => g.level === 'year' && g.status === 'active');
  if (!goals.length) return null;
  return <Section title="Goal progress"><div className="grid gap-x-14 gap-y-8 lg:grid-cols-2">
    <div className="grid content-start gap-6">{metrics.length ? metrics.map(g => <div key={g.id}><h3>{g.title}</h3><Metric g={g} /></div>) : <Empty>No goal has a number to track yet.</Empty>}</div>
    <div className="grid content-start gap-6"><div><h3>Work behind each yearly goal, all time</h3><ul className="rows">{tops.map(g => <li key={g.id} className="flex justify-between gap-4 py-2.5"><span>{g.title}</span><span className="flex-none text-muted">{g.proven} verified</span></li>)}</ul></div>
      <div><h3>Milestones reached in this period</h3>{achieved.length ? <ul>{achieved.map(g => <li key={g.id} className="flex gap-3 py-2"><Mark state="verified" /><p>{g.title}<span className="block text-sm text-muted">Marked as achieved by you, with {g.proven} verified {g.proven === 1 ? 'task' : 'tasks'} behind it</span></p></li>)}</ul> : <p className="text-muted">None yet.</p>}</div></div>
  </div></Section>;
}
