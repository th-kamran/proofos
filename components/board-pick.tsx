'use client';
import { useRouter } from 'next/navigation';
import { Block } from './ui.tsx';
import { BOARD_COOKIE, BOARDS, type Board } from '@/lib/labels.ts';
/** Changes the colours at once, then remembers them for this device. */
export function useBoard() {
  const router = useRouter();
  return (b: Board) => { document.documentElement.dataset.board = b; document.querySelector('meta[name=theme-color]')?.setAttribute('content', BOARDS[b].color); document.cookie = `${BOARD_COOKIE}=${b}; path=/; max-age=31536000; samesite=lax`; router.refresh(); };
}
export function BoardPick({ board }: { board: Board }) {
  const paint = useBoard();
  return <div role="radiogroup" aria-label="Board" className="grid grid-cols-3 gap-2.5 sm:gap-4">{(Object.keys(BOARDS) as Board[]).map(b => <button key={b} type="button" role="radio" aria-checked={b === board} onClick={() => paint(b)} className="grid gap-2.5 text-left">
    <span data-board={b} className={`grid grid-cols-3 content-center gap-1.5 rounded-lg border-2 bg-board px-3 py-7 sm:px-5 ${b === board ? 'border-chalk' : 'border-line'}`}>{(['planned', 'completed', 'verified'] as const).map(s => <Block key={s} state={s} size={0} className="h-8" />)}</span>
    <span className={b === board ? 'font-semibold' : 'text-soft'}>{BOARDS[b].name}</span></button>)}</div>;
}
