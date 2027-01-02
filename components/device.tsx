'use client';
import { useEffect, useState, useSyncExternalStore, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { leave } from '@/app/actions.ts';
import { run, toast } from './form.tsx';
import { Sheet, useSheet } from './overlay.tsx';
import { discard, forget, LATER, look, sendKept, useKept } from './outbox.ts';
import { clock } from '@/lib/dates.ts';

const net = { on: (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, off: () => !navigator.onLine };
export const useOffline = () => useSyncExternalStore(net.on, net.off, () => false);
const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`;

/** Starts the service worker and says plainly when there is no connection, how old the page is, and what has not been sent yet. */
export function Device() {
  const kept = useKept(), off = useOffline(), router = useRouter(), sheet = useSheet(), [copy, setCopy] = useState<string | null>(null), refused = kept.filter(k => k.error).length;
  useEffect(() => {
    const sw = navigator.serviceWorker, at = Number(document.documentElement.dataset.copy); if (at) setCopy(clock(new Date(at))); void look();
    const heard = (e: MessageEvent) => { if (e.data?.type !== 'outbox') return; void look(); if (e.data.sent) { toast(e.data.sent === 1 && e.data.message ? e.data.message : `${things(e.data.sent)} ${e.data.sent === 1 ? 'was' : 'were'} sent.`); router.refresh(); } };
    const back = () => { if (document.visibilityState === 'visible' && navigator.onLine) void look().then(l => { if (l.some(k => !k.error)) void sendKept(); }); };
    const online = () => { if (document.documentElement.dataset.copy) { delete document.documentElement.dataset.copy; setCopy(null); router.refresh(); } back(); };
    sw?.addEventListener('message', heard); addEventListener('online', online); document.addEventListener('visibilitychange', back);
    if (process.env.NODE_ENV === 'production') sw?.register('/sw.js', { updateViaCache: 'none' }).then(back).catch(() => {});
    return () => { sw?.removeEventListener('message', heard); removeEventListener('online', online); document.removeEventListener('visibilitychange', back); };
  }, [router]);
  if (!off && !copy && !kept.length) return null;
  const say = refused ? `${things(refused)} could not be saved.` : kept.length ? `${things(kept.length)} ${kept.length === 1 ? 'waits' : 'wait'} on this device${off ? '. Sent when you are online.' : ' to be sent.'}` : off ? 'Offline. What you finish and prove is kept on this device and sent later.' : 'This copy may be out of date.';
  return <div role="status" className="bg-raise px-4 pt-[env(safe-area-inset-top,0px)] sm:px-8 xl:px-10"><div className="mx-auto flex min-h-12 max-w-[1160px] items-center justify-between gap-4 py-2 text-[15px] leading-snug"><p>{copy && <strong className="font-semibold">As it was at {copy}. </strong>}{say}</p>{kept.length > 0 && <button type="button" className="link flex-none py-1" onClick={sheet.show}>Show</button>}</div>
    <Sheet open={sheet.open} hide={sheet.hide} title="Not sent yet"><ul className="rows">{kept.map(k => <li key={k.id} className="grid gap-1 py-3.5"><strong className="font-semibold">{LATER[k.op]}{k.title && `: ${k.title}`}</strong><span className="text-sm text-soft">Kept at {clock(new Date(k.at))}</span>{k.error && <span className="font-medium text-bad">{k.error}</span>}
      <div className="-ml-2.5"><Discard id={k.id} /></div></li>)}</ul><div className="sheet-foot"><button type="button" className="btn btn-now flex-1" aria-disabled={off} onClick={() => { if (!off) void sendKept(); }}>{off ? 'Waiting for a connection' : 'Send now'}</button></div></Sheet></div>;
}
function Discard({ id }: { id: string }) { const [sure, setSure] = useState(false); return <button type="button" className={`btn btn-text btn-sm ${sure ? '!text-bad' : ''}`} onClick={() => sure ? void discard(id) : setSure(true)}>{sure ? 'Delete it for good' : 'Delete'}</button>; }

/** Takes everything of this person off this device: copies, kept photos and reminders. */
export const useForget = () => async () => { try { const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); await sub?.unsubscribe(); } catch { /* no reminders here */ } await forget(); };
/** Leaves nothing behind on this device. */
export function useSignOut() {
  const kept = useKept(), [, start] = useTransition();
  return () => start(async () => {
    if (kept.length && !confirm(`${things(kept.length)} on this device ${kept.length === 1 ? 'is' : 'are'} not sent yet. Signing out deletes ${kept.length === 1 ? 'it' : 'them'}.`)) return;
    try { const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (sub) { await run('dropDevice', { endpoint: sub.endpoint }); await sub.unsubscribe(); } } catch { /* no reminders here */ }
    await forget(); await leave();
  });
}
export const SignOut = ({ className, children }: { className?: string; children: ReactNode }) => <button type="button" className={className} onClick={useSignOut()}>{children}</button>;

/* Putting the app on the home screen. The browser offers it once, early, so the offer is kept until it is wanted. */
type Offer = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let offer: Offer | null = null; const ears = new Set<() => void>(), say = () => ears.forEach(f => f());
if (typeof window !== 'undefined') { addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e as Offer; say(); }); addEventListener('appinstalled', () => { offer = null; say(); }); }
export const useInstall = () => useSyncExternalStore(f => { ears.add(f); return () => { ears.delete(f); }; }, () => offer, () => null);
export function Install({ className = 'btn', children }: { className?: string; children: ReactNode }) {
  const can = useInstall(); return can && <button type="button" className={className} onClick={async () => { await can.prompt(); await can.userChoice; offer = null; say(); }}>{children}</button>;
}
