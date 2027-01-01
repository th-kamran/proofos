// Usage: npm run reset-password -- you@example.com   (set DATABASE_URL first to reset an online account)
import { randomBytes } from 'node:crypto';
import { q } from '../lib/db.ts';
import { hashPassword } from '../lib/auth.ts';
process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
const email = process.argv[2]?.toLowerCase(), pw = randomBytes(9).toString('base64url');
if (!email) { console.log('Say whose password to reset: npm run reset-password -- you@example.com'); process.exit(1); }
const [u] = await q('select id, auth_id from users where email = $1', [email]);
if (!u) console.log('No account with that email.');
else if (u.auth_id) console.log('Neon Auth keeps the password of this account. Choose "Forgot your password?" on the sign-in page to get a code by email.');
else {
  await q('update users set password_hash = $2 where id = $1', [u.id, await hashPassword(pw)]); await q('delete from sessions where user_id = $1', [u.id]);
  console.log(`Temporary password: ${pw}\nSign in with it, then change it in Settings.`);
}
process.exit(0);
