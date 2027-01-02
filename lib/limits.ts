// What one account may use. Everybody shares the same space, and anyone can sign up.
import { q } from './db.ts';
import { UserError } from './errors.ts';
import { today } from './dates.ts';
export const SPACE = (Number(process.env.SPACE_PER_PERSON_MB) || 300) * 1024 * 1024, CHANGES = 2000, UPLOADS = 80;
export const spaceUsed = async (uid: string): Promise<number> => Number((await q(`select coalesce((select sum(size) from files where user_id = $1), 0) + coalesce((select sum(size) from plan_files where user_id = $1), 0) + coalesce((select sum(length(elements)) from goal_plans where user_id = $1), 0) as n`, [uid]))[0].n);
const count = async (uid: string, what: 'changes' | 'uploads') => (await q(`insert into usage (user_id, day, ${what}) values ($1, $2, 1) on conflict (user_id, day) do update set ${what} = usage.${what} + 1 returning ${what} as n`, [uid, today()]))[0].n as number;
export async function countChange(uid: string) { if (await count(uid, 'changes') > CHANGES) throw new UserError(`That is more than ${CHANGES.toLocaleString('en')} changes in one day, which is the limit. It opens again at midnight.`); }
/** Asked before a file is taken. */
export async function mayUpload(uid: string, bytes: number) {
  if (await spaceUsed(uid) + bytes > SPACE) throw new UserError(`Your photos and files already fill the ${Math.round(SPACE / 1048576)} MB each person has. Delete some in the vault, or use a link instead.`);
  if (await count(uid, 'uploads') > UPLOADS) throw new UserError(`${UPLOADS} files a day are the limit. It opens again at midnight.`);
}
