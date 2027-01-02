import { expect, test as base, type Page } from '@playwright/test';
export const PASSWORD = 'a long enough password';
/** Every test fails if the page reports an error, whatever else it checks. */
export const test = base.extend<{ quiet: void }>({
  quiet: [async ({ page }, use) => {
    const errors: string[] = [];
    const known = /status of 4\d\d|unload is not allowed|ERR_INTERNET_DISCONNECTED|status of 503 \(\)|ERR_FAILED|Failed to fetch RSC payload/; // pages that are missing on purpose, a notice about the drawing editor's own code, and tests without a connection
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !known.test(m.text())) errors.push(m.text()); });
    await use(); expect(errors, 'errors in the browser console').toEqual([]);
  }, { auto: true }],
});
export { expect };
let n = 0;
export const newEmail = (name: string) => `${name}-${process.pid}-${++n}@example.test`;
/** New accounts are limited per address, so every test person has an address of their own. */
export const elsewhere = (page: Page) => page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${process.pid % 250}.${Math.floor(++n / 250)}.${n % 250}` });
/** Creates a new account through the sign-up page and lands on the dashboard. */
export async function join(page: Page, name: string, person = 'Kamran Test') {
  const email = newEmail(name); await elsewhere(page); await page.goto('/signup'); await signUp(page, email, person); await expect(page).toHaveURL('/');
  return email;
}
export async function signUp(page: Page, email: string, person = 'Kamran Test', password = PASSWORD) {
  await page.getByLabel('Name', { exact: true }).fill(person); await page.getByLabel('Email').fill(email); await page.getByLabel('Password', { exact: true }).fill(password); await page.getByRole('button', { name: 'Create account' }).click();
}
/** The dashboard as it is during the day. In the evening it asks about tomorrow instead. */
export const TODAY = '/?plan=today';
export const box = (page: Page) => page.getByLabel('Task', { exact: true });
export const plan = (page: Page) => page.getByRole('list', { name: 'The plan' });
/** Writes one line and waits until the task is saved: only then it can be removed again. */
export async function write(page: Page, line: string, title = line) { await box(page).fill(line); await box(page).press('Enter'); await expect(plan(page).getByRole('button', { name: `Remove ${title}` })).toBeVisible(); }
/** Plans today, one line for each task, locks it, and ends on the Missions page. */
export async function planToday(page: Page, tasks: string[]) { await page.goto('/missions'); for (const t of tasks) await write(page, t); await lock(page); }
export async function lock(page: Page) { await page.getByRole('button', { name: 'Lock the plan' }).click(); await expect(page.getByText(/^0 of \d+ verified/)).toBeVisible(); }
/** A small photo that differs every time, because the same file cannot prove two things. */
export const photo = (seed: number) => { const head = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); return { name: `page-${seed}.png`, mimeType: 'image/png', buffer: Buffer.concat([head, Buffer.from(String(seed))]) }; };
export const sheet = (page: Page) => page.getByRole('dialog');
/** A task in the list, not its block in the bar above. */
export const row = (page: Page, text: string) => page.locator('ul.rows > li').filter({ hasText: text });
