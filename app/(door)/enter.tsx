'use client';
import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { unstable_rethrow, usePathname, useSearchParams } from 'next/navigation';
import { PasswordField } from '@/components/password.tsx';
import { enter } from '../actions.ts';

type Mode = 'in' | 'up' | 'code' | 'reset';
const TITLE: Record<Mode, string> = { in: 'Sign in', up: 'Create your account', code: 'Get a code by email', reset: 'Choose a new password' }, GO: Record<Mode, string> = { in: 'Sign in', up: 'Create account', code: 'Send me a code', reset: 'Set the new password' };
/** `code`: new accounts need a code. `mail`: forgotten passwords can be reset by email. */
type Rules = { code: boolean; mail: boolean };
export function Enter(rules: Rules) {
  const up = usePathname() === '/signup', [step, setStep] = useState<Mode>('in'), [email, setEmail] = useState(''), mode = up ? 'up' : step, gone = useSearchParams().has('deleted');
  return <div className="grid w-full max-w-[420px] gap-7">{gone && <p role="status" className="rounded-xl bg-raise px-4 py-3">Your account and everything in it is deleted.</p>}
    <nav aria-label="Your account" className="seg !grid grid-cols-2">{[['/login', 'Sign in', !up], ['/signup', 'Create account', up]].map(([to, name, here]) => <Link key={name as string} href={to as string} prefetch scroll={false} aria-current={here ? 'page' : undefined} className="!min-h-12 !border-faint !text-chalk aria-[current=page]:!border-chalk" onClick={() => setStep('in')}>{name}</Link>)}</nav>
    <Ask key={mode} mode={mode} go={setStep} email={email} setEmail={setEmail} {...rules} />
  </div>;
}
function Ask({ mode, go, email, setEmail, code, mail }: Rules & { mode: Mode; go: (m: Mode) => void; email: string; setEmail: (x: string) => void }) {
  const [error, setError] = useState(''), [again, setAgain] = useState(false), [pending, start] = useTransition(), up = mode === 'up';
  const send = (m: Mode, fd: FormData) => {
    setError(''); setAgain(false);
    start(async () => {
      try { const r = await enter(m, fd); if (!r?.ok) return setError(r?.message ?? ''); if (mode === 'code') go('reset'); else setAgain(true); }
      catch (x) { unstable_rethrow(x); setError(navigator.onLine ? 'The server could not be reached. Try again.' : 'You are offline. Try again when you are connected.'); }
    });
  };
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (!pending) send(mode, new FormData(e.currentTarget)); };
  return <form onSubmit={submit} aria-label={TITLE[mode]} className="grid gap-5">
    {(mode === 'code' || mode === 'reset') && <h2 className="!text-3xl">{TITLE[mode]}</h2>}
    {up && <p className="-mb-1 text-soft">Other people with an account here cannot see your records. <Link href="/privacy" className="link">What is stored</Link></p>}
    {mode === 'code' && <p className="-mt-2 text-soft">You can set a new password with it. Your records stay as they are.</p>}
    {mode === 'reset' && <p role="status" className="-mt-2 text-soft">{again ? 'A new code' : 'A code'} is on its way to <strong className="font-semibold break-words text-chalk">{email}</strong>. It works for 5 minutes. Look in the spam folder too.</p>}
    {up && <label className="label">Name<input name="name" className="field" required maxLength={60} autoComplete="name" /></label>}
    <label className={`label ${mode === 'reset' ? 'hidden' : ''}`}>Email<input name="email" type="email" className="field" required maxLength={200} autoComplete={up ? 'email' : 'username'} spellCheck={false} autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} autoFocus={mode === 'code'} /></label>
    {mode === 'reset' && <label className="label">Code from the email<input name="code" className="field !min-h-14 !text-2xl tracking-[.3em]" required inputMode="numeric" autoComplete="one-time-code" pattern="\s*([0-9]\s*){6}" title="The 6 digits from the email" maxLength={12} autoFocus /></label>}
    {mode !== 'code' && <PasswordField name="password" label={mode === 'reset' ? 'New password' : 'Password'} minLength={mode === 'in' ? 1 : 10} maxLength={mode === 'in' ? 200 : 128} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} hint={mode !== 'in' && 'At least 10 characters. Save it in a password manager.'}
      aside={mode === 'in' && mail && <button type="button" className="link py-1 text-sm text-soft" onClick={() => go('code')}>Forgot your password?</button>} />}
    {up && code && <label className="label">Sign-up code<input name="code" className="field" required autoComplete="off" autoCapitalize="none" spellCheck={false} /><span className="hint">Ask the person who runs this site for it.</span></label>}
    {error && <div role="alert"><p className="font-medium text-bad">{error}</p>{mode !== 'reset' && <p>{up ? 'Is that you?' : 'New here?'} <Link href={up ? '/login' : '/signup'} scroll={false} className="link font-semibold" onClick={() => go('in')}>{up ? 'Sign in instead' : 'Create an account'}</Link></p>}</div>}
    <button className="btn btn-now !min-h-13 !text-lg" aria-disabled={pending}>{pending ? 'One moment…' : GO[mode]}</button>
    {(mode === 'code' || mode === 'reset') && <div className="flex flex-wrap gap-x-6">{mode === 'reset' && <button type="button" className="btn btn-text !px-0" onClick={() => { const fd = new FormData(); fd.set('email', email); send('code', fd); }}>Send another code</button>}<button type="button" className="btn btn-text !px-0" onClick={() => go('in')}>Back to sign in</button></div>}
  </form>;
}
