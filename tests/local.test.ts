import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('local records survive a crash and cannot be opened by two programs at once', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'proofos-test-')), env = { ...process.env, PROOFOS_DATA: dir, DATABASE_URL: '' };
  const program = (code: string) => {
    const p = spawn(process.execPath, ['-e', `import('./lib/db.ts').then(async ({ q }) => { ${code} }).catch(e => { console.log(e.message); process.exit(1); })`], { env, stdio: ['ignore', 'pipe', 'inherit'] });
    let said = ''; p.stdout.on('data', d => said += d);
    return { p, ended: once(p, 'exit').then(() => said.trim()) };
  };
  const count = `console.log((await q('select name from users')).map(u => u.name).join()); process.exit(0);`;
  const app = program(`await q("insert into users (email, name, password_hash) values ('a@test.dev', 'Saved', 'x')"); console.log('ready'); setInterval(() => {}, 1000);`);
  await once(app.p.stdout!, 'data');
  assert.match(await program(count).ended, /open in another program/);
  app.p.kill('SIGKILL'); await app.ended;
  assert.equal(await program(count).ended, 'Saved');
  await rm(dir, { recursive: true, force: true });
});
