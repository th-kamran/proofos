// Each goal has one drawing board. As in ops.ts, the first argument is the signed-in user's id and every query is limited to it.
import { z } from 'zod';
import { q, tx, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { IMAGE, sniff } from './files.ts';
import { mayUpload } from './limits.ts';
import { forgetKeys, keepBytes, openPicture } from './store.ts';

export const MAX_BOARD = 4_000_000, MAX_PICTURE = 4_194_304, MAX_PICTURES = 60;
const isId = (v: string) => z.uuid().safeParse(v).success;
const CLOSED = 'This goal is closed, so its plan can no longer be changed.';

const Shape = z.looseObject({ id: z.string().min(1).max(200), type: z.string().min(1).max(40), version: z.number().int(), versionNonce: z.number().int(), isDeleted: z.boolean().optional(), fileId: z.string().max(64).nullish() });
const Board = z.object({ base: z.number().int().min(0), background: z.string().max(40), grid: z.boolean(), elements: z.array(Shape).max(20_000) });

export async function getPlanGoal(uid: string, id: string) {
  if (!isId(id)) return null;
  const [[goal], steps] = await Promise.all([q('select * from goals where user_id = $1 and id = $2', [uid, id]), q(`select id, title, due_date, status from goals where user_id = $1 and parent_id = $2 and status <> 'dropped' order by due_date, created_at`, [uid, id])]);
  return goal ? { goal, steps } : null;
}
const pictures = async (uid: string, goal: string, run = q) => (await run('select id from plan_files where user_id = $1 and goal_id = $2', [uid, goal])).map((f: Row) => f.id as string);

/** The whole board, or 'same' when the caller already has this version, or null when there is no such goal. */
export async function loadPlan(uid: string, goal: string, since = -1) {
  if (!isId(goal)) return null;
  const [g] = await q('select p.version, p.background, p.grid, case when p.version is distinct from $3 then p.elements end as elements from goals g left join goal_plans p on p.goal_id = g.id where g.user_id = $1 and g.id = $2', [uid, goal, since]);
  if (!g) return null;
  if ((g.version ?? 0) === since) return 'same' as const;
  return { version: (g.version ?? 0) as number, background: g.background as string | null, grid: !!g.grid, elements: JSON.parse(g.elements ?? '[]') as Row[], files: await pictures(uid, goal) };
}
/** Saves only if nobody else has saved since `base`. Otherwise returns null and the caller has to merge first. */
export async function savePlan(uid: string, goal: string, input: unknown) {
  const v = Board.parse(input), used = v.elements.flatMap(e => e.fileId ? [e.fileId] : []);
  if (!isId(goal)) throw new UserError('That goal could not be found.');
  let gone: (string | null)[] = [];
  const done = await tx(async t => {
    const [g] = await t('select status from goals where user_id = $1 and id = $2 for update', [uid, goal]);
    if (!g) throw new UserError('That goal could not be found.');
    if (g.status !== 'active') throw new UserError(CLOSED);
    const [old] = await t('select version from goal_plans where user_id = $1 and goal_id = $2', [uid, goal]);
    if ((old?.version ?? 0) !== v.base) return null;
    await t(`insert into goal_plans (goal_id, user_id, version, elements, background, grid, shapes) values ($2,$1,$3,$4,$5,$6,$7)
      on conflict (goal_id) do update set version = $3, elements = $4, background = $5, grid = $6, shapes = $7, updated_at = now()`,
      [uid, goal, v.base + 1, JSON.stringify(v.elements), v.background, v.grid, v.elements.filter(e => !e.isDeleted).length]);
    // Pictures that have been off the board for a day are removed. Until then an undo can still bring them back.
    gone = (await t(`delete from plan_files where user_id = $1 and goal_id = $2 and created_at < now() - interval '1 day' and not (id = any($3::text[])) returning key`, [uid, goal, used])).map(f => f.key);
    return { version: v.base + 1, files: await pictures(uid, goal, t) };
  });
  await forgetKeys(gone); return done;
}

export function pictureType(b: Uint8Array) {
  const type = sniff(b), head = String.fromCharCode(...b.subarray(0, 12));
  if (type && IMAGE.includes(type)) return type;
  if (type === 'text/plain') return /<svg[\s>]/i.test(new TextDecoder().decode(b.subarray(0, 4000))) ? 'image/svg+xml' : null;
  return /^GIF8[79]a/.test(head) ? 'image/gif' : head.slice(4) === 'ftypavif' ? 'image/avif' : head.startsWith('BM') ? 'image/bmp' : null;
}
export async function savePicture(uid: string, goal: string, id: string, b: Uint8Array) {
  const type = pictureType(b);
  if (!type || !/^[\w-]{1,64}$/.test(id)) throw new UserError('That picture is not in a format the board can keep. Use a JPG, PNG, WebP, GIF or SVG.');
  const [g] = isId(goal) ? await q('select status, (select count(*) from plan_files where goal_id = goals.id)::int as n from goals where user_id = $1 and id = $2', [uid, goal]) : [];
  if (!g) throw new UserError('That goal could not be found.');
  if (g.status !== 'active') throw new UserError(CLOSED);
  if (g.n >= MAX_PICTURES) throw new UserError(`A board can hold ${MAX_PICTURES} pictures.`);
  if ((await q('select 1 from plan_files where goal_id = $1 and id = $2', [goal, id])).length) return;
  await mayUpload(uid, b.length); const kept = await keepBytes(uid, b, type);
  if (!(await q('insert into plan_files (goal_id, id, user_id, mime, size, data, key) values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing returning id', [goal, id, uid, type, b.length, kept.data, kept.key])).length) await forgetKeys([kept.key]);
}
export const loadPicture = async (uid: string, goal: string, id: string) => isId(goal) ? openPicture(uid, goal, id) : undefined;

/* Shapes the person saved to reuse on any board. */
const Library = z.array(z.looseObject({ id: z.string().min(1).max(200), elements: z.array(z.looseObject({ type: z.string() })) })).max(2000);
export const loadLibrary = async (uid: string) => JSON.parse((await q('select items from plan_library where user_id = $1', [uid]))[0]?.items ?? '[]') as Row[];
export const saveLibrary = (uid: string, items: unknown) => q('insert into plan_library (user_id, items) values ($1,$2) on conflict (user_id) do update set items = $2, updated_at = now()', [uid, JSON.stringify(Library.parse(items))]);
