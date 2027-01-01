'use client';
import { useRef, useState, useTransition, type FormEvent } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { PasswordField } from '@/components/password.tsx';
import { enter } from '../actions.ts';

type Mode = 'in' | 'up' | 'code' | 'reset';
const TITLE: Record<Mode, string> = { in: 'Sign in', up: 'Create your account', code: 'Get a code by email', reset: 'Choose a new password' }, GO: Record<Mode, string> = { in: 'Sign in', up: 'Create account', code: 'Send me a code', reset: 'Set the new password' };
/** `first`: nobody has an account yet. `code`: new accounts need a code. `mail`: forgotten passwords can be reset by email. */
export function Enter({ first, code, mail }: { first: boolean; code: boolean; mail: boolean }) {
  const [mode, setMode] = useState<Mode>(first ? 'up' : 'in'), [email, setEmail] = useState(''), [error, setError] = useState(''), [note, setNote] = useState(''), [pending, start] = useTransition(), form = useRef<HTMLFormElement>(null);
  const go = (m: Mode) => { setMode(m); setError(''); setNote(''); };
  const send = (m: Mode, fd: FormData) => {
    setError(''); setNote('');
    start(async () => {
      try { const r = await enter(m, fd); if (!r?.ok) return setError(r?.message ?? ''); if (m === 'code') { setMode('reset'); setNote(`If ${email} has an account, a code is on its way. It works for 5 minutes. Look in the spam folder too.`); } }
      catch (x) { unstable_rethrow(x); setError(navigator.onLine ? 'The server could not be reached. Try again.' : 'You are offline. Try again when you are connected.'); }
    });
  };
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (!pending) send(mode, new FormData(e.currentTarget)); };
  return <form ref={form} onSubmit={submit} className="grid w-full max-w-[420px] gap-5">
    <h2 className="!text-3xl">{TITLE[mode]}</h2>
    {first && mode === 'up' && <p className="-mt-2 text-soft">This is the first account here. {code ? 'It needs the sign-up code that was set for this app.' : 'After you create it, nobody else can sign up unless you set a sign-up code.'}</p>}
    {mode === 'code' && <p className="-mt-2 text-soft">You can set a new password with it. Your records stay as they are.</p>}
    {note && <p role="status" className="-mt-2 text-soft">{note}</p>}
    {mode === 'up' && <label className="label">Name<input name="name" className="field" required maxLength={60} autoComplete="name" /></label>}
    <label className={`label ${mode === 'reset' ? 'hidden' : ''}`}>Email<input name="email" type="email" className="field" required maxLength={200} autoComplete="username" spellCheck={false} autoCapitalize="none" value={email} onChange={e => setEmail(e.target.value)} /></label>
    {mode === 'reset' && <label className="label">Code from the email<input name="code" className="field !min-h-14 !text-2xl tracking-[.3em]" required inputMode="numeric" autoComplete="one-time-code" pattern="\s*([0-9]\s*){6}" title="The 6 digits from the email" maxLength={12} autoFocus /></label>}
    {mode !== 'code' && <PasswordField key={mode} name="password" label={mode === 'reset' ? 'New password' : 'Password'} minLength={mode === 'in' ? 1 : 10} maxLength={mode === 'in' ? 200 : 128} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} hint={mode !== 'in' && 'At least 10 characters. Save it in a password manager.'}
      aside={mode === 'in' && mail && <button type="button" className="link py-1 text-sm text-soft" onClick={() => go('code')}>Forgot your password?</button>} />}
    {mode === 'up' && code && <label className="label">Sign-up code<input name="code" className="field" required autoComplete="off" /></label>}
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
    <button className="btn btn-now !min-h-13 !text-lg" aria-disabled={pending}>{pending ? 'One moment…' : GO[mode]}</button>
    <div className="flex flex-wrap gap-x-6">{mode === 'reset' && <button type="button" className="btn btn-text !px-0" onClick={() => { const fd = new FormData(); fd.set('email', email); send('code', fd); }}>Send another code</button>}
      {(mode === 'code' || mode === 'reset') && <button type="button" className="btn btn-text !px-0" onClick={() => go('in')}>Back to sign in</button>}
      {!first && code && (mode === 'in' || mode === 'up') && <button type="button" className="btn btn-text !px-0" onClick={() => go(mode === 'up' ? 'in' : 'up')}>{mode === 'up' ? 'I already have an account' : 'Create an account with a code'}</button>}</div>
  </form>;
}
