'use client';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
/** One small note for a whole chart, which follows the part that is pointed at or touched. Parts carry their text in data-tip, with the first line in bold. */
export function Tips({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [tip, setTip] = useState<{ text: string[]; x: number; y: number } | null>(null);
  const at = (e: PointerEvent) => { const el = (e.target as Element).closest<HTMLElement>('[data-tip]'); if (!el) return setTip(null); const a = el.getBoundingClientRect(), b = box.current!.getBoundingClientRect(), half = Math.min(120, b.width / 2); setTip({ text: el.dataset.tip!.split('\n'), x: Math.max(half, Math.min(b.width - half, a.left + a.width / 2 - b.left)), y: Math.max(0, a.top - b.top) }); };
  return <div ref={box} className="relative" onPointerOver={at} onPointerDown={at} onPointerLeave={() => setTip(null)}>{children}{tip && <div aria-hidden="true" className="tip pointer-events-none absolute w-max -translate-x-1/2 -translate-y-full" style={{ left: tip.x, top: tip.y - 8 }}><strong className="block">{tip.text[0]}</strong>{tip.text.slice(1).map(t => <span key={t} className="block">{t}</span>)}</div>}</div>;
}
