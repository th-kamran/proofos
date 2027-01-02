import { Queue } from '@vercel/queue';
import { deliver, type Note } from '@/lib/remind.ts';
/** Only the queue can call this, see vercel.json. A reminder that is late is dropped, so a few tries are enough. */
export const { POST } = { POST: new Queue({ region: 'sin1' }).handleCallback(async (n: Note) => { console.log('reminder:', n.kind, await deliver(n)); }, { retry: (_e, m) => m.deliveryCount > 4 ? { acknowledge: true } : { afterSeconds: 60 * m.deliveryCount } }) };
