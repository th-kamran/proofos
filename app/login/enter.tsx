'use client';
import { useState, useTransition, type FormEvent } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { enter } from '../actions.ts';
export function Enter({ first, code }: { first: boolean; code: boolean }) {
  const [up, setUp] = useState(first), [error, setError] = useState(''), [pending, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (pending) return;
    const fd = new FormData(e.currentTarget); setError('');
    start(async () => { try { const r = await enter(up ? 'up' : 'in', fd); if (!r?.ok) setError(r?.message ?? ''); } catch (x) { unstable_rethrow(x); setError('The server could not be reached. Try again.'); } });
  };
  return <form onSubmit={submit} className="panel grid gap-4">
    <h2>{up ? 'Create your account' : 'Sign in'}</h2>
    {first && <p className="hint">This is the first account on this system. {code ? 'It needs the sign-up code that was set for this app.' : 'After you create it, nobody else can sign up unless you set a sign-up code.'}</p>}
    {up && <label className="label">Name<input name="name" className="field" required maxLength={60} autoComplete="name" /></label>}
    <label className="label">Email<input name="email" type="email" className="field" required maxLength={200} autoComplete="username" /></label>
    <label className="label">Password<input name="password" type="password" className="field" required minLength={up ? 10 : 1} maxLength={200} autoComplete={up ? 'new-password' : 'current-password'} />{up && <span className="hint">At least 10 characters. There is no email reset, so save it in a password manager.</span>}</label>
    {up && code && <label className="label">Sign-up code<input name="code" className="field" required autoComplete="off" /></label>}
    <button className="btn btn-main" aria-disabled={pending}>{pending ? 'One moment' : up ? 'Create account' : 'Sign in'}</button>
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
    {!first && code && <button type="button" className="btn btn-text" onClick={() => { setUp(!up); setError(''); }}>{up ? 'I already have an account' : 'Create an account with a code'}</button>}
  </form>;
}
