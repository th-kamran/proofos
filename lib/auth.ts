import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { z } from 'zod';
import { q, tx, type Row } from './db.ts';
import { UserError } from './errors.ts';

const N = 2 ** 15, KEY = 64;
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(pw.normalize('NFKC'), salt, KEY, { N, r: 8, p: 1, maxmem: 128 * N * 8 * 2 }, (e, k) => e ? no(e) : ok(k)));
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `scrypt$${salt.toString('base64')}$${(await derive(pw, salt)).toString('base64')}`; }
export async function checkPassword(pw: string, stored: string) { const [, salt, key] = stored.split('$'); return timingSafeEqual(await derive(pw, Buffer.from(salt, 'base64')), Buffer.from(key, 'base64')); }
let decoy: Promise<string> | undefined; // checked when an email is unknown, so timing does not reveal which emails exist

const Email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.')).pipe(z.string().max(200));
const Password = z.string().min(10, 'Use at least 10 characters for the password.').max(200);
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
export const SESSION_DAYS = 30;

async function openSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))`, [sha(token), userId, SESSION_DAYS]);
  await q('delete from sessions where expires_at < now()');
  return token;
}
export const canSignUpFreely = async () => (await q('select 1 from users limit 1')).length === 0;

/** Refuses more than a set number of wrong passwords or codes in 15 minutes. Returns a way to count one more. */
async function limit(keys: Record<string, number>) {
  await q(`delete from login_attempts where at < now() - interval '15 minutes'`);
  const tries = await q('select key, count(*)::int as n from login_attempts where key = any($1) group by key', [Object.keys(keys)]);
  if (tries.some(r => r.n >= keys[r.key])) throw new UserError('Too many attempts. Wait 15 minutes, then try again.');
  return () => q('insert into login_attempts (key) select unnest($1::text[])', [Object.keys(keys)]);
}
/** The first account is free to create. Once SIGNUP_CODE is set, every new account needs it, the first one included. */
export async function signUp(input: { email: unknown; password: unknown; name: unknown; code: unknown; ip: string }) {
  const email = Email.parse(input.email), password = Password.parse(input.password), name = z.string().trim().min(1, 'Enter your name.').max(60).parse(input.name);
  const want = process.env.SIGNUP_CODE, wrong = await limit({ [`${input.ip}|sign-up`]: 8, [input.ip]: 40 });
  if (want && input.code !== want) { await wrong(); throw new UserError('That sign-up code is not right.'); }
  const hash = await hashPassword(password);
  const id = await tx(async t => {
    await t('lock table users in exclusive mode'); // two first sign-ups cannot both slip through
    if (!want && (await t('select 1 from users limit 1')).length) throw new UserError('This is a private system. It does not take new accounts.');
    if ((await t('select 1 from users where email = $1', [email])).length) throw new UserError('An account with this email already exists. Sign in instead.');
    return (await t('insert into users (email, name, password_hash) values ($1, $2, $3) returning id', [email, name, hash]))[0].id as string;
  });
  return openSession(id);
}
export async function signIn(input: { email: unknown; password: unknown; ip: string }) {
  const parsed = Email.safeParse(input.email), password = String(input.password ?? '').slice(0, 200);
  if (!parsed.success) throw new UserError('Enter a valid email address.');
  const wrong = await limit({ [`${input.ip}|${parsed.data}`]: 8, [input.ip]: 40 });
  const [u] = await q('select id, password_hash from users where email = $1', [parsed.data]);
  const ok = await checkPassword(password, u?.password_hash ?? await (decoy ??= hashPassword('decoy')));
  if (!u || !ok) { await wrong(); throw new UserError('That email and password do not match.'); }
  return openSession(u.id);
}
export async function userForToken(token?: string): Promise<Row | null> {
  if (!token) return null;
  return (await q('select u.id, u.email, u.name, u.settings, u.created_at from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(token)]))[0] ?? null;
}
export const signOut = (token: string) => q('delete from sessions where token_hash = $1', [sha(token)]);
export async function changePassword(userId: string, current: unknown, next: unknown, token: string) {
  const [u] = await q('select password_hash from users where id = $1', [userId]);
  if (!await checkPassword(String(current ?? '').slice(0, 200), u.password_hash)) throw new UserError('The current password is not right.');
  await q('update users set password_hash = $2 where id = $1', [userId, await hashPassword(Password.parse(next))]);
  await q('delete from sessions where user_id = $1 and token_hash <> $2', [userId, sha(token)]);
}
