import type { Metadata } from 'next';
import { AskCoach } from './ask.tsx';
import { Findings } from '@/components/insight.tsx';
import { Empty, Mark, Section } from '@/components/ui.tsx';
import { requireUser } from '@/lib/session.ts';
import { getReport } from '@/lib/queries.ts';
import { findPatterns } from '@/lib/insights.ts';
import { coachReady, type CoachOutput } from '@/lib/coach.ts';
import { capacityOf } from '@/lib/ops.ts';
import { clock, dayOf, nice, shift, today } from '@/lib/dates.ts';
import { q, type Row } from '@/lib/db.ts';
export const metadata: Metadata = { title: 'Accountability Coach' };
export const maxDuration = 240;

export default async function Coach() {
  const u = await requireUser(), now = today();
  const [r, reports] = await Promise.all([getReport(u.id, shift(now, -27), now), q('select * from coach_reports where user_id = $1 order by created_at desc limit 12', [u.id])]);
  const found = findPatterns(r, capacityOf(u.settings)), problems = found.filter(f => f.kind === 'problem'), strengths = found.filter(f => f.kind === 'strength'), closed = r.days.filter(d => d.closed_at), last = closed.at(-1);
  return <div className="grid gap-12">
    <header className="grid gap-3"><h1>Accountability Coach</h1><p className="max-w-[62ch] text-muted">It only sees what you record in ProofOS. It cannot see your phone, your screen or the contents of your photos.</p></header>
    {last && (last.difficult || last.outcome === 'missed') && <section className="panel grid max-w-[720px] gap-2"><h2>Recover, then rebuild</h2><p>{nice(last.date, { weekday: 'long', day: 'numeric', month: 'long' })} was {last.difficult ? 'a difficult day' : 'missed'}. That is one day of data, not a verdict on you.</p><ul className="list-disc pl-5"><li>Plan one P0 task that you can finish in an hour or less.</li><li>Add sleep and one basic health task. Leave the rest out.</li><li>Do not try to win back the lost hours tonight.</li></ul></section>}
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <Section title="Recurring problems"><p className="text-muted">Calculated from your last 28 days, without AI.</p>{problems.length ? <Findings list={problems} /> : <Empty>{closed.length < 3 ? `Patterns need at least three closed days. You have ${closed.length}.` : 'Nothing recurring stands out in this period.'}</Empty>}</Section>
      <Section title="What is working">{strengths.length ? <Findings list={strengths} /> : <Empty>{closed.length < 5 ? 'This needs at least five closed days.' : 'Nothing has held up long enough to call a strength yet.'}</Empty>}</Section>
    </div>
    <Section title="Ask the AI coach">{coachReady() ? <AskCoach /> : <div className="panel grid max-w-[720px] gap-3"><h3>The AI coach is not connected</h3><p>Everything above works without it. To get written reviews and answers to your own questions, add an Anthropic API key to this app as <code className="rounded bg-bg px-1.5 py-0.5">ANTHROPIC_API_KEY</code> and restart it. The README explains where. Usage is billed to your Anthropic account.</p><p className="text-muted">When you use it, the records of the period you ask about are sent to Anthropic: tasks, notes, reviews, sleep, distractions, your active goals, and the description and first lines of evidence. Photos, files and goal boards are never sent.</p></div>}</Section>
    {reports.length > 0 && <Section title="Past reviews"><div className="rows">{reports.map((x, i) => <Review key={x.id} x={x} open={i === 0} />)}</div></Section>}
  </div>;
}
const KIND = { daily: 'Daily review', weekly: 'Weekly review', monthly: 'Monthly review', question: 'Your question' } as const;
function Review({ x, open }: { x: Row; open: boolean }) {
  const o = x.output as CoachOutput, list = (title: string, items: React.ReactNode[], hint?: string) => items.length > 0 && <div><h3>{title}</h3>{hint && <p className="text-sm text-muted">{hint}</p>}<ul className="mt-1 grid gap-2">{items.map((c, i) => <li key={i}>{c}</li>)}</ul></div>;
  return <details open={open} className="py-4"><summary className="py-1 font-semibold">{KIND[x.kind as keyof typeof KIND]}{x.question && `: ${x.question}`} <span className="font-normal text-muted">{nice(dayOf(new Date(x.created_at)))} at {clock(x.created_at)}</span></summary>
    <div className="mt-4 grid max-w-[75ch] gap-6"><p className="text-xl leading-snug">{o.verdict}</p>
      {list('What to change', o.changes.map(c => <><strong className="font-semibold">{c.action}</strong><span className="block text-muted">{c.why}</span></>))}
      {list('Facts from your records', o.facts.map(f => <>{f.statement}<span className="block text-sm text-muted">Source: {f.source}</span></>))}
      {list('Assumptions', o.assumptions, 'The coach inferred these. Your records do not prove them.')}
      {list('Real achievements', o.achievements.map(a => <span className="flex gap-3"><Mark state="verified" />{a}</span>))}
      {o.challenge && <div><h3>A question for you</h3><p>{o.challenge}</p></div>}
      <p className="text-sm text-muted">Written by {x.model} about {nice(x.period_start)} to {nice(x.period_end)}. AI can misread records, so check anything important against the source.</p></div></details>;
}
