'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { GoalDialog, type Level } from './goals.tsx';
import { Icon } from './icons.tsx';
import { Ask } from './overlay.tsx';

export type PlanGoal = { id: string; title: string; done: string; due: string; due_date: string; level: Level; closed: boolean };
export type PlanStep = { id: string; title: string; note: string };
export type SaveState = keyof typeof SAVE;
const SAVE = {
  loading: '', new: 'Nothing saved yet', view: 'This goal is closed, so its plan is view only', saving: 'Saving…', saved: 'Saved',
  retry: 'Not saved yet. Trying again', signedout: 'Not saved. Sign in again in another tab and it will save', toobig: 'Not saved. The board is too large, so remove some of the drawing', refused: 'Not saved. This goal was closed or removed',
};
const Waiting = () => <p role="status" className="grid h-full place-content-center text-soft">Opening the board</p>;
const Board = dynamic(() => import('./board.tsx'), { ssr: false, loading: Waiting });

export function PlanScreen({ goal, steps, now }: { goal: PlanGoal; steps: PlanStep[]; now: string }) {
  const [state, tell] = useState<SaveState>('loading'), [ask, setAsk] = useState(false), save = useRef(async () => true), router = useRouter(), home = `/goals?goal=${goal.id}`;
  const leave = async () => { if (await save.current()) router.push(home); else setAsk(true); }, failed = !['loading', 'new', 'view', 'saving', 'saved'].includes(state);
  return <main className="fixed inset-0 flex flex-col bg-board pt-[env(safe-area-inset-top,0px)]">
    <header className="flex items-center gap-1 border-b border-line py-1.5 pr-2 pl-1 sm:gap-2 sm:pr-4 sm:pl-2">
      <Link href={home} className="icon-btn" aria-label="Back to Goals" onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); leave(); }}><Icon name="left" /></Link>
      <div className="min-w-0 flex-1"><h1 className="truncate !text-base !leading-snug !font-semibold ![font-stretch:100%]">{goal.title}</h1><p role="status" className={`min-h-5 text-sm leading-5 ${failed ? 'text-bad' : 'truncate text-soft'}`}>{SAVE[state]}</p></div>
      {!goal.closed && goal.level !== 'week' && <GoalDialog parent={{ id: goal.id, level: goal.level, title: goal.title, due_date: goal.due_date }} now={now} label="Add a step" className="btn btn-sm" />}
    </header>
    <div className="relative min-h-0 flex-1"><Board goal={goal} steps={steps} save={save} tell={useCallback((s: SaveState) => tell(s), [])} /></div>
    <Ask open={ask} close={() => setAsk(false)} question="Your last changes are not saved yet"><p className="text-soft">The board keeps trying. If you leave now, those changes are lost.</p><div className="flex flex-wrap gap-2"><button type="button" className="btn btn-now" onClick={() => setAsk(false)}>Stay on the board</button><button type="button" className="btn" onClick={() => router.push(home)}>Leave anyway</button></div></Ask>
  </main>;
}
