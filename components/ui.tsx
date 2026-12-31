import type { ReactNode } from 'react';
import { CATEGORIES, PRIORITY_WEIGHT, type Category } from '@/lib/score.ts';
import { stateOf, stateText, type State } from '@/lib/labels.ts';
import type { Row } from '@/lib/db.ts';

const DOT: Record<Category, string> = { academics: 'bg-academics', business: 'bg-business', health: 'bg-health', discipline: 'bg-discipline' };
export const Cat = ({ c }: { c: Category }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><i className={`size-2.5 rounded-full ${DOT[c]}`} />{CATEGORIES[c]}</span>;

export function Mark({ state, size = 22 }: { state: State; size?: number }) {
  const ring = <circle cx="12" cy="12" r="9.500" fill="none" stroke="var(--color-claim)" strokeWidth="2" />;
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="flex-none">
    {state === 'verified' ? <><circle cx="12" cy="12" r="10.500" fill="var(--color-ink)" /><path d="M7.400 12.400l3.100 3.100 6-6.600" fill="none" stroke="var(--color-bg)" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></>
      : state === 'completed' ? <>{ring}<path d="M12 2.500a9.500 9.500 0 0 0 0 19z" fill="var(--color-claim)" /></>
      : state === 'running' ? <><circle cx="12" cy="12" r="9.500" fill="none" stroke="var(--color-ink)" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="var(--color-ink)" /></>
      : state === 'missed' ? <>{ring}<path d="M8.500 8.500l7 7M15.500 8.500l-7 7" stroke="var(--color-claim)" strokeWidth="2" strokeLinecap="round" /></>
      : ring}
  </svg>;
}
const FILL: Record<State, string> = { verified: 'bg-ink', completed: 'bg-claim', running: 'border-2 border-ink', planned: 'border border-claim', missed: 'border border-open' };
/** The day as one bar. A block is as wide as the task counts in the score. */
export function Strip({ tasks, closed = false }: { tasks: Row[]; closed?: boolean }) {
  const done = tasks.filter(t => t.status === 'completed').length, proven = tasks.filter(t => stateOf(t as any) === 'verified').length;
  return <div role="img" aria-label={`${done} of ${tasks.length} commitments done, ${proven} verified`} className="flex h-5 gap-1">
    {tasks.map(t => <span key={t.id} title={`${t.title}. ${stateText(t as any, closed)}`} className={`rounded-[4px] ${FILL[stateOf(t as any, closed)]}`} style={{ flex: `${PRIORITY_WEIGHT[t.priority]} 1 0` }} />)}
  </div>;
}
export const Section = ({ title, aside, children, id, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; id?: string; className?: string }) =>
  <section id={id} className={`scroll-mt-6 ${className}`}><div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2"><h2>{title}</h2>{aside}</div>{children}</section>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="max-w-[60ch] text-muted">{children}</p>;
/** Verified, claimed and open work as one bar. */
export const Bar3 = ({ proven, claimed, open, label }: { proven: number; claimed: number; open: number; label: string }) =>
  <div role="img" aria-label={label} className="flex h-2.5 gap-0.5">{([[proven, 'bg-ink'], [claimed, 'bg-claim'], [open, 'border border-claim']] as const).map(([n, c]) => n > 0 && <span key={c} className={`rounded-[3px] ${c}`} style={{ flex: `${n} 1 0` }} />)}</div>;
export const Legend = () => <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">{(['verified', 'completed', 'planned'] as const).map(s => <li key={s} className="inline-flex items-center gap-1.5"><Mark state={s} size={16} />{{ verified: 'Verified with evidence', completed: 'Claimed only', planned: 'Not done' }[s]}</li>)}</ul>;
