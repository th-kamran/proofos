// Two programs with the embedded database open at once destroy it. The first one holds a local socket, which the system frees when that program ends, even after a crash.
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { realpath, rm } from 'node:fs/promises';
import { createConnection, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';

const windows = process.platform === 'win32';
const answers = (at: string) => new Promise<boolean>(ok => { const c = createConnection(at, () => { c.destroy(); ok(true); }); c.on('error', () => ok(false)); });

/** Reserves the folder for this program and returns the function that frees it. */
export async function claim(dir: string): Promise<() => void> {
  const id = 'proofos-' + createHash('sha256').update((await realpath(dir)).toLowerCase()).digest('hex').slice(0, 24);
  const at = windows ? `\\\\.\\pipe\\${id}` : join(tmpdir(), id), end = Date.now() + 3000; // A program that is just closing gets a moment to finish.
  for (;;) {
    const held = createServer(c => c.destroy());
    try { held.listen(at); await once(held, 'listening'); held.unref(); return () => held.close(); }
    catch (e: any) {
      if (e.code !== 'EADDRINUSE') throw e;
      if (!windows && !(await answers(at))) await rm(at, { force: true }); // Left behind by a crash.
      else if (Date.now() > end) throw new Error('These records are open in another program. Stop ProofOS first, then try again.');
      else await pause(150);
    }
  }
}
