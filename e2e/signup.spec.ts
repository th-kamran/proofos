import { elsewhere, expect, join, newEmail, PASSWORD, sheet, signUp, test } from './help.ts';

test('a first visit: no account yet, and the sign-in page leads to one', async ({ page }) => {
  const email = newEmail('first'), says = (text: string) => page.getByRole('alert').filter({ hasText: text }); await elsewhere(page);
  await page.goto('/'); await expect(page).toHaveURL('/login'); await expect(page.getByRole('link', { name: 'Create account' })).toBeInViewport(); // seen without scrolling, on a phone too
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password', { exact: true }).fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(says('do not match')).toBeVisible();
  await page.getByRole('button', { name: 'Forgot your password?' }).click(); await page.getByRole('button', { name: 'Send me a code' }).click(); await expect(says('There is no account with this email.')).toBeVisible();
  await page.getByRole('link', { name: 'Create an account' }).click(); await expect(page).toHaveURL('/signup'); await expect(page).toHaveTitle('Create account | ProofOS'); await expect(says('no account')).toHaveCount(0);
  await expect(page.getByLabel('Email')).toHaveValue(email); // typed once is enough
  await signUp(page, email, 'Someone Else', 'too short'); await expect(page).toHaveURL('/signup'); await signUp(page, email, 'Someone Else'); await expect(page).toHaveURL('/');
  await page.goto('/signup'); await expect(page).toHaveURL('/'); // whoever is signed in has no use for it
  await expect(page.getByRole('button', { name: 'Add my 2027 objectives' })).toHaveCount(0); await page.getByRole('link', { name: 'Write your first goal' }).click(); await expect(page).toHaveURL('/goals'); // another person's objectives are not offered
  await page.getByRole('button', { name: 'Write your first goal' }).click(); await sheet(page).getByLabel('Goal').fill('Run a half marathon'); await sheet(page).getByLabel('Achieved when').fill('An official finisher list shows my name'); await sheet(page).getByRole('button', { name: 'Add the goal' }).click(); await expect(page.getByRole('button', { name: /^Run a half marathon/ })).toBeVisible();
});

test('an email that already has an account leads back to signing in', async ({ page }) => {
  const email = await join(page, 'twice'); await page.goto('/settings'); await page.getByRole('button', { name: 'Sign out on this device' }).click(); await expect(page).toHaveURL('/login');
  await page.getByRole('link', { name: 'Create account' }).click(); await expect(page).toHaveURL('/signup'); await page.goBack(); await expect(page).toHaveURL('/login'); await expect(page.getByLabel('Name', { exact: true })).toHaveCount(0); await page.goForward();
  await signUp(page, email, 'Test Person', 'a different password'); await expect(page.getByRole('alert').filter({ hasText: 'already exists' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in instead' }).click(); await expect(page).toHaveURL('/login'); await expect(page.getByLabel('Email')).toHaveValue(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page).toHaveURL('/');
});

test('the way to a new account works before the page has finished loading', async ({ browser }) => {
  const slow = await browser.newContext({ javaScriptEnabled: false }), page = await slow.newPage(); await page.goto('/login'); await page.getByRole('link', { name: 'Create account' }).click(); await expect(page).toHaveURL('/signup'); await expect(page.getByLabel('Name', { exact: true })).toBeVisible(); await slow.close();
});
