import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { z } from 'zod';
import { q, type Row } from './db.ts';
import { UserError } from './errors.ts';
import { neon, neonOn, type Account, type Refusal } from './neon.ts';
import { folder, forgetKeys, list, remote } from './store.ts';

/* Passwords of accounts that are not in Neon Auth: local use, and accounts from before it was added. */
const N = 2 ** 15, KEY = 64;
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(pw.normalize('NFKC'), salt, KEY, { N, r: 8, p: 1, maxmem: 128 * N * 8 * 2 }, (e, k) => e ? no(e) : ok(k)));
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `scrypt$${salt.toString('base64')}$${(await derive(pw, salt)).toString('base64')}`; }
export async function checkPassword(pw: string, stored: string) { const [, salt, key] = stored.split('$'); return timingSafeEqual(await derive(pw, Buffer.from(salt, 'base64')), Buffer.from(key, 'base64')); }
let decoy: Promise<string> | undefined; // checked when an email is unknown, so timing does not reveal which emails exist

const Email = z.string('Enter a valid email address.').trim().toLowerCase().pipe(z.email('Enter a valid email address.')).pipe(z.string().max(200));
const Password = z.string().min(10, 'Use at least 10 characters for the password.').max(128, 'Use at most 128 characters for the password.');
const Code = z.string('Enter the 6 digits from the email.').transform(s => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'Enter the 6 digits from the email.'));
const sha = (t: string) => createHash('sha256').update(t).digest('hex'), typed = (x: unknown) => String(x ?? '').slice(0, 200);
const MISMATCH = 'That email and password do not match.', NO_MAIL = 'Email codes need Neon Auth, which is not set up here. The README explains how to reset a password without it.';
const CODE: Partial<Record<Refusal, string>> = { code: 'That code is not right. Check the newest email.', expired: 'That code has expired. Ask for a new one.', tries: 'Too many wrong codes. Ask for a new one.', weak: 'Choose a different password, with at least 10 characters.' };
export const SESSION_DAYS = 30;
/** Where a request comes from: the address to count attempts for, and the web address that Neon Auth has to trust. */
type From = { ip: string; origin?: string | null };

async function openSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))`, [sha(token), userId, SESSION_DAYS]);
  await q('delete from sessions where expires_at < now()');
  return token;
}

/** Refuses more than a set number of attempts in 15 minutes. Returns a way to count one more. */
async function limit(keys: Record<string, number>) {
  await q(`delete from login_attempts where at < now() - interval '15 minutes'`);
  const tries = await q('select key, count(*)::int as n from login_attempts where key = any($1) group by key', [Object.keys(keys)]);
  if (tries.some(r => r.n >= keys[r.key])) throw new UserError('Too many attempts. Wait 15 minutes, then try again.');
  return () => q('insert into login_attempts (key) select unnest($1::text[])', [Object.keys(keys)]);
}
/** Anyone can create an account of their own. Once SIGNUP_CODE is set, only people who know the code can. */
export async function signUp(input: { email: unknown; password: unknown; name: unknown; code: unknown } & From) {
  const email = Email.parse(input.email), password = Password.parse(input.password), name = z.string().trim().min(1, 'Enter your name.').max(60).parse(input.name);
  const want = process.env.SIGNUP_CODE, knows = input.code === want, count = await limit({ [`${input.ip}|sign-up`]: 8, [input.ip]: 40 });
  if (!want || !knows) await count(); // guesses at the code are limited, and so are new accounts where no code is needed
  if (want && !knows) throw new UserError('That sign-up code is not right.');
  const taken = new UserError('An account with this email already exists.');
  if ((await q('select 1 from users where email = $1', [email])).length) throw taken; // asked first, so that a refused sign-up leaves nothing behind in Neon Auth
  let account: Account | null = null;
  if (neonOn()) {
    const n = neon(input.origin), r = await n.signUp(email, password, name), found = r === 'exists' ? await n.signIn(email, password) : r;
    if (typeof found === 'string') throw new UserError(found === 'weak' ? CODE.weak! : 'This email already has a sign-in with a different password. Enter that password.');
    account = found;
  }
  const hash = account ? null : await hashPassword(password);
  const [u] = await q('insert into users (email, name, password_hash, auth_id, email_confirmed) values ($1, $2, $3, $4, $5) on conflict (email) do nothing returning id', [email, name, hash, account?.id ?? null, !!account?.emailVerified]);
  if (!u) throw taken; // someone was a moment faster
  return openSession(u.id);
}

/** Moves an account from before Neon Auth there. Its password was checked here a moment ago. */
async function adopt(u: Row, password: string, origin?: string | null) {
  const n = neon(origin), r = await n.signUp(u.email, password, u.name), a = r === 'exists' ? await n.signIn(u.email, password) : r;
  return typeof a !== 'string' && (await q('update users set auth_id = $2, password_hash = null, email_confirmed = $3 where id = $1 and auth_id is null returning id', [u.id, a.id, a.emailVerified])).length > 0;
}
/** The app account behind a Neon Auth account. They are never joined by email alone, only once Neon Auth has seen a code from that inbox. */
async function ownerOf(a: Account, email: string) {
  const [mine] = await q('update users set email_confirmed = $2 where auth_id = $1 returning id', [a.id, a.emailVerified]);
  if (mine) return mine.id as string;
  const [old] = a.emailVerified ? await q('update users set auth_id = $2, password_hash = null, email_confirmed = true where email = $1 and auth_id is null returning id', [email, a.id]) : [];
  if (!old) throw new UserError('There is no ProofOS account for this email.');
  return old.id as string;
}
export async function signIn(input: { email: unknown; password: unknown } & From) {
  const email = Email.parse(input.email), password = typed(input.password), wrong = await limit({ [`${input.ip}|${email}`]: 8, [input.ip]: 40 });
  const [u] = await q('select id, email, name, password_hash from users where email = $1', [email]);
  if (u?.password_hash || !neonOn()) {
    const ok = await checkPassword(password, u?.password_hash ?? await (decoy ??= hashPassword('decoy')));
    if (u && ok) {
      if (neonOn()) await adopt(u, password, input.origin).catch(e => console.error('This account stays on the old sign-in for now:', e instanceof Error ? e.message : e));
      return openSession(u.id);
    }
    if (!neonOn()) { await wrong(); throw new UserError(MISMATCH); }
  }
  const a = await neon(input.origin).signIn(email, password);
  if (typeof a === 'string') { await wrong(); throw new UserError(MISMATCH); }
  return openSession(await ownerOf(a, email));
}

/* Codes by email */
export async function sendResetCode(input: { email: unknown } & From) {
  if (!neonOn()) throw new UserError(NO_MAIL);
  const email = Email.parse(input.email), count = await limit({ [`${input.ip}|code`]: 6, [`${email}|code`]: 4 }), [u] = await q('select name, auth_id from users where email = $1', [email]);
  await count();
  if (!u) throw new UserError('There is no account with this email.'); // signing up tells as much, and waiting for a code that never comes helps nobody
  const n = neon(input.origin);
  if (!u.auth_id) await n.signUp(email, randomBytes(24).toString('base64url'), u.name); // an account from before Neon Auth gets one there, which only the code can open
  await n.sendCode(email, 'forget-password');
}
export async function resetPassword(input: { email: unknown; code: unknown; password: unknown } & From) {
  if (!neonOn()) throw new UserError(NO_MAIL);
  const email = Email.parse(input.email), code = Code.parse(input.code), password = Password.parse(input.password), wrong = await limit({ [`${input.ip}|${email}|reset`]: 8, [input.ip]: 40 });
  const n = neon(input.origin), no = await n.resetPassword(email, code, password);
  if (no) { await wrong(); throw new UserError(CODE[no] ?? CODE.code!); }
  const a = await n.signIn(email, password); if (typeof a === 'string') throw new UserError('Your new password is set. Sign in with it.');
  const id = await ownerOf(a, email);
  await q('delete from sessions where user_id = $1', [id]); // whoever knew the old password is signed out
  return openSession(id);
}
export async function sendConfirmCode(u: Row, origin?: string | null) {
  await (await limit({ [`${u.email}|code`]: 4 }))();
  await neon(origin).sendCode(u.email, 'email-verification');
}
export async function confirmEmail(u: Row, code: unknown, origin?: string | null) {
  const digits = Code.parse(code), wrong = await limit({ [`${u.id}|confirm`]: 8 }), no = await neon(origin).confirmEmail(u.email, digits);
  if (no) { await wrong(); throw new UserError(CODE[no] ?? CODE.code!); }
  await q('update users set email_confirmed = true where id = $1', [u.id]);
}

export async function userForToken(token?: string): Promise<Row | null> {
  if (!token) return null;
  return (await q('select u.id, u.email, u.name, u.settings, u.created_at, u.auth_id is not null as in_neon, u.email_confirmed, u.seen_on from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(token)]))[0] ?? null;
}
export const signOut = (token: string) => q('delete from sessions where token_hash = $1', [sha(token)]);
export const signOutOthers = (userId: string, token: string) => q('delete from sessions where user_id = $1 and token_hash <> $2', [userId, sha(token)]);
/** Checks the password of a signed-in person, with a limit on guesses. */
async function confirmPassword(userId: string, password: string, origin?: string | null) {
  const wrong = await limit({ [`${userId}|password`]: 8 }), [u] = await q('select id, email, name, password_hash, auth_id from users where id = $1', [userId]), n = neonOn() ? neon(origin) : null;
  const ok = u.password_hash ? await checkPassword(password, u.password_hash) : n ? typeof await n.signIn(u.email, password) !== 'string' : false;
  if (!ok) { await wrong(); throw new UserError('The current password is not right.'); }
  return { u, n };
}
export async function changePassword(userId: string, current: unknown, next: unknown, token: string, origin?: string | null) {
  const password = Password.parse(next), old = typed(current), { u, n } = await confirmPassword(userId, old, origin);
  if (!u.password_hash) { const no = await n!.changePassword(old, password); if (no) throw new UserError(CODE[no] ?? 'The password was not changed. Try again.'); }
  else if (!n || !await adopt(u, password, origin)) await q('update users set password_hash = $2 where id = $1', [userId, await hashPassword(password)]);
  await signOutOthers(userId, token);
}
/** For an account from before Neon Auth, while its owner is signed in. */
export async function moveToNeon(userId: string, password: unknown, origin?: string | null) {
  const pw = typed(password), { u } = await confirmPassword(userId, pw, origin);
  if (u.password_hash && !await adopt(u, pw, origin)) throw new UserError(pw.length < 8 || pw.length > 128 ? 'Neon Auth needs a password of 8 to 128 characters. Change your password first.' : 'Neon Auth already has this email with a different password. Sign out, then choose “Forgot your password?”.');
}
/** Deletes a person with everything that belongs to them. Neon Auth does not let an app delete a sign-in, so its number is kept for the owner of the site, who can. */
export async function deleteAccount(userId: string, password: unknown, origin?: string | null) {
  const { u } = await confirmPassword(userId, typed(password), origin), keys = remote() ? await list(folder(userId)).catch(() => [folder(userId)]) : [];
  await q('delete from users where id = $1', [userId]); await forgetKeys(keys);
  if (u.auth_id) await q(`insert into leftovers (kind, ref) values ('sign-in', $1) on conflict do nothing`, [u.auth_id]);
}
