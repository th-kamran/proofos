import type { Page } from '@playwright/test';
import { expect, join, photo, planToday, row, sheet, test } from './help.ts';
const ready = (page: Page) => page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated'), bar = (page: Page) => page.getByRole('status').first();

test('without a connection: pages open from their copy, work is kept, and it is sent once', async ({ page, context }) => {
  await join(page, 'offline'); await planToday(page, ['Solve 20 numericals', 'Message 2 customers']); await ready(page); await page.goto('/'); await expect(page.locator('h1')).toBeVisible(); await page.goto('/missions'); await expect(page.getByText('0 of 2 verified')).toBeVisible(); await page.waitForFunction(async () => (await (await caches.open('pages-1')).keys()).length === 2); await page.waitForLoadState('networkidle'); // the copies are kept, and the panels were fetched
  await context.setOffline(true); await page.reload(); await expect(page.getByText('0 of 2 verified')).toBeVisible(); await expect(bar(page)).toContainText(/^As it was at \d\d:\d\d\. Offline\./);
  await row(page, 'Message 2 customers').getByRole('button', { name: /^Message/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click(); await expect(sheet(page).getByText('Kept on this device.')).toBeVisible(); await sheet(page).getByRole('button', { name: 'Close' }).click();
  await row(page, 'Solve 20 numericals').getByRole('button', { name: /^Solve/ }).click(); await sheet(page).getByRole('button', { name: 'Prove it' }).click(); await sheet(page).getByLabel('Choose a photo').setInputFiles(photo(Date.now())); await sheet(page).getByRole('button', { name: 'Save the proof' }).click();
  await expect(bar(page)).toContainText('2 things wait on this device. Sent when you are online.'); await expect(page.getByText('0 of 2 verified')).toBeVisible(); await expect(page.getByText('2 only claimed')).toBeVisible(); // nothing counts as verified before the server has it
  await page.goto('/settings'); await expect(page.getByRole('heading', { name: 'No connection' })).toBeVisible(); await page.getByRole('link', { name: 'Open the Dashboard' }).click(); await expect(bar(page)).toContainText('2 things wait'); await page.goto('/missions');
  await context.setOffline(false); await expect(page.getByText('1 of 2 verified')).toBeVisible({ timeout: 20_000 }); await expect(page.getByRole('status')).toHaveCount(0); await page.goto('/evidence'); await expect(page.getByRole('button', { name: /^Open: Solve 20/ })).toHaveCount(1);
});

test('what a phone sends by itself: only from this site, only what may wait, and never twice', async ({ page, request }) => {
  expect((await request.post('/api/act', { multipart: { _op: 'logDistraction' } })).status()).toBe(403); expect((await request.post('/api/act', { headers: { 'sec-fetch-site': 'same-origin' }, multipart: { _op: 'logDistraction' } })).status()).toBe(401);
  await join(page, 'act'); await planToday(page, ['Write 1 page']);
  const act = (op: string, id: string, f: Record<string, string> = {}) => page.evaluate(async ([op, id, f]) => { const fd = new FormData(); fd.set('_op', op); fd.set('_id', id); for (const [k, v] of Object.entries(f)) fd.set(k, v); const r = await fetch('/api/act', { method: 'POST', body: fd }); return r.ok ? r.json() : r.status; }, [op, id, f] as const);
  const day = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu' }).format(new Date())), slip = { kind: 'distraction', what: 'Short videos', minutes: '20', date: day }, a = '11111111-1111-4111-8111-111111111111', b = '22222222-2222-4222-8222-222222222222';
  expect(await act('closeDay', a)).toBe(400); expect(await act('logDistraction', a, slip)).toEqual({ ok: true, message: 'Logged.' }); expect(await act('logDistraction', a, slip)).toEqual({ ok: true, message: 'Logged.' });
  expect(await act('logDistraction', b, { ...slip, minutes: '' })).toMatchObject({ ok: false }); expect(await act('logDistraction', b, { ...slip, what: 'Games' })).toMatchObject({ ok: true }); // refused first, so its number is free again
  await page.reload(); await expect(page.getByText('Short videos', { exact: true })).toHaveCount(1); await expect(page.getByText('Games', { exact: true })).toHaveCount(1);
});

test('a photo and a link shared from another app open as proof', async ({ page }) => {
  await join(page, 'shared'); await planToday(page, ['Solve 20 numericals']); await ready(page);
  const share = (text: string, file: boolean) => page.evaluate(async ([text, file]) => {
    const form = Object.assign(document.createElement('form'), { method: 'post', action: '/share', enctype: 'multipart/form-data' }), t = Object.assign(document.createElement('input'), { name: 'text', value: text }), f = Object.assign(document.createElement('input'), { name: 'files', type: 'file' });
    if (file) { const c = new OffscreenCanvas(60, 80), x = c.getContext('2d')!; x.fillRect(0, 0, 30, 30); const d = new DataTransfer(); d.items.add(new File([await c.convertToBlob({ type: 'image/png' })], 'IMG_1.png', { type: 'image/png' })); f.files = d.files; }
    form.append(t, f); document.body.append(form); form.submit();
  }, [text, file] as const);
  await share('', true); await expect(sheet(page).getByAltText('The photo you chose')).toBeVisible(); await expect(page).toHaveURL('/'); await expect(sheet(page).getByLabel('What does it show?')).toHaveValue('Solve 20 numericals'); await sheet(page).getByRole('button', { name: 'Save the proof' }).click(); await expect(page.getByText('1 of 1 verified')).toBeVisible();
  await share('My video https://example.com/watch?v=1', false); await expect(sheet(page).getByLabel('Link')).toHaveValue('https://example.com/watch?v=1'); await page.reload(); await expect(sheet(page)).toHaveCount(0); // it can be taken once
});

test('reminders: asked once, chosen by time, and this device is remembered', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.addInitScript(() => { // a test browser has no push service, so it gets a made-up address
    const sub = { options: {}, endpoint: 'https://fcm.googleapis.com/fcm/send/made-up', unsubscribe: async () => { sessionStorage.removeItem('sub'); return true; }, toJSON: () => ({ endpoint: sub.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }) };
    PushManager.prototype.getSubscription = async () => (sessionStorage.getItem('sub') ? sub : null) as never; PushManager.prototype.subscribe = async () => { sessionStorage.setItem('sub', '1'); return sub as never; };
  });
  await join(page, 'remind'); await planToday(page, ['Write 1 page']); await page.goto('/'); await expect(page.getByText('Two reminders a day?')).toBeVisible(); await page.getByRole('button', { name: 'Turn them on' }).click(); await expect(page.getByText('Reminders are on.')).toBeVisible(); await page.reload(); await expect(page.getByRole('heading', { name: 'Write 1 page' })).toBeVisible(); await expect(page.getByText('Two reminders a day?')).toHaveCount(0);
  await page.goto('/settings'); await page.getByRole('button', { name: /^Reminders\s*07:00, 21:00/ }).click(); await sheet(page).getByLabel('Plan the day: time').fill('06:30'); await sheet(page).getByLabel('Plan the day: time').blur(); await sheet(page).getByRole('checkbox', { name: 'Review the day' }).uncheck(); await sheet(page).getByRole('checkbox', { name: 'When a task with a start time begins' }).check(); await expect(sheet(page).getByRole('button', { name: 'Send a test now' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Reminders/, includeHidden: true })).toContainText('06:30, task starts'); await page.reload(); await expect(page.getByRole('button', { name: /^Reminders/ })).toContainText('06:30, task starts');
  await page.getByRole('button', { name: 'Sign out on this device' }).click(); await expect(page).toHaveURL('/login'); expect(await page.evaluate(() => sessionStorage.getItem('sub'))).toBeNull(); // the next person on this phone gets none of it
});
