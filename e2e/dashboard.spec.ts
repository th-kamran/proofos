import type { Page } from '@playwright/test';
import { expect, join, planToday, sheet, test, TODAY } from './help.ts';

/** Stands in for the share menu of a phone, and keeps the files it is given. Like the real one, it only opens right after a tap. */
const menu = (page: Page) => page.addInitScript(() => {
  const got: File[] = (window as unknown as { got: File[] }).got = [];
  Object.defineProperties(navigator, { canShare: { value: (d: ShareData) => !!d.files?.every(f => f.type === 'image/png') }, share: { value: async (d: ShareData) => { if (!navigator.userActivation.isActive) throw new DOMException('No tap', 'NotAllowedError'); got.push(...d.files!); } } });
});
/** What Instagram would receive: a real picture, in the right size, with something drawn on it. */
async function send(page: Page) {
  const button = sheet(page).getByRole('button', { name: 'Share', exact: true }), before = await page.evaluate(() => (window as unknown as { got: File[] }).got.length);
  await expect(button).not.toHaveAttribute('aria-disabled', 'true'); await button.click(); await page.waitForFunction(n => (window as unknown as { got: File[] }).got.length > n, before);
  return page.evaluate(async () => { const f = (window as unknown as { got: File[] }).got.at(-1)!, b = await createImageBitmap(f), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d')!; x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, b.width, b.height).data, seen = new Set<number>(); for (let i = 0; i < d.length; i += 4 * 97) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return { name: f.name, size: f.size, shape: `${b.width}x${b.height}`, drawn: seen.size > 8 }; });
}

test('the first page is a dashboard with real numbers, from the first visit on', async ({ page }) => {
  await join(page, 'board'); await page.goto(TODAY); await expect(page).toHaveTitle('Dashboard | ProofOS'); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\w+day \d{1,2} \w+$/); await expect(page.getByText(/^Day \d+ of 36[56]$/)).toBeVisible();
  for (const name of ['What will you finish today?', 'Last 7 days', 'Consistency', 'Goals']) await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('Nothing recorded yet.')).toBeVisible(); await expect(page.getByText('0 days in a row')).toBeVisible(); await expect(page.getByText(/Proof is\./)).toHaveCount(0); // numbers, no slogans
  await page.getByRole('button', { name: 'Add my 2027 objectives' }).click(); await expect(page.getByRole('link', { name: /^Reach the top 10 academically/ })).toContainText('224 to 10');
  await planToday(page, ['Write ten formulas from memory']); await page.goto('/'); await expect(page.getByRole('heading', { name: 'Write ten formulas from memory' })).toBeVisible(); await expect(page.getByText('0 of 1 verified')).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).first().click(); await expect(page.getByRole('timer')).toHaveText(/^0:00:\d\d$/);
});

test('the year, the month and the day can be shared as pictures', async ({ page }) => {
  await menu(page); await join(page, 'share'); const pick = (name: string) => sheet(page).getByRole('radio', { name, exact: true }), open = () => page.getByRole('button', { name: 'Share', exact: true }).click();
  await open(); await expect(pick('Day')).toHaveCount(0); // nothing was planned, so there is no day to show
  const year = await send(page); expect(year.name).toMatch(/^year-\d{4}-\d\d-\d\d\.png$/); expect([year.shape, year.drawn]).toEqual(['1080x1920', true]); expect(year.size).toBeLessThan(2_000_000);
  await pick('Post').click(); expect((await send(page)).shape).toBe('1080x1350'); await pick('Month').click(); expect((await send(page)).name).toMatch(/^month-\d{4}-\d\d\.png$/);
  await sheet(page).getByLabel('Your own line').fill('Road to the top 10'); await expect(sheet(page).getByRole('button', { name: /^Save/ })).not.toHaveAttribute('aria-disabled', 'true');
  const [file] = await Promise.all([page.waitForEvent('download'), sheet(page).getByRole('button', { name: /^Save/ }).click()]); expect(file.suggestedFilename()).toMatch(/^month-.*\.png$/);
  await planToday(page, ['Write a private name']); await page.goto('/'); await open(); await pick('Day').click(); await expect(sheet(page).getByLabel('Show the names of the tasks')).not.toBeChecked();
  const quiet = await send(page); expect(quiet.name).toMatch(/^day-/); await sheet(page).getByLabel('Show the names of the tasks').check(); expect((await send(page)).size).not.toBe(quiet.size); // names only appear when they are asked for
  await pick('Year').click(); await expect(sheet(page).getByLabel('Your own line')).toHaveValue('Road to the top 10'); // remembered on this device
});
