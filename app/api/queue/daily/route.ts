import { Queue } from '@vercel/queue';
import { daily } from '@/lib/daily.ts';
export const maxDuration = 300;
/** Shortly after midnight in Nepal, see vercel.json. Only the queue can call this. */
export const { POST } = { POST: new Queue({ region: 'sin1' }).handleCallback(async () => { await daily(); }, { retry: (_e, m) => m.deliveryCount > 6 ? { acknowledge: true } : { afterSeconds: 300 * m.deliveryCount } }) };
