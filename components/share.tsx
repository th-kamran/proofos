'use client';
import { Icon } from './icons.tsx';
import { Dialog } from './overlay.tsx';
import { Studio } from './panels.tsx';
import type { Board } from '@/lib/labels.ts';
import type { Pictures } from '@/lib/share.ts';
export const Share = ({ pictures, board, className = 'btn btn-sm' }: { pictures: Pictures; board: Board; className?: string }) => <Dialog label={<><Icon name="share" size={18} />Share</>} title="Share a picture" className={className}>{() => <Studio pictures={pictures} board={board} />}</Dialog>;
