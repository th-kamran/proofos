// When finished study work comes back. Testing yourself after growing breaks is what research on learning supports best.
import type { Q } from './db.ts';
import { shift, today } from './dates.ts';
export const BREAKS = [2, 7, 21, 60]; // days until the next test
/** After a test, the next one waits longer. Taking the test back puts it where it was. */
export async function moveRevisit(t: Q, uid: string, id: string | null, done: boolean) {
  if (!id) return; const [r] = await t('select step from revisits where user_id = $1 and id = $2 for update', [uid, id]); if (!r) return;
  const step = done ? r.step + 1 : Math.max(0, r.step - 1), wait = BREAKS[step];
  await t('update revisits set step = $3, due = $4, ended_at = case when $5 then now() end where user_id = $1 and id = $2', [uid, id, step, done ? shift(today(), wait ?? 0) : today(), done && wait == null]);
}
