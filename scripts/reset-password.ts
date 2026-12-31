// Usage: npm run reset-password -- you@example.com   (set DATABASE_URL first to reset an online account)
import { randomBytes } from 'node:crypto';
import { q } from '../lib/db.ts';
import { hashPassword } from '../lib/auth.ts';
process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
const email = process.argv[2]?.toLowerCase(), pw = randomBytes(9).toString('base64url');
if (!email) { console.log('Say whose password to reset: npm run reset-password -- you@example.com'); process.exit(1); }
const [u] = await q('update users set password_hash = $2 where email = $1 returning id', [email, await hashPassword(pw)]);
if (u) { await q('delete from sessions where user_id = $1', [u.id]); console.log(`Temporary password: ${pw}\nSign in with it, then change it in Settings.`); } else console.log('No account with that email.');
process.exit(0);
