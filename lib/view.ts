import type { Row } from './db.ts';
import type { Category, EvidenceLevel } from './score.ts';
import { LEVEL_NAME } from './labels.ts';
import { LEVELS } from './ops.ts';

export type TaskView = { id: string; date: string; title: string; done_definition: string; category: Category; priority: number; est_minutes: number; scheduled_time: string | null; cue: string; goal_id: string | null; goal: string | null; is_main: boolean; self_report_ok: boolean; late: boolean; carried: number; status: string; level: EvidenceLevel; evidence_count: number; minutes: number; running_since: unknown; timer_forgotten: boolean; notes: string; obstacles: string; repeats: number; back: boolean; revisit_id: string | null;
  /** Done on this device without a connection, and not on the server yet. */
  waiting?: boolean };
export type GoalOption = { id: string; label: string; category: Category };
export type Proof = { id: string; task_id: string; code: string; kind: string; description: string; status: string; file_id: string | null; url: string | null };
export const goalPath = (g: Row) => [...g.chain, g.title].join(', then ');
/** Only the fields the browser needs. */
export const taskView = (t: Row, goals: Row[]): TaskView => {
  const g = goals.find(g => g.id === t.goal_id);
  return { id: t.id, date: t.date, title: t.title, done_definition: t.done_definition, category: t.category, priority: t.priority, est_minutes: t.est_minutes, scheduled_time: t.scheduled_time, cue: t.cue, goal_id: t.goal_id, goal: g?.title ?? null, is_main: t.is_main, self_report_ok: t.self_report_ok, late: t.late, carried: t.carried, status: t.status, level: t.level, evidence_count: t.evidence_count, minutes: t.minutes, running_since: t.running_since, timer_forgotten: t.timer_forgotten, notes: t.notes, obstacles: t.obstacles, repeats: t.repeats, back: t.back, revisit_id: t.revisit_id };
};
/** Closest goals first, because a day's task should serve this week before it serves the year. */
export const goalOptions = (goals: Row[]): GoalOption[] => goals.filter(g => g.status === 'active').sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))
  .map(g => ({ id: g.id, category: g.category, label: `${LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]}: ${g.title}` }));
