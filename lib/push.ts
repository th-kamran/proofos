// Messages to phones and browsers through their own push services. The app makes its own pair of keys, so there is nothing to set up.
import * as webpush from 'web-push';
import { z } from 'zod';
import { q } from './db.ts';
import { UserError } from './errors.ts';

export type Push = { title: string; body: string; url: string; tag: string };
type Keys = { publicKey: string; privateKey: string };
let mine: Promise<Keys> | undefined;
const keys = () => mine ??= (async () => {
  const have = async () => (await q<{ value: Keys }>(`select value from app_keys where name = 'push'`))[0]?.value;
  return await have() ?? (await q(`insert into app_keys (name, value) values ('push', $1) on conflict do nothing`, [JSON.stringify(webpush.generateVAPIDKeys())]), (await have())!);
})().catch(e => { mine = undefined; throw e; });
export const publicKey = async () => (await keys()).publicKey;

/** Only the push services of real browsers. Anything else would let a stranger make this server call an address of their choice. */
const SERVICES = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const Device = z.object({
  endpoint: z.string().max(1000).refine(s => { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && SERVICES.test(u.hostname); } catch { return false; } }),
  p256dh: z.string().regex(/^[\w-]{80,100}$/), auth: z.string().regex(/^[\w-]{20,30}$/),
});
export async function saveDevice(uid: string, input: unknown) {
  const d = Device.safeParse(input); if (!d.success) throw new UserError('This browser cannot receive reminders.');
  await q(`insert into push_subscriptions (endpoint, user_id, p256dh, auth) values ($1,$2,$3,$4) on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`, [d.data.endpoint, uid, d.data.p256dh, d.data.auth]);
  await q('delete from push_subscriptions where user_id = $1 and endpoint not in (select endpoint from push_subscriptions where user_id = $1 order by created_at desc limit 10)', [uid]);
}
export const dropDevice = (uid: string, endpoint: unknown) => q('delete from push_subscriptions where user_id = $1 and endpoint = $2', [uid, String(endpoint)]);
export const devices = async (uid: string): Promise<number> => (await q('select count(*)::int as n from push_subscriptions where user_id = $1', [uid]))[0].n;

/** Replaced in tests. */
export const wire = { send: webpush.sendNotification };
/** Sends to every device of a person and says how many took it. Devices that are gone are forgotten. Fails only when nobody could be reached for a reason that may pass. */
export async function push(uid: string, p: Push): Promise<number> {
  const list = await q('select endpoint, p256dh, auth from push_subscriptions where user_id = $1', [uid]); if (!list.length) return 0;
  const vapidDetails = { subject: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'localhost'}`, ...await keys() }; let sent = 0, trouble: unknown;
  await Promise.all(list.map(async d => {
    try { await wire.send({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(p), { vapidDetails, TTL: 5400, urgency: 'high', timeout: 10_000 }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await q('delete from push_subscriptions where endpoint = $1', [d.endpoint]); else trouble = e; }
  }));
  if (!sent && trouble) throw trouble;
  return sent;
}
