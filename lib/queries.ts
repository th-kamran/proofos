import { q, type Row } from './db.ts';
import { dayTasks, REMOVABLE, TASKS } from './ops.ts';
import { range, shift, today } from './dates.ts';
import { CATEGORIES, hasProof, type Category } from './score.ts';

export const getDay = async (uid: string, date: string) => {
  const [[day], tasks] = await Promise.all([q('select * from days where user_id = $1 and date = $2', [uid, date]), dayTasks(uid, date)]);
  return { day: (day ?? { date, outcomes: [], commitments: '' }) as Row, tasks };
};
/** What was attached to the tasks of one day. */
export const dayProofs = (uid: string, date: string) => q('select e.id, e.task_id, e.code, e.kind, e.description, e.status, e.file_id, e.url from evidence e join tasks t on t.user_id = e.user_id and t.id = e.task_id where e.user_id = $1 and t.date = $2 order by e.submitted_at', [uid, date]);
/** When the timer ran for the tasks of one day. Minutes added by hand have no time of day, so they are not part of this. */
/** What the timer recorded on a day. A start that was taken back within a minute is not worth a line. */
export const dayEntries = (uid: string, date: string) => q(`select x.id, x.task_id, t.title, t.status, x.started_at, coalesce(x.ended_at, now()) as ended_at, x.ended_at is null as running from time_entries x join tasks t on t.user_id = x.user_id and t.id = x.task_id
  where x.user_id = $1 and t.date = $2 and x.manual_minutes is null and not x.auto_stopped and (x.ended_at is null or x.ended_at - x.started_at >= interval '1 minute') order by x.started_at`, [uid, date]);
/** Every day on record, oldest first, with only what the year map and the streak need. */
export const allDays = (uid: string) => q("select date, committed_at, outcome, auto_closed, rest, (score->>'total')::int as total from days where user_id = $1 order by date", [uid]);
/** One week of days for moving around: which were planned, locked and closed. */
export const weekDays = (uid: string, from: string, to: string) => q('select d.date, d.committed_at, d.closed_at, d.outcome, d.rest, (select count(*)::int from tasks t where t.user_id = d.user_id and t.date = d.date and t.drop_reason is null) as tasks from days d where d.user_id = $1 and d.date between $2 and $3', [uid, from, to]);
/** The few things every page needs: today's tasks, open goals to link to, and distractions that were named before. */
export async function getShell(uid: string, date: string) {
  const [{ day, tasks }, goals, slips] = await Promise.all([getDay(uid, date), q(`select id, level, title, category, status from goals where user_id = $1 and status = 'active'`, [uid]), q(`select min(what) as what from distractions where user_id = $1 and kind = 'distraction' group by lower(what) order by count(*) desc, max(date) desc limit 12`, [uid])]);
  return { day, tasks, goals, known: slips.map(s => s.what as string) };
}
/** For the command menu: tasks, goals and evidence that contain the words. */
export async function findAnything(uid: string, words: string) {
  const like = `%${words.slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`;
  const [tasks, goals, evidence] = await Promise.all([
    q(`select id, title, date, status from (select distinct on (lower(title)) id, title, date, status from tasks where user_id = $1 and drop_reason is null and (title ilike $2 or done_definition ilike $2) order by lower(title), date desc) x order by date desc limit 6`, [uid, like]),
    q(`select id, title, level from goals where user_id = $1 and status = 'active' and title ilike $2 order by due_date limit 4`, [uid, like]),
    q(`select id, code, description, date from evidence where user_id = $1 and (code ilike $2 or description ilike $2) order by date desc limit 6`, [uid, like]),
  ]);
  return { tasks, goals, evidence };
}
export const getSlips = (uid: string, date: string) => q(`select x.id, x.kind, x.what, x.minutes, x.planned_minutes, x.why, t.title as avoided, ${REMOVABLE} as removable from distractions x left join tasks t on t.user_id = x.user_id and t.id = x.avoided_task_id where x.user_id = $1 and x.date = $2 order by x.created_at`, [uid, date]);
/** What was left open. Work of a day that is still going on is not left over yet. */
export const unfinished = (uid: string, before: string) => q(`select t.id, t.date, t.title, t.priority, t.category, t.carried from tasks t
  where t.user_id = $1 and t.date < $2 and t.date >= $3 and t.status = 'planned' and t.drop_reason is null and not t.self_report_ok
    and (t.date < $4 or exists (select 1 from days d where d.user_id = t.user_id and d.date = t.date and d.closed_at is not null))
    and not exists (select 1 from tasks x where x.user_id = t.user_id and (x.origin_id = t.id or (lower(x.title) = lower(t.title) and x.date > t.date))) order by t.date desc, t.priority limit 8`, [uid, before, shift(before, -14), today()]);
/** Routines, and finished work that was planned more than once in two weeks, unless this day's plan already has them. */
export const repeatable = (uid: string, date: string) => q(`select l.id, l.title, l.category, l.est_minutes from (
    select distinct on (lower(t.title)) t.id, t.title, t.category, t.est_minutes, t.self_report_ok, t.status, count(*) over (partition by lower(t.title)) as times
    from tasks t where t.user_id = $1 and t.date < $2 and t.date >= $3 and t.drop_reason is null order by lower(t.title), t.date desc) l
  where (l.self_report_ok or (l.times > 1 and l.status = 'completed')) and not exists (select 1 from tasks p where p.user_id = $1 and p.date = $2 and lower(p.title) = lower(l.title))
  order by l.times desc, l.title limit 6`, [uid, date, shift(date, -14)]);

export type EvidenceFilter = { task?: string; search?: string; category?: string; kind?: string; status?: string; from?: string; to?: string; page?: number; limit?: number };
export const PAGE = 40;
export async function findEvidence(uid: string, f: EvidenceFilter) {
  const p: unknown[] = [uid], w = ['e.user_id = $1'], add = (sql: string, v: unknown) => { p.push(v); w.push(sql.replaceAll('?', '$' + p.length)); };
  if (f.search) add(`(e.code ilike ? or e.description ilike ? or e.body ilike ? or t.title ilike ? or coalesce(e.url, '') ilike ?)`, `%${f.search.slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`);
  if (f.task) add('e.task_id = ?', f.task);
  if (f.category) add('e.category = ?', f.category);
  if (f.kind) add('e.kind = ?', f.kind);
  if (f.status) add('e.status = ?', f.status);
  if (f.from) add('e.date >= ?', f.from);
  if (f.to) add('e.date <= ?', f.to);
  const from = `from evidence e left join tasks t on t.user_id = e.user_id and t.id = e.task_id left join days d on d.user_id = t.user_id and d.date = t.date left join files f on f.user_id = e.user_id and f.id = e.file_id where ${w.join(' and ')}`;
  const [rows, [{ n }]] = await Promise.all([
    q(`select e.id, e.code, e.date, e.category, e.kind, e.description, e.body, e.url, e.file_id, e.status, e.status_note, e.after_close, e.submitted_at, t.title as task_title, t.date as task_date, d.closed_at is not null and not e.after_close as locked, f.name as file_name, f.mime, f.size, (select json_agg(json_build_object('name', p.name, 'verdict', c.verdict, 'note', c.note, 'at', c.at) order by c.at) from checks c join partners p on p.id = c.partner_id where c.evidence_id = e.id) as checks ${from} order by e.date desc, e.submitted_at desc limit ${Math.floor(f.limit ?? PAGE)} offset ${PAGE * Math.max(0, Math.floor(f.page || 0))}`, p),
    q(`select count(*)::int as n ${from}`, p),
  ]);
  return { rows, total: n as number };
}
export const recentWins = (uid: string, from: string, limit: number) => q(`select x.id, x.title, x.date, x.category, x.level from (${TASKS} where t.user_id = $1 and t.date >= $2 and t.status = 'completed') x where x.level in ('attached','independently_verifiable') order by x.completed_at desc limit ${limit}`, [uid, from]);

export async function getGoals(uid: string) {
  const [goals, updates, work] = await Promise.all([
    q(`select g.*, coalesce(p.shapes, 0) > 0 as has_plan from goals g left join goal_plans p on p.goal_id = g.id where g.user_id = $1 order by array_position(array['academics','business','health','discipline'], g.category), g.due_date, g.created_at, g.title`, [uid]),
    q('select goal_id, value, note, date from goal_updates where user_id = $1 order by date, created_at', [uid]),
    q(`select x.goal_id, count(*)::int as planned, count(*) filter (where x.status = 'completed')::int as done, count(*) filter (where x.status = 'completed' and x.level in ('attached','independently_verifiable'))::int as proven from (${TASKS} where t.user_id = $1 and t.goal_id is not null and t.drop_reason is null) x group by x.goal_id`, [uid]),
  ]);
  const by = new Map(goals.map(g => [g.id, g]));
  for (const g of goals) Object.assign(g, { planned: 0, done: 0, proven: 0, updates: updates.filter(u => u.goal_id === g.id) });
  for (const w of work) for (let g = by.get(w.goal_id), i = 0; g && i < 4; g = by.get(g.parent_id), i++) { g.planned += w.planned; g.done += w.done; g.proven += w.proven; } // work counts for every goal above it
  for (const g of goals) {
    g.current = g.updates.at(-1)?.value ?? g.metric_start;
    g.progress = g.metric_name ? Math.max(0, Math.min(1, (g.current - g.metric_start) / (g.metric_target - g.metric_start))) : null;
    const chain = []; for (let x = by.get(g.parent_id), i = 0; x && i < 4; x = by.get(x.parent_id), i++) chain.unshift(x.title);
    g.chain = chain;
  }
  return goals;
}

export type Report = Awaited<ReturnType<typeof getReport>>;
/** Everything the analytics, the pattern findings and the coach know about a period. Nothing here is estimated or filled in. */
export async function getReport(uid: string, from: string, to: string) {
  const [days, tasks, distractions, [ev]] = await Promise.all([
    q('select * from days where user_id = $1 and date between $2 and $3 order by date', [uid, from, to]),
    q(`${TASKS} where t.user_id = $1 and t.date between $2 and $3 and t.drop_reason is null order by t.date, t.priority`, [uid, from, to]),
    q('select x.*, t.title as avoided, t.category as avoided_category from distractions x left join tasks t on t.user_id = x.user_id and t.id = x.avoided_task_id where x.user_id = $1 and x.date between $2 and $3 order by x.date desc, x.created_at desc', [uid, from, to]),
    q(`select count(*)::int as n, count(*) filter (where status = 'independently_verifiable')::int as verifiable, count(*) filter (where status = 'self_reported')::int as self_reported from evidence where user_id = $1 and date between $2 and $3`, [uid, from, to]),
  ]);
  const locked = new Map(days.filter(d => d.committed_at).map(d => [d.date, d]));
  const committed = tasks.filter(t => locked.has(t.date) && !t.late), settled = committed.filter(t => locked.get(t.date)?.closed_at), done = committed.filter(t => t.status === 'completed');
  const perDay = range(from, to).map(date => {
    const ts = committed.filter(t => t.date === date), fin = ts.filter(t => t.status === 'completed'), d = locked.get(date);
    return { date, planned: ts.length, proven: fin.filter(t => hasProof(t as any)).length, claimed: fin.filter(t => !hasProof(t as any)).length, open: ts.length - fin.length, score: (d?.score?.total ?? null) as number | null, outcome: (d?.outcome ?? null) as string | null, locked: !!d };
  });
  const cats = (Object.keys(CATEGORIES) as Category[]).map(key => {
    const ts = committed.filter(t => t.category === key), fin = ts.filter(t => t.status === 'completed');
    return { key, label: CATEGORIES[key], planned: ts.length, done: fin.length, proven: fin.filter(t => hasProof(t as any)).length, days: new Set(fin.map(t => t.date)).size, minutes: Math.round(tasks.filter(t => t.category === key).reduce((a, t) => a + t.minutes, 0)) };
  });
  const groups = new Map<string, { what: string; times: number; minutes: number }>();
  for (const d of distractions.filter(d => d.kind === 'distraction')) { const k = d.what.toLowerCase(), g = groups.get(k) ?? { what: d.what, times: 0, minutes: 0 }; g.times++; g.minutes += d.minutes; groups.set(k, g); }
  const slept = days.filter(d => d.sleep_hours != null);
  return {
    from, to, days, tasks, committed, settled, done, perDay, cats, distractions, evidence: ev as { n: number; verifiable: number; self_reported: number },
    lockedDays: locked.size, missed: settled.filter(t => t.status !== 'completed'),
    topDistractions: [...groups.values()].sort((a, b) => b.minutes - a.minutes),
    sleep: slept.length ? { avg: slept.reduce((a, d) => a + d.sleep_hours, 0) / slept.length, nights: slept.length } : null,
    outcomes: { victory: days.filter(d => d.outcome === 'victory').length, partial: days.filter(d => d.outcome === 'partial').length, missed: days.filter(d => d.outcome === 'missed').length },
  };
}
