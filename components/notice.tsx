'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
/** A short message. What is said before the part that shows messages has arrived waits for it. */
export type Notice = { text: string; bad?: boolean; undo?: () => void };
const load = () => import('./toaster.tsx'), View = dynamic(() => load().then(m => m.ToasterView).catch(() => () => null), { ssr: false });
let show: ((n: Notice) => void) | null = null, wake = () => {}; const waiting: Notice[] = [];
export const say = (n: Notice) => { if (show) show(n); else { waiting.push(n); wake(); } };
/** Only the latest step can be undone, so there is never a second Undo that means something else. */
export const toast = (text: string, undo?: () => void) => say({ text, undo });
const ready = (f: typeof show) => { show = f; if (f) waiting.splice(0).forEach(f); };
export function Toaster() {
  const [on, setOn] = useState(false);
  useEffect(() => { wake = () => setOn(true); if (waiting.length) setOn(true); const t = setTimeout(() => setOn(true), 3000); return () => { clearTimeout(t); wake = () => {}; }; }, []);
  return on ? <View ready={ready} /> : null;
}
