// One trusted person can look at proof through a private link, without an account. What they say never changes a score.
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { q, tx, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { shift, today } from './dates.ts';
import { Id, text } from './ops.ts';
import { push } from './push.ts';
import { TASKS } from './ops.ts';
import { CATEGORIES, type Category } from './score.ts';

const DAYS = 7, MOST = 3, AREAS = Object.keys(CATEGORIES) as [Category], sha = (t: string) => createHash('sha256').update(t).digest('hex'), fresh = () => randomBytes(24).toString('base64url');
export const partners = (uid: string) => q('select id, name, files, areas, created_at, seen_at from partners where user_id = $1 order by created_at', [uid]);
/** Returns the secret part of the link. It is not kept, so it can only be shown now. */
export async function addPartner(uid: string, input: Row) {
  const v = z.object({ name: text(40, 2, 'Who is it? A first name is enough.'), files: z.boolean(), areas: z.array(z.enum(AREAS)).min(1, 'Choose at least one area.') }).parse(input), token = fresh();
  await tx(async t => {
    await t('select 1 from users where id = $1 for update', [uid]); const [{ n }] = await t('select count(*)::int as n from partners where user_id = $1', [uid]); if (n >= MOST) throw new UserError('Three people are the limit. Remove one first.');
    await t('insert into partners (user_id, name, token_hash, files, areas) values ($1,$2,$3,$4,$5)', [uid, v.name, sha(token), v.files, v.areas]);
  });
  return token;
}
/** A new link for the same person. The old one stops working. */
export async function renewPartner(uid: string, id: unknown) { const token = fresh(), r = await q('update partners set token_hash = $3, seen_at = null where user_id = $1 and id = $2 returning id', [uid, Id.parse(id), sha(token)]); if (!r.length) throw new UserError('That person could not be found.'); return token; }
export async function dropPartner(uid: string, id: unknown) { await q('delete from partners where user_id = $1 and id = $2', [uid, Id.parse(id)]); }

export type Partner = { id: string; user_id: string; name: string; files: boolean; areas: Category[]; owner: string };
export const byLink = async (token: string): Promise<Partner | undefined> => /^[\w-]{32}$/.test(token) ? (await q<Partner>('select p.id, p.user_id, p.name, p.files, p.areas, u.name as owner from partners p join users u on u.id = p.user_id where p.token_hash = $1', [sha(token)]))[0] : undefined;
/** What the link shows: the last seven days with a locked plan, only the chosen areas, and only tasks and their proof. No scores, notes, reviews, sleep or distractions. */
export async function weekOf(p: Partner) {
  const to = today(), from = shift(to, 1 - DAYS), args = [p.user_id, from, to, p.areas];
  const [tasks, proofs] = await Promise.all([
    q(`select x.id, x.date, x.title, x.done_definition, x.category, x.priority, x.est_minutes, x.minutes, x.running_since, x.is_main, x.status, x.level, x.self_report_ok, x.late, d.closed_at is not null as closed from (${TASKS} where t.user_id = $1 and t.date between $2 and $3 and t.category = any($4::text[]) and t.drop_reason is null) x join days d on d.user_id = $1 and d.date = x.date where d.committed_at is not null order by x.date desc, x.is_main desc, x.priority, x.created_at`, args),
    q(`select e.id, e.task_id, e.date, e.kind, e.description, e.status, e.url, e.file_id, case when $6::boolean or e.kind = 'manual' then left(e.body, 1200) else '' end as body, f.name as file_name, c.verdict, c.note from evidence e left join files f on f.user_id = e.user_id and f.id = e.file_id left join checks c on c.evidence_id = e.id and c.partner_id = $5
      left join tasks t on t.user_id = e.user_id and t.id = e.task_id where e.user_id = $1 and coalesce(t.date, e.date) between $2 and $3 and e.category = any($4::text[]) order by e.submitted_at`, [...args, p.id, p.files]),
  ]);
  await q('update partners set seen_at = now() where id = $1', [p.id]);
  return { from, to, tasks, proofs };
}
/** A file, if this person may see it: shared files only, and only from proof that the link shows. */
export async function sharedFile(p: Partner, id: string) {
  if (!p.files || !/^[0-9a-f-]{36}$/.test(id)) return false; const to = today();
  return (await q('select 1 from evidence e left join tasks t on t.user_id = e.user_id and t.id = e.task_id where e.user_id = $1 and e.file_id = $2 and coalesce(t.date, e.date) between $3 and $4 and e.category = any($5::text[])', [p.user_id, id, shift(to, 1 - DAYS), to, p.areas])).length > 0;
}
export async function answer(p: Partner, input: unknown) {
  const v = z.object({ evidence: Id, verdict: z.enum(['agree', 'question']), note: text(200).optional().default('') }).parse(input), to = today();
  const [e] = await q('select e.id, e.description from evidence e left join tasks t on t.user_id = e.user_id and t.id = e.task_id where e.user_id = $1 and e.id = $2 and coalesce(t.date, e.date) between $3 and $4 and e.category = any($5::text[])', [p.user_id, v.evidence, shift(to, 1 - DAYS), to, p.areas]);
  if (!e) throw new UserError('This proof is not shared with you any more.');
  const [{ busy }] = await q(`select count(*) > 0 as busy from checks where partner_id = $1 and verdict = 'question' and at > now() - interval '5 minutes'`, [p.id]);
  await q('insert into checks (user_id, evidence_id, partner_id, verdict, note) values ($1,$2,$3,$4,$5) on conflict (evidence_id, partner_id) do update set verdict = excluded.verdict, note = excluded.note, at = now(), read_at = null', [p.user_id, e.id, p.id, v.verdict, v.verdict === 'question' ? v.note : '']);
  if (v.verdict === 'question' && !busy) await push(p.user_id, { title: `${p.name} has a question`, body: v.note ? `“${v.note}” About: ${e.description}` : `About: ${e.description}`, url: '/', tag: `check-${e.id}` }).catch(() => {}); // several questions in a row ring once, and all of them are on the dashboard
}
/** Answers the owner has not seen yet. */
export const unread = (uid: string) => q('select p.name, c.verdict, c.note, c.at, e.id, e.description, e.task_id, t.date as task_date from checks c join partners p on p.id = c.partner_id join evidence e on e.id = c.evidence_id left join tasks t on t.user_id = e.user_id and t.id = e.task_id where c.user_id = $1 and c.read_at is null order by c.verdict desc, c.at desc limit 30', [uid]);
export const markRead = (uid: string) => q('update checks set read_at = now() where user_id = $1 and read_at is null', [uid]);
