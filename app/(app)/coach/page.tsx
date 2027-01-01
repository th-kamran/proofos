import type { Metadata } from 'next';
import Link from 'next/link';
import { AskCoach } from './ask.tsx';
import { Findings } from '@/components/insight.tsx';
import { Block, Empty, Head, Section } from '@/components/ui.tsx';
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
    <Head title="Accountability Coach">It only sees what you record in ProofOS. It cannot see your phone, your screen or the contents of your photos.</Head>
    {last && (last.difficult || last.outcome === 'missed') && <section className="grid max-w-[760px] gap-3 rounded-xl bg-raise p-5 sm:p-7"><h2>Recover, then rebuild</h2><p>{nice(last.date, { weekday: 'long', day: 'numeric', month: 'long' })} was {last.difficult ? 'a difficult day' : 'missed'}. That is one day of data, not a verdict on you.</p><ul className="grid gap-1.5">{['Plan one P0 task that you can finish in an hour or less.', 'Add sleep and one basic health task. Leave the rest out.', 'Do not try to win back the lost hours tonight.'].map(x => <li key={x} className="grid grid-cols-[14px_minmax(0,1fr)] gap-x-3"><Block state="planned" size={16} className="mt-1" />{x}</li>)}</ul></section>}
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
      <Section title="What keeps going wrong"><p className="text-soft">Calculated from your last 28 days, without AI.</p>{problems.length ? <Findings list={problems} /> : <Empty action={closed.length < 3 && <Link href="/missions" className="btn btn-sm">Go to today</Link>}>{closed.length < 3 ? `Patterns need at least three closed days. You have ${closed.length}.` : 'Nothing stands out in this period.'}</Empty>}</Section>
      <Section title="What is working">{strengths.length ? <Findings list={strengths} /> : <Empty>{closed.length < 5 ? `This needs at least five closed days. You have ${closed.length}.` : 'Nothing has held up long enough to call a strength yet.'}</Empty>}</Section>
    </div>
    <Section title="Ask the AI coach">{coachReady() ? <AskCoach /> : <div className="grid max-w-[62ch] gap-3"><p>The AI coach is not connected. Everything above works without it. To get written reviews and answers to your own questions, add an Anthropic API key to this app as <code className="rounded bg-sink px-1.5 py-0.5">ANTHROPIC_API_KEY</code> and restart it. The README explains where. Usage is billed to your Anthropic account.</p><p className="text-soft">When you use it, the records of the period you ask about are sent to Anthropic: tasks, notes, reviews, sleep, distractions, your active goals, and the description and first lines of evidence. Photos, files and goal boards are never sent.</p></div>}</Section>
    {reports.length > 0 && <Section title="Past reviews" className="max-w-[760px]"><div className="rows">{reports.map((x, i) => <Review key={x.id} x={x} open={i === 0} />)}</div></Section>}
  </div>;
}
const KIND = { daily: 'Daily review', weekly: 'Weekly review', monthly: 'Monthly review', question: 'Your question' } as const;
function Review({ x, open }: { x: Row; open: boolean }) {
  const o = x.output as CoachOutput, list = (title: string, items: React.ReactNode[], hint?: string) => items.length > 0 && <div><h3 className="text-lg font-semibold">{title}</h3>{hint && <p className="text-sm text-soft">{hint}</p>}<ul className="mt-1.5 grid gap-2.5">{items.map((c, i) => <li key={i}>{c}</li>)}</ul></div>;
  return <details open={open} className="py-4"><summary className="py-1 font-semibold">{KIND[x.kind as keyof typeof KIND]}{x.question && `: ${x.question}`} <span className="font-normal text-soft">{nice(dayOf(new Date(x.created_at)))} at {clock(x.created_at)}</span></summary>
    <div className="mt-5 grid max-w-[70ch] gap-7"><p className="text-2xl leading-snug">{o.verdict}</p>
      {list('What to change', o.changes.map(c => <><strong className="font-semibold">{c.action}</strong><span className="block text-soft">{c.why}</span></>))}
      {list('Facts from your records', o.facts.map(f => <>{f.statement}<span className="block text-sm text-soft">Source: {f.source}</span></>))}
      {list('Assumptions', o.assumptions, 'The coach inferred these. Your records do not prove them.')}
      {list('Real achievements', o.achievements.map(a => <span className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-3"><Block state="verified" className="mt-0.5" />{a}</span>))}
      {o.challenge && <div><h3 className="text-lg font-semibold">A question for you</h3><p className="mt-1.5">{o.challenge}</p></div>}
      <p className="text-sm text-soft">Written by {x.model} about {nice(x.period_start)} to {nice(x.period_end)}. AI can misread records, so check anything important against the source.</p></div></details>;
}
