import { MetricChart } from './charts.tsx';
import { nice } from '@/lib/dates.ts';
import type { Row } from '@/lib/db.ts';
export function Metric({ g }: { g: Row }) {
  const pct = Math.round(g.progress * 100);
  return <div className="grid max-w-[520px] gap-2 py-1">
    <p>{g.metric_name}: <strong className="text-xl">{g.current}</strong> <span className="text-muted">now, from {g.metric_start}, target {g.metric_target}</span></p>
    <div role="img" aria-label={`${pct}% of the way`} className="flex items-center gap-3"><div className="h-2.5 flex-1 overflow-hidden rounded-[4px] border border-claim"><div className="h-full bg-ink" style={{ width: `${pct}%` }} /></div><span className="text-sm text-muted">{pct}%</span></div>
    {g.updates.length > 0 ? <><p className="text-sm text-muted">Last updated {nice(g.updates.at(-1).date)}{g.updates.at(-1).note && `: ${g.updates.at(-1).note}`}</p>{g.updates.length > 1 && <MetricChart name={g.metric_name} target={g.metric_target} start={g.metric_start} points={g.updates.map((x: Row) => ({ date: x.date, value: x.value, note: x.note }))} />}</> : <p className="text-sm text-muted">Not updated yet.</p>}
  </div>;
}
