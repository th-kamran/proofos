import AxeBuilder from '@axe-core/playwright';
import { expect, join, lock, photo, row, sheet, test, TODAY, write } from './help.ts';
const PAGES = [['/', '/missions', '/missions?date=next', '/missions/review', '/evidence', '/evidence?view=accomplished', '/nothing-here'], ['/goals', '/analytics?view=day', '/analytics?view=week', '/analytics?view=month', '/analytics?view=year', '/coach', '/settings', '/privacy']];
const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// The boards only differ in colour, so the first one is checked for everything and the other two for contrast.
for (const [board, part] of [['green', 0], ['green', 1], ['black', 2], ['white', 2]] as const) test(`every page is readable and fits on the ${board} board${part < 2 ? `, part ${part + 1}` : ''}`, async ({ page, context, isMobile }) => {
  test.skip(isMobile && board !== 'green', 'the colours are the same on a phone'); test.slow();
  await join(page, board); await context.addCookies([{ name: 'proofos_board', value: board, url: 'http://localhost:4398' }]);
  await page.goto('/goals'); await page.getByRole('button', { name: 'Add my 2027 objectives' }).click(); await expect(page.getByRole('button', { name: /^Reach the top 10/ })).toBeVisible();
  const check = async (where: string) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect(wide, `${where} is wider than the screen`).toBeLessThanOrEqual(0);
    const axe = new AxeBuilder({ page }), { violations } = await (part < 2 ? axe.withTags(RULES) : axe.withRules(['color-contrast'])).analyze(); expect(violations.map(v => `${where}: ${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  };
  if (part === 0) { await page.goto(TODAY); await expect(page.locator('h1')).toBeVisible(); await check('the dashboard before the first plan'); }
  // Long words, Nepali and very long text, because real records are not tidy
  await page.goto('/missions'); await write(page, 'Anticonstitutionnellementsupercalifragilisticexpialidocious 3'); await write(page, 'अर्थशास्त्रको पाठ तीन पढ्ने र नोट बनाउने 2 pages'); await page.getByLabel('Task', { exact: true }).fill('Write another page'); await check('the planner while writing'); await page.getByLabel('Task', { exact: true }).fill('Study'); await page.getByLabel('Task', { exact: true }).press('Enter'); await expect(page.getByLabel('What will be finished?')).toBeVisible(); await check('a vague title'); await page.getByLabel('Task', { exact: true }).fill('');
  for (const [title, done] of [['Anticonst', 'गणितका बीसवटा प्रश्नहरू हल गर्ने र सबै गल्तीहरू एउटा पानामा लेख्ने'], ['अर्थशास्त्रको', `A very long definition ${'that goes on and on '.repeat(12)}`]]) { await row(page, title).getByRole('button').first().click(); await sheet(page).getByLabel('Done when').fill(done); if (part === 0 && title === 'Anticonst') { await page.waitForTimeout(500); await check('the panel that changes a task'); } await sheet(page).getByRole('button', { name: 'Save changes' }).click(); await expect(sheet(page)).toBeHidden(); }
  await lock(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click(); await page.goto('/evidence'); await page.getByRole('button', { name: 'Add evidence' }).click(); await sheet(page).getByLabel('Choose a photo').setInputFiles(photo(Date.now())); await sheet(page).getByLabel('What does it show?').fill('A page of solved problems'); await sheet(page).getByRole('button', { name: 'Save the proof' }).click(); await expect(page.getByText(/Proof saved/)).toBeVisible();
  for (const path of part < 2 ? PAGES[part] : PAGES.flat()) { await page.goto(path); await expect(page.locator('h1')).toBeVisible(); await page.waitForTimeout(150); await check(path); }
  if (part === 1) { // every panel of the settings
    await page.goto('/settings'); for (const name of ['Reminders', 'Proof partner', 'Days off', 'Repeating tasks', 'Most work in one day', 'What the score is made of', 'Board', 'Your name', 'Email and password', 'Space for photos and files', 'Delete my account']) { await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click(); await expect(sheet(page).getByRole('heading', { name, exact: true })).toBeVisible(); await page.waitForTimeout(450); await check(`the panel ${name}`); await page.keyboard.press('Escape'); await expect(sheet(page)).toBeHidden(); }
    return;
  }
  await page.goto('/missions'); await page.getByRole('button', { name: /^Anticonstitutionnellement/ }).first().click(); await expect(sheet(page)).toBeVisible(); await page.waitForTimeout(600); await check('the task panel');
  await sheet(page).getByRole('button', { name: 'Add more proof' }).click(); await page.waitForTimeout(100); await check('the proof panel');
  await page.goto('/'); await page.getByRole('button', { name: 'Share', exact: true }).click(); await page.waitForTimeout(900); await check('the share panel');
});
test('signing in and signing up are readable', async ({ page }) => {
  const check = async (where: string) => { const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); expect(wide, `${where} is wider than the screen`).toBeLessThanOrEqual(0); const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze(); expect(violations.map(v => `${where}: ${v.id}`)).toEqual([]); };
  await page.goto('/signup'); await page.waitForTimeout(2200); await check('signing up'); await page.goto('/login'); await page.waitForTimeout(2200); await check('signing in');
  await page.getByLabel('Email').fill('nobody@example.test'); await page.getByLabel('Password', { exact: true }).fill('not a password'); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page.getByText('do not match')).toBeVisible(); await check('a wrong password');
});
