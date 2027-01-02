// The Daily Victory Score. Pure and explainable: every number it returns comes with the sentence that explains it.
export const CATEGORIES = { academics: 'Academics', business: 'Business', health: 'Health', discipline: 'Discipline' } as const;
export type Category = keyof typeof CATEGORIES;
export type EvidenceLevel = 'none' | 'self_reported' | 'attached' | 'independently_verifiable';
export const DEFAULT_WEIGHTS = { priority: 35, academics: 20, business: 15, maintenance: 10, evidence: 15, planning: 5 };
export type Weights = typeof DEFAULT_WEIGHTS;
export const WEIGHT_LABELS: Record<keyof Weights, string> = { priority: 'Priority tasks', academics: 'Academic execution', business: 'Business execution', maintenance: 'Health and discipline', evidence: 'Evidence quality', planning: 'Planning accuracy' };
export type ScoreTask = { title: string; priority: number; category: Category; is_main: boolean; self_report_ok: boolean; late: boolean; status: string; level: EvidenceLevel; est_minutes: number; minutes: number };
export type Component = { key: keyof Weights; label: string; weight: number; share: number; score: number | null; points: number; detail: string };
export type Outcome = 'victory' | 'partial' | 'missed';
export type Score = { total: number; outcome: Outcome; reasons: string[]; components: Component[] };

export const PRIORITY_WEIGHT = [6, 3, 1]; // one critical task outweighs five optional ones
export const hasProof = (t: Pick<ScoreTask, 'level'>) => t.level === 'attached' || t.level === 'independently_verifiable';
/** Unfinished 0. Claimed without evidence 0.5. Evidence attached, or a task where self-report was agreed in the plan, 1. */
export const credit = (t: ScoreTask) => t.status !== 'completed' ? 0 : hasProof(t) || t.self_report_ok ? 1 : 0.5;

export function computeScore(all: ScoreTask[], sleep: number | null, weights: Weights): Score {
  const tasks = all.filter(t => !t.late), done = tasks.filter(t => t.status === 'completed');
  const weigh = (ts: ScoreTask[], extra: [number, number][] = []) => {
    const parts: [number, number][] = [...ts.map(t => [PRIORITY_WEIGHT[t.priority], credit(t)] as [number, number]), ...extra];
    const w = parts.reduce((a, p) => a + p[0], 0);
    return w ? parts.reduce((a, p) => a + p[0] * p[1], 0) / w * 100 : null;
  };
  const count = (ts: ScoreTask[]) => { const d = ts.filter(t => t.status === 'completed'); return `${d.length} of ${ts.length} done, ${d.filter(t => hasProof(t) || t.self_report_ok).length} at full credit`; };
  const cat = (c: Category[]) => tasks.filter(t => c.includes(t.category));
  const need = done.filter(t => !t.self_report_ok);
  const timed = done.filter(t => t.minutes >= 1);
  const upkeep = cat(['health', 'discipline']);
  const raw: [keyof Weights, number | null, string][] = [
    ['priority', weigh(tasks), `${count(tasks)}. Critical counts 6, important 3, optional 1.`],
    ['academics', weigh(cat(['academics'])), cat(['academics']).length ? count(cat(['academics'])) + '.' : 'No academic tasks planned, so its weight moves to the others.'],
    ['business', weigh(cat(['business'])), cat(['business']).length ? count(cat(['business'])) + '.' : 'No business tasks planned, so its weight moves to the others.'],
    ['maintenance', weigh(upkeep, sleep == null ? [] : [[3, sleep >= 7 ? 1 : sleep >= 6 ? 0.5 : 0]]), [upkeep.length ? count(upkeep) + '.' : '', sleep == null ? 'Sleep not recorded.' : `Slept ${sleep} h (7 h or more earns full credit, under 6 h earns none).`].join(' ').trim()],
    ['evidence', done.length ? (need.length ? need.reduce((a, t) => a + (hasProof(t) ? 100 : t.level === 'self_reported' ? 40 : 0), 0) / need.length : null) : 0, !done.length ? 'Nothing completed, so there is nothing to prove.' : need.length ? `${need.filter(hasProof).length} of ${need.length} completed tasks that need evidence have it.` : 'Every completed task was agreed as self-report.'],
    ['planning', timed.length ? timed.reduce((a, t) => a + Math.max(0, 1 - Math.abs(t.minutes - t.est_minutes) / t.est_minutes), 0) / timed.length * 100 : null, timed.length ? `Estimated against actual time on ${timed.length} timed ${timed.length === 1 ? 'task' : 'tasks'}.` : 'No completed task was timed, so its weight moves to the others.'],
  ];
  const live = raw.filter(r => r[1] != null).reduce((a, r) => a + weights[r[0]], 0);
  const components = raw.map(([key, score, detail]) => {
    const share = score == null || !live ? 0 : weights[key] / live * 100;
    return { key, label: WEIGHT_LABELS[key], weight: weights[key], share, score, points: share * (score ?? 0) / 100, detail };
  });
  const total = Math.round(components.reduce((a, c) => a + c.points, 0));
  const vital = tasks.filter(t => t.is_main || t.priority === 0), open = [...vital.filter(t => credit(t) < 1), ...tasks.filter(t => t.priority === 1 && !t.is_main && t.status !== 'completed')];
  const priority = components[0].score ?? 0;
  const reasons: string[] = [];
  let outcome: Outcome;
  if (vital.length && !open.length && total >= 70) { outcome = 'victory'; reasons.push('The main task and every critical task are done with the evidence they needed, and no important task was left undone.'); }
  else {
    for (const t of open) reasons.push(t.status === 'completed' ? `“${t.title}” is claimed but has no evidence.` : `“${t.title}” was not completed.`);
    if (!open.length) reasons.push(`Important work is done, but the score of ${total} is under the 70 a victory needs.`);
    outcome = priority >= 30 ? 'partial' : 'missed';
    reasons.push(outcome === 'partial' ? `Priority work reached ${Math.round(priority)}%, which counts as meaningful progress.` : `Priority work reached ${Math.round(priority)}%, under the 30% that counts as meaningful progress.`);
  }
  return { total, outcome, reasons, components };
}
