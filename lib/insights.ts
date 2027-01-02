// Pattern findings calculated directly from the records. Each needs a minimum amount of data and states the numbers it rests on.
import type { Report } from './queries.ts';
import { CATEGORIES, hasProof, type Category } from './score.ts';
import { mins } from './dates.ts';
/** The answers of the night review to what stopped a task, and what helps against each. */
export const REASONS: Record<string, string> = {
  'Ran out of time': 'Plan one task less, and do the main one before anything else.', 'Too tired': 'Put the main task into your freshest hours, and go to bed on time.', 'Harder than planned': 'Cut it to a first step that takes 30 minutes.',
  'Something came up': 'Leave one free hour in every plan.', Forgot: 'Give each task a start time.', 'Did not feel like it': 'Do five minutes of it. After that you may stop.',
};
export type Finding = { kind: 'problem' | 'strength'; title: string; fact: string; advice: string };

export function findPatterns(r: Report, capacity: number): Finding[] {
  const out: Finding[] = [], add = (kind: Finding['kind'], title: string, fact: string, advice: string) => out.push({ kind, title, fact, advice });
  const closed = r.days.filter(d => d.closed_at), dates = new Set(closed.map(d => d.date)), tasks = r.committed.filter(t => dates.has(t.date));
  const isDone = (t: any) => t.status === 'completed', vital = tasks.filter(t => t.priority < 2), vDone = vital.filter(isDone).length;
  if (closed.length >= 3 && vital.length >= 6 && vDone / vital.length < 0.6) add('problem', 'You plan more than you finish', `Over ${closed.length} closed days you committed to ${vital.length} critical and important tasks and completed ${vDone}.`, `You finish about ${Math.max(1, Math.round(vDone / closed.length))} important tasks a day. Plan that many tomorrow.`);
  if (closed.length >= 5 && vital.length >= 5 && vDone / vital.length >= 0.8) add('strength', 'Your commitments are holding', `You completed ${vDone} of ${vital.length} critical and important tasks over ${closed.length} closed days.`, 'Keep the load where it is before adding more.');
  const study = tasks.filter(t => t.category === 'academics' && isDone(t)), sMin = study.reduce((a, t) => a + t.minutes, 0), sProof = study.filter(t => hasProof(t as any)).length;
  if (sMin >= 120 && study.length >= 3 && sProof / study.length < 0.5) add('problem', 'Study time without proof of practice', `${mins(sMin)} recorded on completed academic tasks, but only ${sProof} of ${study.length} have evidence.`, 'Hours do not move a rank. End each session with solved questions and a photo of them.');
  const biz = tasks.filter(t => t.category === 'business'), bDone = biz.filter(isDone).length;
  if (biz.length >= 3 && bDone / biz.length < 0.5) add('problem', 'Business work keeps slipping', `${biz.length} business tasks were committed and ${bDone} completed.`, 'Plan one business task a day that produces something a customer can see.');
  const need = tasks.filter(t => isDone(t) && !t.self_report_ok), bare = need.filter(t => !hasProof(t as any)).length;
  if (need.length >= 4 && bare / need.length > 0.5) add('problem', 'Most completions are claims', `${bare} of ${need.length} completed tasks that needed evidence have none.`, 'Attach evidence at the moment you finish, before you start the next task.');
  if (need.length >= 5 && bare / need.length <= 0.2) add('strength', 'You back up your claims', `${need.length - bare} of ${need.length} completed tasks that needed evidence have it.`, 'Keep adding it right when you finish, before the next task.');
  const open = tasks.filter(t => !isDone(t) && t.obstacles), why = Object.keys(REASONS).map(k => [k, open.filter(t => t.obstacles.includes(k)).length] as const).sort((a, b) => b[1] - a[1])[0];
  if (why[1] >= 3 && why[1] / open.length >= 0.4) add('problem', `What stops you most often: ${why[0].charAt(0).toLowerCase() + why[0].slice(1)}`, `You gave this reason for ${why[1]} of ${open.length} unfinished tasks.`, REASONS[why[0]]);
  const moved = r.tasks.filter(t => t.carried >= 2).sort((a, b) => b.carried - a.carried)[0];
  if (moved) add('problem', 'One task keeps moving', `“${moved.title}” has been pushed forward ${moved.carried} times.`, 'Cut it to a first step you can finish in 30 minutes, or let it go on purpose.');
  const timed = tasks.filter(t => isDone(t) && t.minutes >= 1), ratios = timed.map(t => t.minutes / t.est_minutes).sort((a, b) => a - b), mid = ratios[Math.floor(ratios.length / 2)];
  if (ratios.length >= 4 && (mid > 1.4 || mid < 0.6)) add('problem', mid > 1 ? 'Tasks take longer than you expect' : 'You overestimate your tasks', `Across ${ratios.length} timed tasks, the typical one took ${Math.round(mid * 100)}% of its estimate.`, mid > 1 ? `Multiply your estimates by about ${mid.toFixed(1)} when planning.` : 'Set tighter estimates, and check whether the work went deep enough.');
  const heavy = closed.filter(d => tasks.filter(t => t.date === d.date).reduce((a, t) => a + t.est_minutes, 0) > capacity).length;
  if (heavy >= 2 && heavy / closed.length >= 0.15) add('problem', 'Plans exceed your own limit', `${heavy} of ${closed.length} closed days were planned above your limit of ${mins(capacity)}.`, 'Cut the lowest priority task until the plan fits.');
  const top = r.topDistractions[0], total = r.topDistractions.reduce((a, d) => a + d.minutes, 0);
  if (top && (top.times >= 2 || top.minutes >= 120)) {
    const by = new Map<string, number>(); for (const d of r.distractions) if (d.avoided_category) by.set(d.avoided_category, (by.get(d.avoided_category) ?? 0) + 1);
    const av = [...by].sort((a, b) => b[1] - a[1])[0];
    add('problem', `Biggest logged distraction: ${top.what}`, `Logged ${top.times === 1 ? 'once' : top.times + ' times'} for about ${mins(top.minutes)}, out of ${mins(total)} of logged distraction.${av ? ` The work avoided was most often ${CATEGORIES[av[0] as Category].toLowerCase()}.` : ''}`, 'Plan it as entertainment with a set time after your critical task, so it is a choice.');
  }
  // The night review asks for this with one tap, so it is known even if nothing was ever logged.
  const nights = closed.filter(d => d.review?.distracted), pulls = new Map<string, number>(); for (const d of nights) for (const p of new Set<string>(d.review.distracted.split(/\s*,\s*/))) if (p && !/^(nothing|none|no)$/i.test(p)) pulls.set(p, (pulls.get(p) ?? 0) + 1);
  const pull = [...pulls].sort((a, b) => b[1] - a[1])[0]; if (pull && pull[1] >= 3 && pull[1] / nights.length >= 0.4 && top?.what.toLowerCase() !== pull[0].toLowerCase()) add('problem', `What pulls you away most often: ${pull[0]}`, `You named it in ${pull[1]} of ${nights.length} reviews.`, 'Put it out of reach before the main task starts, for example in another room.');
  if (r.sleep && r.sleep.nights >= 3 && +r.sleep.avg.toFixed(1) < 7) add('problem', 'You are short on sleep', `Average of ${r.sleep.avg.toFixed(1)} h over ${r.sleep.nights} recorded nights.`, 'Fix this before adding work. Set a time to stop, and plan less that day.');
  const auto = closed.filter(d => d.auto_closed).length;
  if (auto >= 2 && auto / closed.length >= 0.15) add('problem', 'Days are ending without a review', `${auto} of ${closed.length} closed days were closed automatically because you did not review them.`, 'The review takes a few minutes. Do it before your evening screen time.');
  const hard = closed.filter(d => d.difficult).length;
  if (hard >= 2 && hard / closed.length >= 0.1) add('problem', 'Several difficult days', `You marked ${hard} days as difficult in this period.`, 'Plan one critical task and basic health tasks tomorrow. Rebuild from there instead of catching up in one push.');
  return out;
}

/** Compares a draft plan with what the last closed days actually produced. Silent until there are three of them. */
export function challengePlan(plan: { priority: number; est_minutes: number }[], r: Report): string[] {
  const closed = r.days.filter(d => d.closed_at), last = closed.at(-1), out: string[] = [];
  if (last && (last.difficult || last.outcome === 'missed')) out.push(`Your last closed day was ${last.difficult ? 'a difficult one' : 'missed'}. Rebuild with one critical task you are sure to finish, plus sleep and the basics. Do not try to catch up in one day.`);
  if (closed.length < 3) return out;
  const dates = new Set(closed.map(d => d.date)), per = (n: number) => n / closed.length;
  const vital = plan.filter(t => t.priority < 2).length, usual = per(r.settled.filter(t => t.priority < 2 && t.status === 'completed').length);
  if (vital > Math.ceil(usual)) out.push(`This plan has ${vital} critical and important tasks. Over your last ${closed.length} closed days you finished about ${usual.toFixed(1)} a day.`);
  const planned = plan.reduce((a, t) => a + t.est_minutes, 0), worked = per(r.tasks.filter(t => dates.has(t.date)).reduce((a, t) => a + t.minutes, 0));
  if (worked >= 30 && planned > worked * 1.5) out.push(`You planned ${mins(planned)} of work. On those days you recorded about ${mins(worked)} a day.`);
  return out;
}
