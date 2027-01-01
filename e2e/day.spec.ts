import { expect, join, lock, photo, planToday, row, sheet, test } from './help.ts';

test('a whole day, from the first visit to the closed record', async ({ page }) => {
  test.slow(); await join(page, 'day');
  await expect(page.getByRole('heading', { name: 'No plan for today' })).toBeVisible();
  await page.getByRole('button', { name: 'Add my 2027 objectives' }).click(); await page.getByRole('link', { name: 'Plan today' }).click();

  // Planning
  await page.getByLabel('Outcome 1').fill('Ten problems solved'); await page.getByLabel('Outcome 1').blur(); await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByText('Add a task, then you can lock the plan.')).toBeAttached();
  await page.getByLabel('Task', { exact: true }).fill('Solve ten problems 45m 18:30 p0'); await page.getByLabel('Done when').fill('Ten solved with every step written');
  await expect(page.getByLabel('Task', { exact: true })).toHaveValue('Solve ten problems'); await expect(page.getByLabel('Estimated minutes')).toHaveValue('45'); await expect(page.getByLabel('Fixed time')).toHaveValue('18:30');
  await expect(page.getByLabel('Main mission')).toBeChecked(); await page.getByText('When, where and which goal').click(); await page.getByLabel('Goal it serves').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Add to the plan' }).click(); await expect(page.getByText('Done when: Ten solved with every step written')).toBeVisible();
  await page.getByRole('button', { name: 'Add another task' }).click();
  await page.getByLabel('Task', { exact: true }).fill('Message two customers'); await page.getByLabel('Done when').fill('Two messages sent, replies saved'); await page.getByText('Business', { exact: true }).click(); await page.getByText(/^P1 Important/).click();
  await page.getByRole('button', { name: 'Add to the plan' }).click(); await expect(page.getByText('Done when: Two messages sent')).toBeVisible();
  // Until it is locked, a task can be changed
  await row(page, 'Message two customers').getByRole('button').click(); await sheet(page).getByText('When, where and which goal').click(); await sheet(page).getByLabel('When and where').fill('After dinner'); await sheet(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('After dinner')).toBeVisible(); await lock(page);

  // Working
  await page.getByRole('button', { name: 'Start', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Now' })).toBeVisible();
  await page.goto('/'); await expect(page.getByRole('heading', { name: 'Solve ten problems' })).toBeVisible(); await expect(page.getByRole('timer')).toHaveText(/0:00:\d\d/);
  await page.getByRole('button', { name: 'Focus' }).click(); await expect(page.getByRole('button', { name: 'Leave focus' })).toBeVisible(); await page.getByRole('button', { name: 'Pause' }).click(); await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible(); await page.waitForLoadState('networkidle');
  await page.goBack(); await expect(page.getByRole('button', { name: 'Leave focus' })).toBeHidden(); // Back closes it

  // Proving: a claim stays a claim until there is something to show
  await page.goto('/missions'); await expect(page.getByText('0 of 2 verified')).toBeVisible();
  await row(page, 'Message two customers').getByRole('button', { name: /^Message/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click();
  await expect(page.getByText('It is a claim until you prove it.')).toBeVisible(); await sheet(page).getByRole('button', { name: 'Close' }).click(); await expect(page.getByRole('heading', { name: 'Waiting for proof' })).toBeVisible(); await expect(page.getByText('1 only claimed')).toBeVisible();
  await row(page, 'Solve ten problems').getByRole('button', { name: /^Solve/ }).click(); await sheet(page).getByRole('button', { name: 'Prove it' }).click();
  await sheet(page).getByRole('button', { name: /^Written work/ }).click(); await sheet(page).getByLabel('Your work').fill('too short'); await expect(sheet(page).getByText(/more characters/)).toBeVisible();
  await sheet(page).getByLabel('Your work').fill(`I solved ten problems and wrote down every step. ${'What I learned: '.repeat(4)}`); await sheet(page).getByRole('button', { name: 'Use the definition of done' }).click(); await sheet(page).getByRole('button', { name: 'Save the proof' }).click();
  await expect(page.getByText(/Proof saved as EV-\d{4}-0001/)).toBeVisible(); await expect(page.getByText('1 of 2 verified')).toBeVisible(); await expect(sheet(page)).toBeHidden();
  await page.getByRole('button', { name: 'Prove it' }).click(); await sheet(page).getByLabel('Choose a photo').setInputFiles(photo(Date.now())); await expect(sheet(page).getByAltText('The photo you chose')).toBeVisible();
  await sheet(page).getByLabel('What does it show?').fill('Both messages with the replies'); await sheet(page).getByRole('button', { name: 'Save the proof' }).click(); await expect(page.getByText('2 of 2 verified')).toBeVisible(); await expect(sheet(page)).toBeHidden();

  // A slip, written down as it was
  await page.getByRole('button', { name: 'Log one' }).click(); await sheet(page).getByLabel('What was it?').fill('Short videos'); await sheet(page).getByText('20 min', { exact: true }).click(); await sheet(page).getByRole('button', { name: 'Save to the log' }).click(); await expect(page.getByText('Short videos', { exact: true })).toBeVisible();

  // The review
  await page.getByRole('link', { name: 'Review and close the day' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('What today shows'); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('What was your biggest achievement today?').fill('All ten solved'); await page.getByLabel('What distracted you?').fill('Short videos');
  await page.reload(); await page.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByLabel('What distracted you?')).toHaveValue('Short videos'); // leaving halfway loses nothing
  await page.getByRole('button', { name: 'Continue' }).click(); await page.getByLabel('One thing you will do differently').fill('Start before dinner'); await page.getByText('8 h', { exact: true }).click(); await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Victory, \d+ of 100$/); await page.getByLabel('This is an honest record of the day.').check(); await page.getByRole('button', { name: 'Close the day' }).click();
  await expect(page.getByText('Closed and part of your record.')).toBeVisible(); await expect(page.getByText('Victory', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Prove it' })).toHaveCount(0);
  await page.goto('/'); await expect(page.getByRole('heading', { name: /^Victory, \d+ of 100$/ })).toBeVisible(); await expect(page.getByRole('link', { name: 'Plan tomorrow' })).toBeVisible(); await expect(page.getByText('1 day in a row')).toBeVisible(); await expect(page.getByText('1 of 1 day planned and reviewed.')).toBeVisible();
});

test('a presentation mistake never becomes a record: undo, unfinished work and a day that cannot be changed', async ({ page }) => {
  await join(page, 'undo'); await planToday(page, [['Write one page of notes', 'One full page in my own words'], ['Read the next chapter', 'Chapter read, five questions noted']]);
  await row(page, 'Read the next chapter').getByRole('button', { name: /^Read/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click(); await page.getByRole('button', { name: 'Undo' }).click(); await sheet(page).getByRole('button', { name: 'Close' }).click(); await expect(page.getByText('2 still open')).toBeVisible();
  await page.goto('/missions/review'); await page.getByRole('button', { name: 'Continue' }).click(); await page.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('What happened?'); // answers are needed first
  await page.getByLabel(/biggest achievement/).fill('Nothing yet'); await page.getByLabel(/What stopped the 2 unfinished tasks/).fill('I started too late'); await page.getByLabel('What distracted you?').fill('Nothing'); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('One thing you will do differently').fill('Start at seven'); await page.getByLabel('Hours slept').fill('7.5'); await page.getByRole('button', { name: 'Continue' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Missed, \d+ of 100$/);
});
