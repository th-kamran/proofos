'use client';
import { useState, useTransition } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { removeAccount } from '@/app/actions.ts';
import { Confirm, Do, Field, Form, Submit } from '@/components/form.tsx';
import { useForget } from '@/components/device.tsx';
import { PasswordField } from '@/components/password.tsx';
import { Block } from '@/components/ui.tsx';

/** `mail`: Neon Auth is set up. `moved`: it already keeps this account's password. `confirmed`: a code from this inbox was entered once. */
export function Account({ email, mail, moved, confirmed }: { email: string; mail: boolean; moved: boolean; confirmed: boolean }) {
  return <div className="grid gap-8"><p className="text-soft">Signed in as <strong className="font-semibold text-chalk">{email}</strong>.</p>
    {mail && (!moved ? <Form op="moveToNeon" reset className="grid max-w-[420px] justify-items-start gap-4"><div><h3>Let a forgotten password be reset by email</h3><p className="text-soft">Enter your password once to turn this on. Neon Auth keeps the password from then on.</p></div><div className="w-full"><PasswordField name="password" label="Password" autoComplete="current-password" /></div><Submit className="btn" busy="Turning it on">Turn it on</Submit></Form>
      : <Inbox email={email} confirmed={confirmed} />)}
    <Form op="changePassword" reset className="grid gap-5"><h3>Change the password</h3><input type="text" name="username" autoComplete="username" defaultValue={email} hidden readOnly /><div className="grid gap-5 sm:grid-cols-2"><PasswordField name="current" label="Current password" autoComplete="current-password" /><PasswordField name="next" label="New password" minLength={10} maxLength={128} autoComplete="new-password" hint="At least 10 characters. Other devices are signed out." /></div><div><Submit className="btn" busy="Changing">Change password</Submit></div></Form>
    <div><Confirm op="signOutOthers" label="Sign out on every other device" className="btn" question="Sign out on every other device?" yes="Sign them out"><p className="text-soft">You stay signed in here.</p></Confirm></div></div>;
}
function Inbox({ email, confirmed }: { email: string; confirmed: boolean }) {
  const [sent, setSent] = useState(false);
  if (confirmed) return <p className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-3"><Block state="verified" className="mt-0.5" />Your email is confirmed, so a forgotten password can be reset.</p>;
  return <div className="grid max-w-[420px] gap-4"><div className="grid grid-cols-[18px_minmax(0,1fr)] gap-x-3"><Block state="planned" className="mt-0.5" /><div><h3>Confirm your email</h3><p className="text-soft">A forgotten password can only be reset if mail to {email} really reaches you.</p></div></div>
    {sent ? <Form op="confirmEmail" className="grid justify-items-start gap-4"><Field label="Code from the email" hint="It works for 5 minutes. Look in the spam folder too." className="w-full"><input name="code" className="field !min-h-14 !text-2xl tracking-[.3em]" required inputMode="numeric" autoComplete="one-time-code" pattern="\s*([0-9]\s*){6}" title="The 6 digits from the email" maxLength={12} autoFocus /></Field><Submit className="btn" busy="Checking">Confirm</Submit></Form>
      : <div><Do op="sendConfirmCode" className="btn" busy="Sending" onDone={() => setSent(true)}>Send me a code</Do></div>}</div>;
}
/** Asks for the password, because a phone that is lying around unlocked should not be enough to lose a year of records. */
export function DeleteAccount({ mail }: { mail: boolean }) {
  const [error, setError] = useState(''), [busy, start] = useTransition(), forget = useForget();
  return <form className="grid gap-5" onSubmit={e => { e.preventDefault(); const fd = new FormData(e.currentTarget); if (!busy) start(async () => { setError(''); try { const r = await removeAccount(fd); if (!r?.ok) setError(r?.message ?? ''); } catch (x) { await forget(); unstable_rethrow(x); setError('The server could not be reached, so nothing was deleted. Try again.'); } }); }}>
    <p className="text-lg leading-snug">Every goal, plan, review, photo and file is deleted at once, and private links stop working. This cannot be undone.</p>
    <ul className="grid list-disc gap-1.5 pl-5 text-soft"><li>Download your records first if you may want them later.</li><li>Copies in the daily backups are gone after two weeks, and in the monthly ones after a year.</li>{mail && <li>Your email address stays with the sign-in service until the person who runs this site removes it there. It opens nothing any more.</li>}</ul>
    <a href="/api/export" download className="btn justify-self-start">Download my records</a>
    <PasswordField name="password" label="Your password" autoComplete="current-password" />
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
    <div className="sheet-foot"><button className="btn flex-1 !border-bad !text-bad" aria-disabled={busy}>{busy ? 'Deleting…' : 'Delete my account for good'}</button></div>
  </form>;
}
