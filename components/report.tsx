import { Mark } from './ui.tsx';
import type { Row } from '@/lib/db.ts';
import type { Score } from '@/lib/score.ts';
import { hasProof } from '@/lib/score.ts';
import { OUTCOME, PRIORITY, stateOf, stateText } from '@/lib/labels.ts';
import { mins } from '@/lib/dates.ts';

export function ScoreTable({ score }: { score: Score }) {
  return <table className="table"><caption className="sr-only">How the score was calculated</caption>
    <thead><tr><th>Part</th><th className="n">Result</th><th className="n">Weight</th><th className="n">Points</th></tr></thead>
    <tbody>{score.components.map(c => <tr key={c.key}><td><strong className="font-medium">{c.label}</strong><span className="block text-sm text-muted">{c.detail}</span></td><td className="n">{c.score == null ? 'None' : Math.round(c.score) + '%'}</td><td className="n">{Math.round(c.share)}%</td><td className="n">{c.points.toFixed(1)}</td></tr>)}
      <tr><td className="font-semibold">Total</td><td /><td className="n">100%</td><td className="n font-semibold">{score.total}</td></tr></tbody>
  </table>;
}
export function Promises({ tasks, closed }: { tasks: Row[]; closed: boolean }) {
  const main = tasks.filter(t => !t.late), late = tasks.filter(t => t.late), done = main.filter(t => t.status === 'completed'), proven = done.filter(t => hasProof(t as any));
  const list = (ts: Row[]) => <ul className="rows">{ts.map(t => <li key={t.id} className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3 py-3"><Mark state={stateOf(t as any, closed)} /><div><p className="font-medium">{t.title}</p><p className="text-sm text-muted">{PRIORITY[t.priority]}. {stateText(t as any, closed)}.{t.minutes >= 1 && ` ${mins(t.minutes)} recorded, ${mins(t.est_minutes)} planned.`}</p></div></li>)}</ul>;
  return <><dl className="mb-3 grid grid-cols-3 gap-4">{[['Promised', main.length], ['Claimed done', done.length], ['Backed by evidence', proven.length]].map(([l, n]) => <div key={l} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{l}</dt><dd className="text-3xl font-semibold">{n}</dd></div>)}</dl>
    {list(main)}{late.length > 0 && <><h3 className="mt-6">Added after the plan was locked</h3><p className="text-sm text-muted">Recorded, but not part of the score.</p>{list(late)}</>}</>;
}
export function DayReport({ day, tasks }: { day: Row; tasks: Row[] }) {
  const s = day.score as Score, r = day.review as Row | null;
  return <div className="grid gap-10">
    <div className="grid gap-3"><p className="flex flex-wrap items-baseline gap-x-4 text-4xl font-semibold [font-stretch:112%]">{OUTCOME[s.outcome]}<span className="text-xl font-medium text-muted">{s.total} of 100</span></p>
      <ul className="grid gap-1 text-muted">{s.reasons.map(x => <li key={x}>{x}</li>)}</ul>
      {day.auto_closed && <p className="text-muted">You did not review this day, so it was closed as it stood.</p>}{day.difficult && <p className="text-muted">You marked this as a difficult day. The score is not adjusted for it, but the coach takes it into account.</p>}</div>
    <div className="grid gap-10 lg:grid-cols-2"><section><h2 className="mb-3">Promises and proof</h2><Promises tasks={tasks} closed /></section><section><h2 className="mb-3">How the score was calculated</h2><ScoreTable score={s} /></section></div>
    {r && <section><h2 className="mb-3">Your review</h2><dl className="grid gap-4 sm:grid-cols-2">{([['Biggest achievement', r.achievement], ['What distracted you', r.distracted], ['What stopped the unfinished work', r.unfinished], ['What changes tomorrow', r.change]] as const).filter(x => x[1]).map(([q, a]) => <div key={q}><dt className="text-sm text-muted">{q}</dt><dd className="whitespace-pre-line">{a}</dd></div>)}</dl></section>}
  </div>;
}
