import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { SESSION_DAYS, userForToken } from './auth.ts';
import { closeForgotten } from './ops.ts';
import { fillDraft } from './plan.ts';
import { shift, today } from './dates.ts';
import { q } from './db.ts';

const NAME = 'proofos_session';
export const sessionToken = async () => (await cookies()).get(NAME)?.value;
export const currentUser = cache(async () => userForToken(await sessionToken()));
export const requireUser = cache(async () => {
  const u = await currentUser();
  if (!u) redirect('/login');
  const now = today(), away = !u.seen_on || u.seen_on < shift(now, -7);
  await Promise.all([closeForgotten(u.id), fillDraft(u.id, now), u.seen_on !== now && q('update users set seen_on = $2 where id = $1', [u.id, now])]);
  if (away) after(async () => (await import('./remind.ts')).arm(u.id)); // reminders stop after a week without a visit, and start again with one
  return u;
});
export async function setSession(token: string) { (await cookies()).set(NAME, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 }); }
export async function clearSession() { (await cookies()).delete(NAME); }
