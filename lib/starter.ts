// Kamran's 2027 objectives, offered once on an empty Goals page.
import { tx } from './db.ts';
import { saveGoal } from './ops.ts';
import { UserError } from './errors.ts';
const Y = '2027-12-31', Q1 = '2027-03-31';
const STARTER = [
  [{ category: 'academics', title: 'Reach the top 10 academically', done_definition: 'An official result shows a class rank of 10 or better.', metric_name: 'Class rank', metric_start: 224, metric_target: 10 }, { title: 'Build a base in understanding, practice and revision', done_definition: 'Each subject has solved practice sets, a mistake list and one full revision in the vault.' }],
  [{ category: 'business', title: 'Build Zeyks into a functioning, profitable business', done_definition: 'Zeyks has paying customers, and recorded revenue is higher than costs.' }, { title: 'Win the first paying Zeyks customers', done_definition: 'At least one sale is recorded in the vault with an invoice or payment record.' }],
  [{ category: 'business', title: 'Develop Uhaam, the clothing brand', done_definition: 'Uhaam has a finished product that customers have bought.' }, { title: 'Take one Uhaam product from idea to sample', done_definition: 'Photos of a finished sample and its cost breakdown are in the vault.' }],
  [{ category: 'health', title: 'Train consistently and sleep enough', done_definition: 'Workouts and sleep are recorded in most weeks of the year.' }, { title: 'Make the weekly workout routine stick', done_definition: 'At least three workouts are logged in 10 of the 13 weeks.' }],
  [{ category: 'discipline', title: 'Execute without depending on motivation', done_definition: 'Most days have a locked plan and a night review.' }, { title: 'Plan every morning and review every night', done_definition: 'At least 70 days this quarter were planned and reviewed by you.' }],
] as const;
/** They are one person's objectives, so other people with an account here are not offered them. */
export const starterIsFor = (name: string) => /kamran/i.test(name);
export const loadStarter = (uid: string) => tx(async t => {
  await t('select id from users where id = $1 for update', [uid]);
  if ((await t('select 1 from goals where user_id = $1 limit 1', [uid])).length) throw new UserError('You already have goals.');
  for (const [year, quarter] of STARTER) {
    const id = await saveGoal(uid, { ...year, level: 'year', due_date: Y }, undefined, t);
    await saveGoal(uid, { ...quarter, category: year.category, level: 'quarter', parent_id: id, due_date: Q1 }, undefined, t);
  }
});
