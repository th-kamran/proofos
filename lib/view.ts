import type { Row } from './db.ts';
import type { TaskView, GoalOption } from '../components/tasks.tsx';
import { LEVEL_NAME } from './labels.ts';
import { LEVELS } from './ops.ts';

export const goalPath = (g: Row) => [...g.chain, g.title].join(' > ');
/** Only the fields the browser needs. */
export const taskView = (t: Row, goals: Row[]): TaskView => {
  const g = goals.find(g => g.id === t.goal_id);
  return { id: t.id, title: t.title, done_definition: t.done_definition, category: t.category, priority: t.priority, est_minutes: t.est_minutes, scheduled_time: t.scheduled_time, goal_id: t.goal_id, goal: g ? goalPath(g) : null, is_main: t.is_main, self_report_ok: t.self_report_ok, late: t.late, carried: t.carried, status: t.status, level: t.level, evidence_count: t.evidence_count, minutes: t.minutes, running_since: t.running_since, timer_forgotten: t.timer_forgotten, notes: t.notes, obstacles: t.obstacles };
};
/** Closest goals first, because a day's task should serve this week before it serves the year. */
export const goalOptions = (goals: Row[]): GoalOption[] => goals.filter(g => g.status === 'active').sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))
  .map(g => ({ id: g.id, category: g.category, label: `${LEVEL_NAME[g.level as keyof typeof LEVEL_NAME]}: ${g.title}` }));
