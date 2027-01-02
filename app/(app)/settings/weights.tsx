'use client';
import { useState } from 'react';
import { DEFAULT_WEIGHTS, WEIGHT_LABELS, type Weights } from '@/lib/score.ts';
import { mins } from '@/lib/dates.ts';
const KEYS = Object.keys(DEFAULT_WEIGHTS) as (keyof Weights)[];
/** What the score is made of. The bar shows the same widths that the result of a day uses. */
export function WeightSliders({ weights }: { weights: Weights }) {
  const [v, set] = useState(weights), sum = KEYS.reduce((a, k) => a + v[k], 0) || 1, share = (k: keyof Weights) => Math.round(v[k] / sum * 100), changed = KEYS.some(k => v[k] !== DEFAULT_WEIGHTS[k]);
  return <div className="grid gap-5"><div aria-hidden="true" className="flex gap-1.5">{KEYS.filter(k => v[k] > 0).map(k => <span key={k} className="grid h-12 min-w-0 place-items-center overflow-hidden rounded-[2px] border-[1.75px] border-chalk text-sm font-semibold" style={{ flex: `${v[k]} 1 0` }}>{share(k) >= 6 ? `${share(k)}%` : ''}</span>)}</div>
    <div className="grid gap-x-10 gap-y-1 sm:grid-cols-2">{KEYS.map(k => <label key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-1.5"><span className="font-medium">{WEIGHT_LABELS[k]}</span><output aria-hidden="true" className="text-soft">{share(k)}%</output><input name={k} type="range" aria-valuetext={`${share(k)}% of the score`} className="slider col-span-2" min={k === 'priority' ? 5 : 0} max={100} step={5} value={v[k]} onChange={e => set({ ...v, [k]: +e.target.value })} /></label>)}</div>
    {changed && <button type="button" className="btn btn-sm btn-text -ml-2.5 justify-self-start" onClick={() => set(DEFAULT_WEIGHTS)}>Back to the standard mix</button>}</div>;
}
export function Capacity({ value }: { value: number }) {
  const [v, set] = useState(value);
  return <div className="grid gap-2"><div className="flex items-baseline justify-between gap-4"><label htmlFor="capacity" className="font-medium">Most work you plan in one day</label><output htmlFor="capacity" className="text-xl font-semibold">{mins(v)}</output></div><input id="capacity" name="capacity" type="range" aria-valuetext={mins(v)} aria-describedby="capacity-hint" className="slider" min={30} max={960} step={15} value={v} onChange={e => set(+e.target.value)} /><span id="capacity-hint" className="hint">The plan warns you when it goes over this. Leave room for college, meals and eight hours of sleep.</span></div>;
}
