import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Promises, ScoreTable } from '@/components/report.tsx';
import { Section } from '@/components/ui.tsx';
import { CloseDay } from './close.tsx';
import { requireUser } from '@/lib/session.ts';
import { getDay, getReport } from '@/lib/queries.ts';
import { weightsOf } from '@/lib/ops.ts';
import { isDay, mins, nice, shift, today } from '@/lib/dates.ts';
import { computeScore, hasProof, type ScoreTask } from '@/lib/score.ts';
import { OUTCOME } from '@/lib/labels.ts';
export const metadata: Metadata = { title: 'Night review' };

export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const u = await requireUser(), now = today(), ask = (await searchParams).date, date = isDay(ask) ? ask : now;
  const { day, tasks } = await getDay(u.id, date);
  if (day.closed_at || !day.committed_at || date > now || date < shift(now, -1)) redirect(`/missions?date=${date}`);
  const slips = (await getReport(u.id, date, date)).distractions, score = computeScore(tasks as unknown as ScoreTask[], null, weightsOf(u.settings));
  const plan = tasks.filter(t => !t.late), left = plan.filter(t => t.status !== 'completed').length, bare = plan.filter(t => t.status === 'completed' && !t.self_report_ok && !hasProof(t as any)).length;
  return <div className="grid gap-10">
    <header className="grid gap-3"><h1>Review {date === now ? 'today' : 'yesterday'}</h1><p className="text-muted">{nice(date, { weekday: 'long', day: 'numeric', month: 'long' })}. First what the record shows, then what you have to say about it.</p></header>
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <Section title="What the record shows"><Promises tasks={tasks} closed={false} />{(bare > 0 || left > 0) && <p className="mt-4">{bare > 0 && `${bare} ${bare === 1 ? 'claim has' : 'claims have'} no evidence yet. `}<Link href={`/missions?date=${date}`} className="link">Go back and update it</Link> before you close, because nothing can change afterwards.</p>}
        {slips.length > 0 && <div className="mt-6"><h3>Logged distractions and breaks</h3><ul className="text-muted">{slips.map(d => <li key={d.id}>{d.what}, {mins(d.minutes)}{d.kind === 'entertainment' ? `, planned ${mins(d.planned_minutes)}` : ''}</li>)}</ul></div>}</Section>
      <Section title={`Score so far: ${score.total}`}><p className="mb-2 text-muted">Closed as it stands, this day counts as: {OUTCOME[score.outcome].toLowerCase()}. Sleep is added when you fill in the review.</p><ScoreTable score={score} /></Section>
    </div>
    <Section title="Your answers" className="max-w-[640px]"><CloseDay date={date} left={left} sleep={date === now ? 'Hours slept last night' : `Hours slept the night before ${nice(date, { weekday: 'long' })}`} /></Section>
  </div>;
}
