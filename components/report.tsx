import type { Row } from '@/lib/db.ts';
import type { Component, Score } from '@/lib/score.ts';
import { OUTCOME } from '@/lib/labels.ts';

/** The score as area: each part is as wide as it counts, and solid as far as it was earned. What is solid is the score. */
export function ScoreBar({ parts, total, height = 44, reveal }: { parts: Pick<Component, 'key' | 'label' | 'share' | 'score'>[]; total: number; height?: number; reveal?: boolean }) {
  return <div role="img" aria-label={`Score ${total} of 100`} className="flex gap-1.5">{parts.filter(c => c.share > 0).map(c => <div key={c.key} title={`${c.label}: ${Math.round(c.score ?? 0)}% of ${Math.round(c.share)} points`} className="min-w-0 overflow-hidden rounded-[2px] border-[1.75px] border-chalk" style={{ flex: `${c.share} 1 0`, height }}><div className={`h-full bg-chalk transition-[width] duration-700 ease-out motion-reduce:transition-none ${reveal ? 'starting:!w-0' : ''}`} style={{ width: `${c.score ?? 0}%` }} /></div>)}</div>;
}
export function ScoreTable({ score }: { score: Score }) {
  return <table className="table"><caption className="sr-only">How the score was calculated</caption>
    <thead><tr><th>Part</th><th className="n">Earned</th><th className="n">Points</th></tr></thead>
    <tbody>{score.components.map(c => <tr key={c.key}><td><strong className="font-semibold">{c.label}</strong><span className="block text-sm text-soft">{c.detail}</span></td><td className="n">{c.score == null ? <span className="text-soft">Not counted</span> : `${Math.round(c.score)}%`}</td><td className="n">{c.share ? `${c.points.toFixed(1)} of ${Math.round(c.share)}` : ''}</td></tr>)}
      <tr><td className="font-semibold">Total</td><td /><td className="n font-semibold">{score.total} of 100</td></tr></tbody>
  </table>;
}
/** The result of a closed day, and why. */
export function Result({ day, reveal }: { day: Row; reveal?: boolean }) {
  const s = day.score as Score;
  return <section className="grid gap-5"><p className="flex flex-wrap items-baseline gap-x-5 gap-y-1"><span className="text-5xl font-semibold [font-stretch:84%]">{OUTCOME[s.outcome]}</span><span className="text-xl text-soft">{s.total} of 100</span></p>
    <ScoreBar parts={s.components} total={s.total} reveal={reveal} />
    <div className="grid max-w-[68ch] gap-1.5"><ul className="grid gap-1">{s.reasons.map(x => <li key={x}>{x}</li>)}</ul>
      {day.auto_closed && <p className="text-soft">You did not review this day, so it was closed as it stood.</p>}{day.difficult && <p className="text-soft">You marked this as a difficult day. The score is not adjusted for it, but the coach takes it into account.</p>}</div></section>;
}
export const Answers = ({ review: r }: { review: Row }) => <dl className="grid gap-4">{([['Biggest achievement', r.achievement], ['What distracted you', r.distracted], ['What stopped the unfinished work', r.unfinished], ['What changes the next day', r.change]] as const).filter(x => x[1]).map(([q, a]) => <div key={q}><dt className="text-sm text-soft">{q}</dt><dd className="whitespace-pre-line">{a}</dd></div>)}</dl>;
