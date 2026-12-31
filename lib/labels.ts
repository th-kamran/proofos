import { hasProof, type EvidenceLevel } from './score.ts';
export const STATUS = { self_reported: 'Self-reported', attached: 'Evidence attached', independently_verifiable: 'Independently verifiable' } as const;
export const KINDS = { image: 'Photo', document: 'Document', link: 'Link', text: 'Written work', manual: 'Manual record' } as const;
export const PRIORITY = ['P0 Critical', 'P1 Important', 'P2 Optional'] as const;
export const OUTCOME = { victory: 'Victory', partial: 'Partial victory', missed: 'Missed' } as const;
export const LEVEL_NAME = { year: 'Year', quarter: 'Quarter', month: 'Month', week: 'Week' } as const;

export type State = 'planned' | 'running' | 'completed' | 'verified' | 'missed';
type T = { status: string; level: EvidenceLevel; self_report_ok: boolean; running_since?: unknown };
export const stateOf = (t: T, closed = false): State => t.status === 'completed' ? (hasProof(t) ? 'verified' : 'completed') : closed ? 'missed' : t.running_since ? 'running' : 'planned';
export function stateText(t: T, closed = false) {
  const s = stateOf(t, closed);
  if (s === 'verified') return t.level === 'independently_verifiable' ? 'Verified: public link that anyone can open' : 'Verified: evidence attached';
  if (s === 'completed') return t.self_report_ok ? 'Completed: self-reported, as agreed' : t.level === 'self_reported' ? 'Completed: only your own record' : 'Completed: claimed, no evidence';
  return { planned: 'Planned', running: 'In progress', missed: 'Not done' }[s];
}
