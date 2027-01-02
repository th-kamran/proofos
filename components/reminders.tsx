'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Check, run, toast } from './form.tsx';
import type { Kind } from '@/lib/remind.ts';

type Times = Partial<Record<Kind, string | null>>;
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const BLOCKED = 'This browser blocks notifications from ProofOS. Tap the icon to the left of the address, then Permissions, and allow notifications.';
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise<null>(r => setTimeout(r, 8000, null))]);
/** Makes this device show reminders. The browser asks for permission here, and only after a tap. Returns what went wrong, or nothing. */
async function enable(key: string): Promise<string> {
  if (!able()) return 'This browser cannot show reminders. On an iPhone, add ProofOS to the Home Screen first and open it from there.';
  const answer = await Notification.requestPermission(); if (answer !== 'granted') return answer === 'denied' ? BLOCKED : 'Without your permission no reminder can be shown.';
  const reg = await ready(); if (!reg) return 'The app is still being set up on this device. Reload the page and try again.';
  try {
    const want = bytes(key); let sub = await reg.pushManager.getSubscription(); const has = sub?.options.applicationServerKey; if (sub && has && btoa(String.fromCharCode(...new Uint8Array(has))) !== btoa(String.fromCharCode(...want))) { await sub.unsubscribe(); sub = null; }
    const k = (sub ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want })).toJSON(); return await run('saveDevice', { endpoint: k.endpoint!, p256dh: k.keys!.p256dh, auth: k.keys!.auth }) ? '' : 'This device could not be added.';
  } catch { return 'The notification service of this browser could not be reached. Check the connection and try again.'; }
}
/** Whether this device shows reminders: unknown until the page has looked. */
function useHere() {
  const [here, setHere] = useState<'yes' | 'no' | 'blocked' | 'never' | null>(null);
  useEffect(() => { void (async () => { if (!able()) return setHere('never'); if (Notification.permission === 'denied') return setHere('blocked'); const reg = await navigator.serviceWorker.getRegistration(); setHere(Notification.permission === 'granted' && await reg?.pushManager.getSubscription() ? 'yes' : 'no'); })().catch(() => setHere('no')); }, []);
  return [here, setHere] as const;
}

const ROWS: { kind: Kind; label: string; hint: string; time?: string }[] = [
  { kind: 'plan', label: 'Plan the day', hint: 'Stays away once the plan is locked. From 17:00 on it is about tomorrow.', time: '07:00' },
  { kind: 'review', label: 'Review the day', hint: 'Stays away once the day is closed.', time: '21:00' },
  { kind: 'task', label: 'When a task with a start time begins', hint: 'Stays away if you started it already.' },
];
export function Reminders({ times, publicKey }: { times: Times; publicKey: string }) {
  const [here, setHere] = useHere(), [now, setNow] = useState<Times>(times), [error, setError] = useState(''), any = Object.keys(now).length > 0;
  const on = async () => { if (here === 'yes') return true; setError(''); const wrong = await enable(publicKey); if (wrong) { setError(wrong); if (wrong === BLOCKED) setHere('blocked'); return false; } setHere('yes'); return true; };
  const set = async (kind: Kind, value: string | null | undefined) => { const old = now, next = { ...now }; if (value === undefined) delete next[kind]; else next[kind] = value; setNow(next); if (!(value === undefined || await on()) || !await run('saveReminder', { kind, time: value === undefined ? '' : value ?? 'on' })) setNow(old); };
  return <div className="grid max-w-[620px] gap-5">
    {here === 'never' ? <p className="text-soft">This browser cannot show reminders. On an iPhone, add ProofOS to the Home Screen first and open it from there.</p> : <>
      <div className="rows">{ROWS.map(r => <div key={r.kind} className="flex items-start justify-between gap-4 py-3"><Check checked={r.kind in now} onChange={e => void set(r.kind, e.target.checked ? r.time ?? null : undefined)} label={r.label} hint={r.hint} />
        {r.time && r.kind in now && <input type="time" aria-label={`${r.label}: time`} className="field !min-h-11 !w-auto flex-none !py-1" defaultValue={now[r.kind] ?? r.time} onBlur={e => { if (e.target.value && e.target.value !== now[r.kind]) void set(r.kind, e.target.value); }} />}</div>)}</div>
      {here === 'blocked' && !error && <p className="text-soft">{BLOCKED}</p>}
      {any && here === 'no' && <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><p>Reminders are on, but not on this device.</p><button type="button" className="btn btn-sm" onClick={() => void on()}>Show them here too</button></div>}
      {any && here === 'yes' && <div className="grid justify-items-start gap-2"><button type="button" className="btn btn-sm" onClick={() => void run('testReminder', {})}>Send a test now</button><p className="hint">If nothing arrives within a minute, allow notifications for your browser in the settings of the phone, and take it out of battery saving.</p></div>}</>}
    {error && <p role="alert" className="font-medium text-bad">{error}</p>}
  </div>;
}
/** Asked once, after the first plan is locked. Both answers end it. */
export function AskReminders({ publicKey, children }: { publicKey: string; children?: ReactNode }) {
  const [here] = useHere(), [gone, setGone] = useState(false), [error, setError] = useState('');
  if (gone || here === null || here === 'never' || here === 'blocked') return children ?? null;
  const yes = async () => { const wrong = await enable(publicKey); if (wrong) return setError(wrong); if (await run('saveReminder', { kind: 'plan', time: '07:00' }) && await run('saveReminder', { kind: 'review', time: '21:00' })) { setGone(true); toast('Reminders are on. You can change the times in Settings.'); } };
  return <section className="grid gap-3 rounded-xl bg-raise p-4 sm:p-5"><p><strong className="font-semibold">Two reminders a day?</strong> <span className="text-soft">At 07:00 to plan, and at 21:00 to review. They stay away when it is done already.</span></p>{error && <p role="alert" className="font-medium text-bad">{error}</p>}
    <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-sm !min-h-11" onClick={() => void yes()}>Turn them on</button><button type="button" className="btn btn-text btn-sm !min-h-11" onClick={() => { setGone(true); void run('noReminders', {}); }}>No, thanks</button></div></section>;
}
