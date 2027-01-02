// Does something at a set time, also when nobody has the app open. Online that is a queue that holds a message back until it is due.
import type { Note } from './remind.ts';

/** A message goes back to the version of the site that sent it, even if a newer one is live by then. That is fine, because every night the live version sends the reminders of the next day. */
const online = async () => { const { QueueClient } = await import('@vercel/queue'); return new QueueClient({ region: 'sin1' }); };
export async function later(note: Note, due: Date) {
  const wait = Math.max(0, Math.round((due.getTime() - Date.now()) / 1000));
  if (process.env.VERCEL) { await (await online()).send('reminders', note, { delaySeconds: wait, retentionSeconds: wait + 2 * 3600 }); return; }
  setTimeout(() => void import('./remind.ts').then(m => m.deliver(note)).catch(e => console.error('Reminder failed:', e)), wait * 1000).unref(); // on your own computer, while the app runs
}
