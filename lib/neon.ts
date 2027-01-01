// Neon Auth keeps the accounts, checks the passwords and emails the codes. The browser never talks to it: every call goes through this server, and the app keeps its own sessions.
import { randomBytes } from 'node:crypto';
import { createAuthServer, NEON_AUTH_NETWORK_ERROR_CODES, resolveNeonAuthLogging } from '@neon/auth/server';
import { UserError } from './errors.ts';

export const neonOn = () => !!process.env.NEON_AUTH_BASE_URL;
export type Account = { id: string; emailVerified: boolean };
export type Refusal = 'wrong' | 'exists' | 'weak' | 'code' | 'expired' | 'tries';
type Answer = { data: unknown; error: { message?: string; status?: number; code?: string } | null };

const secret = randomBytes(32).toString('hex'); // the library signs a cookie with it that never leaves this process
const log = resolveNeonAuthLogging({ logLevel: 'warn' });

function refusal({ message = '', status = 0, code = '' }: NonNullable<Answer['error']>): Refusal {
  const text = `${code} ${message}`.toLowerCase();
  if ((NEON_AUTH_NETWORK_ERROR_CODES as readonly string[]).includes(code) || status >= 500) throw new UserError('The sign-in service cannot be reached right now. Try again in a minute.');
  if (status === 429 || text.includes('rate')) throw new UserError('Too many attempts. Wait a few minutes, then try again.');
  if (text.includes('already exists') || text.includes('_exists')) return 'exists';
  if (text.includes('invalid_credentials') || /invalid (email or )?password/.test(text)) return 'wrong';
  if (text.includes('weak') || /password.*(short|long)/.test(text)) return 'weak';
  if (text.includes('expired')) return 'expired';
  if (text.includes('too many') || text.includes('too_many')) return 'tries';
  if (text.includes('otp')) return 'code';
  console.error('Neon Auth refused a request:', status, code, message);
  throw new UserError(text.includes('origin') ? 'Neon Auth does not trust this web address yet. Add it to the trusted domains, as the README explains.' : 'The sign-in service refused the request. Try again.');
}

/** One conversation with Neon Auth. Its cookies stay in memory and end with the request. */
export function neon(origin?: string | null) {
  const jar = new Map<string, string>();
  const server = createAuthServer({
    baseUrl: process.env.NEON_AUTH_BASE_URL!.replace(/\/+$/, ''), cookieSecret: secret, log,
    context: () => ({ getCookies: () => [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('; '), setCookie: (name: string, value: string) => { if (value) jar.set(name, value); else jar.delete(name); }, getHeader: () => null, getOrigin: () => origin ?? '', getFramework: () => 'proofos' }),
  });
  const ask = async (call: Promise<unknown>) => { const { data, error } = await call as Answer; return error ? refusal(error) : data as any; };
  const person = async (call: Promise<unknown>): Promise<Account | Refusal> => { const r = await ask(call); return typeof r === 'string' ? r as Refusal : { id: String(r.user.id), emailVerified: !!r.user.emailVerified }; };
  const done = async (call: Promise<unknown>): Promise<Refusal | null> => { const r = await ask(call); return typeof r === 'string' ? r as Refusal : null; };
  return {
    signUp: (email: string, password: string, name: string) => person(server.signUp.email({ email, password, name })),
    signIn: (email: string, password: string) => person(server.signIn.email({ email, password })),
    /** Needs a sign-in on the same conversation first. */
    changePassword: (currentPassword: string, newPassword: string) => done(server.changePassword({ currentPassword, newPassword, revokeOtherSessions: true })),
    sendCode: (email: string, type: 'forget-password' | 'email-verification') => done(server.emailOtp.sendVerificationOtp({ email, type })),
    resetPassword: (email: string, otp: string, password: string) => done(server.emailOtp.resetPassword({ email, otp, password })),
    confirmEmail: (email: string, otp: string) => done(server.emailOtp.verifyEmail({ email, otp })),
  };
}
