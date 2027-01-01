import { MetricPlot } from './charts.tsx';
import { Block } from './ui.tsx';
import { nice } from '@/lib/dates.ts';
import type { Row } from '@/lib/db.ts';
/** A goal's number. It is shaded like a claim, because you enter it yourself. */
export function Metric({ g, plot = true }: { g: Row; plot?: boolean }) {
  const last = g.updates.at(-1), pct = Math.round(g.progress * 100);
  return <div className="grid gap-2.5"><p><span className="text-soft">{g.metric_name}</span> <strong className="text-2xl font-semibold [font-stretch:84%]">{g.current}</strong> <span className="text-soft">from {g.metric_start}, target {g.metric_target}</span></p>
    <div role="img" aria-label={`${pct}% of the way`}><Block state="running" size={0} fill={g.progress} className="h-[18px]" /></div>
    <p className="text-sm text-soft">{last ? `${pct}% of the way. Last updated ${nice(last.date)}${last.note ? `: ${last.note}` : ''}` : 'Not updated yet.'}</p>
    {plot && g.updates.length > 1 && <div className="mt-3"><MetricPlot name={g.metric_name} target={g.metric_target} start={g.metric_start} points={g.updates.map((x: Row) => ({ date: x.date, value: x.value, note: x.note }))} /></div>}</div>;
}
