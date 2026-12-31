import test, { before } from 'node:test';
import assert from 'node:assert/strict';
// Tests never touch DATABASE_URL. To run them on a real server, point TEST_DATABASE_URL at an empty, migrated database.
process.env.PROOFOS_DATA = 'memory://'; process.env.SIGNUP_CODE = 'letmein'; delete process.env.DATABASE_URL;
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { q } = await import('../lib/db.ts'), A = await import('../lib/auth.ts'), O = await import('../lib/ops.ts'), P = await import('../lib/plans.ts'), { getGoals } = await import('../lib/queries.ts');
const shape = (id: string, o = {}) => ({ id, type: 'rectangle', version: 1, versionNonce: 7, isDeleted: false, note: 'a \u0000 and a \\u0000', ...o });
const board = (base: number, ...elements: object[]) => ({ base, background: '#ffffff', grid: false, elements });
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1]);
let a: string, b: string, g: string;
before(async () => {
  const join = async (name: string, code: string) => (await A.userForToken(await A.signUp({ email: `${name}@test.dev`, password: 'correct horse', name, code, ip: '0' })))!.id;
  await assert.rejects(join('a', ''), /not right/); // a code that is set applies to the first account too
  a = await join('a', 'letmein'); b = await join('b', 'letmein');
  g = await O.saveGoal(a, { level: 'year', category: 'business', title: 'Launch the brand', done_definition: 'Ten paid orders delivered', due_date: '2027-12-31' });
});

test('a board is saved whole, and a second device cannot overwrite the first', async () => {
  assert.deepEqual(await P.loadPlan(a, g), { version: 0, background: null, grid: false, elements: [], files: [] });
  assert.equal((await getGoals(a))[0].has_plan, false);
  assert.equal((await P.savePlan(a, g, board(0, shape('one'), shape('gone', { isDeleted: true }))))!.version, 1);
  const saved = await P.loadPlan(a, g); assert.ok(saved && saved !== 'same'); assert.deepEqual(saved.elements[0], shape('one'));
  assert.equal(await P.loadPlan(a, g, 1), 'same');
  assert.equal(await P.savePlan(a, g, board(0, shape('two'))), null);
  assert.equal(((await P.loadPlan(a, g)) as any).elements[0].id, 'one');
  assert.equal((await P.savePlan(a, g, board(1, shape('one'), shape('two'))))!.version, 2);
  const both = await Promise.all([P.savePlan(a, g, board(2, shape('x'))), P.savePlan(a, g, board(2, shape('y')))]); assert.equal(both.filter(Boolean).length, 1);
  assert.equal((await getGoals(a))[0].has_plan, true);
  await assert.rejects(P.savePlan(a, g, { base: 3, elements: 'x' }));
});
test('a plan and its pictures belong to one person', async () => {
  assert.equal(await P.loadPlan(b, g), null); assert.equal(await P.getPlanGoal(b, g), null); assert.equal(await P.loadPlan(a, 'nope'), null);
  await assert.rejects(P.savePlan(b, g, board(0, shape('one'))), /could not be found/);
  await P.savePicture(a, g, 'pic', PNG); assert.equal((await P.loadPicture(a, g, 'pic'))!.mime, 'image/png');
  assert.equal(await P.loadPicture(b, g, 'pic'), undefined); await assert.rejects(P.savePicture(b, g, 'pic2', PNG), /could not be found/);
  await P.saveLibrary(a, [{ id: 'l1', elements: [shape('s')] }]); assert.equal((await P.loadLibrary(a)).length, 1); assert.equal((await P.loadLibrary(b)).length, 0);
});
test('pictures are checked by content, and removed a day after they leave the board', async () => {
  const text = (s: string) => new TextEncoder().encode(s);
  await assert.rejects(P.savePicture(a, g, 'bad', text('<html><script>1</script>')), /format/); await assert.rejects(P.savePicture(a, g, '../x', PNG), /format/);
  await P.savePicture(a, g, 'svg', text('<svg xmlns="http://www.w3.org/2000/svg"/>')); assert.equal((await P.loadPicture(a, g, 'svg'))!.mime, 'image/svg+xml');
  const now = async () => ((await P.loadPlan(a, g)) as any).version as number;
  await P.savePlan(a, g, board(await now(), shape('p', { type: 'image', fileId: 'pic' }))); assert.ok(await P.loadPicture(a, g, 'svg'));
  await q(`update plan_files set created_at = now() - interval '2 days'`);
  const r = await P.savePlan(a, g, board(await now(), shape('p', { type: 'image', fileId: 'pic', isDeleted: true }))); assert.deepEqual(r!.files, ['pic']);
});
test('the plan of a closed goal stays readable but cannot change', async () => {
  await O.setGoalStatus(a, g, 'achieved');
  const p = (await P.loadPlan(a, g)) as any; assert.equal(p.elements.length, 1);
  await assert.rejects(P.savePlan(a, g, board(p.version, shape('z'))), /closed/); await assert.rejects(P.savePicture(a, g, 'late', PNG), /closed/);
});
