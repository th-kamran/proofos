'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { GoalDialog, type Level } from './goals.tsx';
import type { Category } from '@/lib/score.ts';

export type PlanGoal = { id: string; title: string; done: string; due: string; due_date: string; level: Level; category: Category; closed: boolean };
export type PlanStep = { id: string; title: string; note: string };
export type SaveState = keyof typeof SAVE;
const SAVE = {
  loading: '', new: 'Nothing saved yet', view: 'This goal is closed, so its plan is view only', saving: 'Saving', saved: 'Saved',
  retry: 'Not saved yet. Trying again', signedout: 'Not saved. Sign in again in another tab and it will save', toobig: 'Not saved. The board is too large, so remove some of the drawing', refused: 'Not saved. This goal was closed or removed',
};
const Waiting = () => <p role="status" className="grid h-full place-content-center text-muted">Opening the board</p>;
const Board = dynamic(() => import('./board.tsx'), { ssr: false, loading: Waiting });

export function PlanScreen({ goal, steps, now }: { goal: PlanGoal; steps: PlanStep[]; now: string }) {
  const [state, tell] = useState<SaveState>('loading'), save = useRef(async () => true), router = useRouter(), home = `/goals#${goal.id}`;
  const leave = async () => { if (await save.current() || confirm('Your last changes are not saved yet. Leave anyway?')) router.push(home); };
  const failed = !['loading', 'new', 'view', 'saving', 'saved'].includes(state);
  return <main className="fixed inset-0 flex flex-col bg-bg">
    <header className="flex items-center gap-1 border-b border-line py-1.5 pr-2 sm:gap-3 sm:pr-4 sm:pl-2">
      <Link href={home} className="btn btn-text" onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); leave(); }}>Goals</Link>
      <div className="min-w-0 flex-1"><h1 className="truncate text-base leading-snug font-semibold [font-stretch:100%]">{goal.title}</h1><p role="status" className={`min-h-5 text-sm leading-5 ${failed ? 'text-bad' : 'truncate text-muted'}`}>{SAVE[state]}</p></div>
      {!goal.closed && goal.level !== 'week' && <GoalDialog parent={{ id: goal.id, level: goal.level, title: goal.title, due_date: goal.due_date }} now={now} label="Add a step" />}
    </header>
    <div className="relative min-h-0 flex-1"><Board goal={goal} steps={steps} save={save} tell={useCallback((s: SaveState) => tell(s), [])} /></div>
  </main>;
}
