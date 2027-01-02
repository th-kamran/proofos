import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_DAYS, userForToken } from './auth.ts';
import { closeForgotten } from './ops.ts';
import { fillDraft } from './plan.ts';
import { today } from './dates.ts';

const NAME = 'proofos_session';
export const sessionToken = async () => (await cookies()).get(NAME)?.value;
export const currentUser = cache(async () => userForToken(await sessionToken()));
export const requireUser = cache(async () => {
  const u = await currentUser();
  if (!u) redirect('/login');
  await Promise.all([closeForgotten(u.id), fillDraft(u.id, today())]);
  return u;
});
export async function setSession(token: string) { (await cookies()).set(NAME, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: SESSION_DAYS * 86400 }); }
export async function clearSession() { (await cookies()).delete(NAME); }
