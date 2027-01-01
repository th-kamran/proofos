import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { startNeonAuth } from './help/neon-auth.ts';
process.env.PROOFOS_DATA = 'memory://'; process.env.DATABASE_URL = ''; delete process.env.SIGNUP_CODE; delete process.env.NEON_AUTH_BASE_URL;
const A = await import('../lib/auth.ts'), { q } = await import('../lib/db.ts'), cloud = await startNeonAuth();
after(() => cloud.stop());
const here = { ip: '9', origin: 'http://localhost:4330' }, user = async (email: string) => (await q('select * from users where email = $1', [email]))[0], who = async (t: string) => (await A.userForToken(t))?.email;
const old = 'the old password', fresh = 'a brand new password';

test('an account from before Neon Auth moves over when its owner signs in, and keeps its records', async () => {
  const before = await A.signUp({ email: 'me@test.dev', password: old, name: 'Me', code: '', ...here }), { id } = await user('me@test.dev');
  process.env.NEON_AUTH_BASE_URL = cloud.url;
  assert.equal(await who(before), 'me@test.dev'); // whoever is signed in stays signed in
  await assert.rejects(A.signIn({ email: 'me@test.dev', password: 'not this one', ...here }), /do not match/);
  assert.equal(cloud.db.user.length, 0);
  assert.equal(await who(await A.signIn({ email: 'ME@test.dev', password: old, ...here })), 'me@test.dev');
  const u = await user('me@test.dev');
  assert.deepEqual([u.id, u.password_hash, u.auth_id, cloud.db.user.length], [id, null, cloud.db.user[0].id, 1]);
  assert.equal(await who(await A.signIn({ email: 'me@test.dev', password: old, ...here })), 'me@test.dev'); // now checked by Neon Auth
  await assert.rejects(A.signIn({ email: 'me@test.dev', password: 'not this one', ...here }), /do not match/);
});
test('a forgotten password is replaced with a code from an email, and everyone else is signed out', async () => {
  const elsewhere = await A.signIn({ email: 'me@test.dev', password: old, ...here });
  await assert.rejects(A.sendResetCode({ email: 'nobody@test.dev', ...here }), /no account with this email/); assert.equal(cloud.codes.size, 0); // says so, instead of letting them wait for an email
  await A.sendResetCode({ email: 'me@test.dev', ...here });
  const code = cloud.codes.get('forget-password:me@test.dev')!; assert.match(code, /^\d{6}$/);
  const reset = (code: string, password = fresh) => A.resetPassword({ email: 'me@test.dev', code, password, ...here });
  await assert.rejects(reset(code === '000000' ? '111111' : '000000'), /not right/); await assert.rejects(reset('12'), /6 digits/); await assert.rejects(reset(code, 'short'), /at least 10/);
  const t = await reset(`${code.slice(0, 3)} ${code.slice(3)}`);
  assert.equal(await who(t), 'me@test.dev'); assert.equal(await who(elsewhere), undefined);
  assert.equal((await A.userForToken(t))!.email_confirmed, true); // the code proved that the inbox is theirs
  await assert.rejects(reset(code), /not right|expired/); // a code works once
  await assert.rejects(A.signIn({ email: 'me@test.dev', password: old, ...here }), /do not match/);
});
test('changing the password needs the current one', async () => {
  const mine = await A.signIn({ email: 'me@test.dev', password: fresh, ...here }), other = await A.signIn({ email: 'me@test.dev', password: fresh, ...here }), { id } = await user('me@test.dev');
  await assert.rejects(A.changePassword(id, 'wrong one', 'another password', mine, here.origin), /current password is not right/);
  await A.changePassword(id, fresh, 'another password', mine, here.origin);
  assert.deepEqual([await who(mine), await who(other)], ['me@test.dev', undefined]);
  await A.signIn({ email: 'me@test.dev', password: 'another password', ...here });
});
test('a Neon Auth account opens nothing by itself, and never takes over an account by email alone', async () => {
  process.env.SIGNUP_CODE = 'join'; process.env.NEON_AUTH_BASE_URL = '';
  await A.signUp({ email: 'sam@test.dev', password: old, name: 'Sam', code: 'join', ...here }); process.env.NEON_AUTH_BASE_URL = cloud.url;
  const { neon } = await import('../lib/neon.ts');
  await neon(here.origin).signUp('sam@test.dev', 'the thief chose this', 'Thief'); await neon(here.origin).signUp('stranger@test.dev', 'some long password', 'Stranger');
  await assert.rejects(A.signIn({ email: 'sam@test.dev', password: 'the thief chose this', ...here }), /no ProofOS account/);
  await assert.rejects(A.signIn({ email: 'stranger@test.dev', password: 'some long password', ...here }), /no ProofOS account/);
  assert.equal(await who(await A.signIn({ email: 'sam@test.dev', password: old, ...here })), 'sam@test.dev'); // the real owner still gets in
  assert.equal((await user('sam@test.dev')).auth_id, null);
  await A.sendResetCode({ email: 'sam@test.dev', ...here });
  await A.resetPassword({ email: 'sam@test.dev', code: cloud.codes.get('forget-password:sam@test.dev'), password: fresh, ...here }); // and takes the Neon Auth account back with a code
  assert.ok((await user('sam@test.dev')).auth_id); await assert.rejects(A.signIn({ email: 'sam@test.dev', password: 'the thief chose this', ...here }), /do not match/);
});
test('new accounts follow the app\'s own rules', async () => {
  const join = (email: string, code: string, password = old) => A.signUp({ email, password, name: 'New', code, ...here }), n = cloud.db.user.length;
  await assert.rejects(join('new@test.dev', 'wrong'), /sign-up code/); await assert.rejects(join('me@test.dev', 'join'), /already exists/); assert.equal(cloud.db.user.length, n);
  assert.equal(await who(await join('new@test.dev', 'join')), 'new@test.dev'); assert.equal((await user('new@test.dev')).password_hash, null);
  delete process.env.SIGNUP_CODE; // without one, anyone can join
  assert.equal(await who(await join('late@test.dev', '')), 'late@test.dev'); await assert.rejects(join('LATE@test.dev', '', 'a different password'), /already exists/); assert.equal(cloud.db.user.length, n + 2);
  await A.signIn({ email: 'late@test.dev', password: old, ...here }); await assert.rejects(A.signIn({ email: 'late@test.dev', password: 'a different password', ...here }), /do not match/); // the second attempt changed nothing
});
test('a confirmed email is remembered', async () => {
  const t = await A.signIn({ email: 'new@test.dev', password: old, ...here }), u = (await A.userForToken(t))!; assert.deepEqual([u.in_neon, u.email_confirmed], [true, false]);
  await A.sendConfirmCode(u, here.origin); await assert.rejects(A.confirmEmail(u, 'abc', here.origin), /6 digits/);
  await A.confirmEmail(u, cloud.codes.get('email-verification:new@test.dev'), here.origin); assert.equal((await A.userForToken(t))!.email_confirmed, true);
});
test('when Neon Auth is down, signed-in people stay signed in and the app says what is wrong', async () => {
  const t = await A.signIn({ email: 'new@test.dev', password: old, ...here }); cloud.state.down = true;
  assert.equal(await who(t), 'new@test.dev'); await assert.rejects(A.signIn({ email: 'new@test.dev', password: old, ...here }), /cannot be reached/);
  await cloud.stop(); await assert.rejects(A.signIn({ email: 'new@test.dev', password: old, ...here }), /cannot be reached/);
});
