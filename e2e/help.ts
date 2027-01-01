import { expect, test as base, type Page } from '@playwright/test';
export const PASSWORD = 'a long enough password';
/** Every test fails if the page reports an error, whatever else it checks. */
export const test = base.extend<{ quiet: void }>({
  quiet: [async ({ page }, use) => {
    const errors: string[] = [];
    const known = /status of 4\d\d|unload is not allowed/; // pages that are missing on purpose, and a notice about the drawing editor's own code
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !known.test(m.text())) errors.push(m.text()); });
    await use(); expect(errors, 'errors in the browser console').toEqual([]);
  }, { auto: true }],
});
export { expect };
let n = 0;
export const newEmail = (name: string) => `${name}-${process.pid}-${++n}@example.test`;
/** New accounts are limited per address, so every test person has an address of their own. */
export const elsewhere = (page: Page) => page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${process.pid % 250}.${Math.floor(++n / 250)}.${n % 250}` });
/** Creates a new account through the sign-up page and lands on the Overview. */
export async function join(page: Page, name: string, person = 'Kamran Test') {
  const email = newEmail(name); await elsewhere(page); await page.goto('/signup'); await signUp(page, email, person); await expect(page).toHaveURL('/');
  return email;
}
export async function signUp(page: Page, email: string, person = 'Kamran Test', password = PASSWORD) {
  await page.getByLabel('Name', { exact: true }).fill(person); await page.getByLabel('Email').fill(email); await page.getByLabel('Password', { exact: true }).fill(password); await page.getByRole('button', { name: 'Create account' }).click();
}
/** Plans today with tasks written as [title, done when], locks it, and ends on the Missions page. */
export async function planToday(page: Page, tasks: [string, string][]) {
  await page.goto('/missions'); await page.getByLabel('Outcome 1').fill('Something real is finished'); await page.getByLabel('Outcome 1').blur(); await expect(page.getByText('Saved.')).toBeVisible();
  for (const [i, [title, done]] of tasks.entries()) {
    if (i) await page.getByRole('button', { name: 'Add another task' }).click();
    await page.getByLabel('Task', { exact: true }).fill(title); await page.getByLabel('Done when').fill(done); await page.getByRole('button', { name: 'Add to the plan' }).click();
    await expect(row(page, `Done when: ${done}`)).toBeVisible();
  }
  await lock(page);
}
export async function lock(page: Page) {
  const done = page.getByRole('button', { name: 'Done adding' }); if (await done.isVisible()) await done.click(); // on a phone the form covers the bar with the lock button
  await page.getByRole('button', { name: 'Lock the plan' }).click(); await page.getByRole('alertdialog').getByRole('button', { name: 'Lock the plan' }).click(); await expect(page.getByText(/Plan locked at \d\d:\d\d/)).toBeVisible();
}
/** A small photo that differs every time, because the same file cannot prove two things. */
export const photo = (seed: number) => { const head = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); return { name: `page-${seed}.png`, mimeType: 'image/png', buffer: Buffer.concat([head, Buffer.from(String(seed))]) }; };
export const sheet = (page: Page) => page.getByRole('dialog');
/** A task in the list, not its block in the bar above. */
export const row = (page: Page, text: string) => page.locator('ul.rows > li').filter({ hasText: text });
