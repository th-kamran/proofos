import { box, expect, join, lock, photo, plan, planToday, row, sheet, test, TODAY, write } from './help.ts';

test('a whole day, from the first visit to the closed record', async ({ page }) => {
  test.slow(); await join(page, 'day'); await page.goto(TODAY); await expect(page.getByRole('heading', { name: 'What will you finish today?' })).toBeVisible();

  // One line is a task: the rest is read from the words, and can be changed before it is added
  await box(page).fill('Solve ten problems 45m 18:30'); const pick = (name: string) => page.getByLabel(name, { exact: true });
  await expect(pick('Area')).toHaveValue('academics'); await expect(pick('Time needed')).toHaveValue('45'); await expect(pick('Importance')).toHaveValue('0'); await expect(pick('Start at')).toHaveValue('18:30');
  await write(page, 'Solve ten problems 45m 18:30', 'Solve ten problems'); await expect(plan(page).getByText('Main task')).toBeVisible(); await expect(box(page)).toHaveValue(''); await expect(box(page)).toBeFocused();
  await box(page).fill('Message two customers'); await expect(pick('Area')).toHaveValue('business'); await pick('Time needed').selectOption('20'); await box(page).press('Enter'); await expect(row(page, 'Message two customers')).toContainText('20 min');
  // A title that says nothing about the end asks for it
  await box(page).fill('Study physics'); await box(page).press('Enter'); await expect(page.getByLabel('What will be finished?')).toBeFocused(); await page.getByRole('button', { name: '10 problems solved' }).click(); await expect(row(page, 'Study physics')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Study physics' }).click(); await expect(row(page, 'Study physics')).toHaveCount(0); await page.getByRole('button', { name: 'Undo' }).click(); await expect(row(page, 'Study physics')).toBeVisible(); await page.getByRole('button', { name: 'Remove Study physics' }).click(); await expect(row(page, 'Study physics')).toHaveCount(0);
  // Everything else about a task is one tap away
  await row(page, 'Message two customers').getByRole('button', { name: /^Message/ }).click(); await sheet(page).getByLabel('When and where').fill('After dinner'); await sheet(page).getByRole('button', { name: 'Save changes' }).click(); await expect(plan(page).getByText('After dinner')).toBeVisible(); await expect(sheet(page)).toBeHidden();
  await lock(page); await page.getByRole('button', { name: 'Change the plan' }).click(); await expect(plan(page)).toBeVisible(); await lock(page); // a slip of the finger is not final

  // Working
  await page.getByRole('button', { name: 'Start', exact: true }).first().click(); await expect(page.getByRole('heading', { name: 'Solve ten problems' })).toBeVisible(); await expect(page.getByRole('timer')).toHaveText(/0:00:\d\d/);
  await page.getByRole('button', { name: 'Focus' }).click(); await expect(page.getByRole('button', { name: 'Leave focus' })).toBeVisible(); await page.getByRole('button', { name: 'Pause' }).click(); await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible(); await page.waitForLoadState('networkidle');
  await page.goBack(); await expect(page.getByRole('button', { name: 'Leave focus' })).toBeHidden(); // Back closes it

  // Proving: a claim stays a claim until there is something to show
  await page.goto('/missions'); await expect(page.getByText('0 of 2 verified')).toBeVisible(); await expect(page.getByRole('button', { name: 'Change the plan' })).toHaveCount(0); // work has started
  await row(page, 'Message two customers').getByRole('button', { name: /^Message/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click();
  await expect(page.getByText('It is a claim until you prove it.')).toBeVisible(); await sheet(page).getByRole('button', { name: 'Close' }).click(); await expect(page.getByRole('heading', { name: 'Waiting for proof' })).toBeVisible(); await expect(page.getByText('1 only claimed')).toBeVisible();
  await row(page, 'Solve ten problems').getByRole('button', { name: /^Solve/ }).click(); await sheet(page).getByRole('button', { name: 'Prove it' }).click();
  await sheet(page).getByRole('button', { name: /^Written work/ }).click(); await sheet(page).getByLabel('Your work').fill('too short'); await expect(sheet(page).getByText(/more characters/)).toBeVisible();
  await sheet(page).getByLabel('Your work').fill(`I solved ten problems and wrote down every step. ${'What I learned: '.repeat(4)}`); await expect(sheet(page).getByLabel('What does it show?')).toHaveValue('Solve ten problems'); await sheet(page).getByRole('button', { name: 'Save the proof' }).click();
  await expect(page.getByText(/Proof saved as EV-\d{4}-0001/)).toBeVisible(); await expect(page.getByText('1 of 2 verified')).toBeVisible(); await expect(sheet(page)).toBeHidden();
  await page.getByRole('button', { name: 'Prove it' }).click(); await sheet(page).getByLabel('Choose a photo').setInputFiles([photo(Date.now()), photo(Date.now() + 1)]); await expect(sheet(page).getByAltText('The photo you chose')).toBeVisible();
  await sheet(page).getByLabel('What does it show?').fill('Both messages with the replies'); await sheet(page).getByRole('button', { name: 'Save 2 photos' }).click(); await expect(page.getByText('2 of 2 verified')).toBeVisible(); await expect(page.getByText(/Proof saved as EV-\d{4}-0003/)).toBeVisible(); await expect(sheet(page)).toBeHidden();

  // A slip, written down as it was
  await page.getByRole('button', { name: 'Log one' }).click(); await sheet(page).getByLabel('What was it?').fill('Short videos'); await sheet(page).getByText('20 min', { exact: true }).click(); await sheet(page).getByRole('button', { name: 'Save to the log' }).click(); await expect(page.getByText('Short videos', { exact: true })).toBeVisible();

  // The review is one page of taps, and nothing has to be written
  await page.getByRole('link', { name: 'Review and close the day' }).click(); await expect(page.getByRole('heading', { level: 1 })).toHaveText('Close today'); await expect(page.getByText(/^(Victory|Partial victory) as it stands, \d+ of 100\.$/)).toBeVisible(); await expect(page.getByRole('button', { name: 'Short videos' })).toHaveAttribute('aria-pressed', 'true'); // known from the log
  await page.getByRole('button', { name: '8 h', exact: true }).click(); await page.getByLabel('Best thing today').fill('All ten solved'); await page.reload(); await expect(page.getByLabel('Best thing today')).toHaveValue('All ten solved'); await expect(page.getByRole('button', { name: '8 h', exact: true })).toHaveAttribute('aria-pressed', 'true'); // leaving halfway loses nothing
  await expect(page.getByText(/^Victory as it stands, \d+ of 100\.$/)).toBeVisible(); await page.getByRole('button', { name: 'Close the day' }).click();
  await expect(page).toHaveURL('/'); await expect(page.getByRole('heading', { name: /^Victory, \d+ of 100$/ })).toBeVisible(); await expect(page.getByRole('heading', { name: 'What will you finish tomorrow?' })).toBeVisible(); await expect(page.getByText('1 day in a row')).toBeVisible(); await expect(page.getByText('1 of 1 day planned and reviewed.')).toBeVisible();
  // The same plan again is one tap
  await page.getByRole('button', { name: 'Same as today, 2 tasks' }).click(); await expect(plan(page).getByRole('button', { name: 'Remove Solve ten problems' })).toBeVisible(); await page.getByRole('button', { name: 'Lock the plan' }).click(); await expect(page.getByRole('heading', { name: 'Tomorrow is planned' })).toBeVisible();
  await page.goto('/missions'); await expect(page.getByRole('button', { name: 'Prove it' })).toHaveCount(0); await expect(page.getByText('All ten solved')).toBeVisible();
});

test('unfinished work: a claim taken back, the reasons, and what moves to tomorrow', async ({ page }) => {
  await join(page, 'left'); await planToday(page, ['Write one page of notes', 'Read the next chapter', 'Workout']);
  await row(page, 'Read the next chapter').getByRole('button', { name: /^Read/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click(); await expect(page.getByText('It is a claim until you prove it.')).toBeVisible(); await page.getByRole('button', { name: 'Undo' }).click(); await sheet(page).getByRole('button', { name: 'Close' }).click(); await expect(page.getByText('3 still open')).toBeVisible();
  await page.goto('/missions/review'); await expect(page.getByText(/^Missed as it stands/)).toBeVisible(); await page.getByRole('checkbox', { name: 'Move Workout to tomorrow' }).uncheck(); await page.getByRole('button', { name: 'Ran out of time' }).click(); await page.getByRole('button', { name: '7.5 h' }).click(); await page.getByRole('button', { name: 'Close the day' }).click();
  await expect(page.getByRole('heading', { name: /^Missed, \d+ of 100$/ })).toBeVisible(); await expect(plan(page).getByText('Write one page of notes')).toBeVisible(); await expect(plan(page).getByText('Read the next chapter')).toBeVisible(); await expect(plan(page).getByText('Workout')).toHaveCount(0);
  await page.goto('/missions'); await expect(page.getByText('Write one page of notes: Ran out of time')).toBeVisible();
});

test('a day off, a task that repeats, a test from memory and an exam', async ({ page }) => {
  await join(page, 'rest'); await page.goto(TODAY); await page.getByRole('button', { name: 'Take the day off' }).click(); await sheet(page).getByText('Holiday', { exact: true }).click(); await sheet(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Holiday' })).toBeVisible(); await expect(page.getByText('Nothing is expected of you today.')).toBeVisible(); await page.getByRole('button', { name: 'Plan something anyway' }).click(); await expect(box(page)).toBeVisible();
  await page.goto('/missions'); await write(page, 'Solve five equations'); await lock(page); await row(page, 'Solve five equations').getByRole('button', { name: /^Solve/ }).click(); await sheet(page).getByRole('button', { name: 'Done, no proof yet' }).click();
  await sheet(page).getByRole('button', { name: 'Test me on this again in 2 days' }).click(); await expect(page.getByText('It comes back in 2 days as a test')).toBeVisible(); await expect(sheet(page).getByText('It comes back as a test from memory.')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Repeat this task' }).click(); for (const d of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) await sheet(page).getByRole('button', { name: d, exact: true }).click(); await sheet(page).getByRole('button', { name: 'Save', exact: true }).click(); await expect(sheet(page).getByText('Every day')).toBeVisible();
  await page.goto('/missions?date=next'); await expect(plan(page).getByText('Solve five equations')).toBeVisible(); await expect(plan(page).getByText('Every day')).toBeVisible();
  await page.goto('/settings'); await page.getByRole('button', { name: /^Repeating tasks\s*1$/ }).click(); await sheet(page).getByRole('button', { name: 'Stop' }).click(); await expect(sheet(page).getByText('None yet.')).toBeVisible();
  await page.goto('/goals'); await page.getByRole('button', { name: 'Add an exam' }).click(); await sheet(page).getByLabel('Exam', { exact: true }).fill('Physics'); await sheet(page).getByLabel('Year').selectOption({ index: 1 }); await sheet(page).getByLabel('Month').selectOption({ label: 'Baisakh' }); await sheet(page).getByLabel('Day').selectOption('25'); await sheet(page).getByLabel('The date is not announced yet').check(); await sheet(page).getByRole('button', { name: 'Save', exact: true }).click();
  await expect(row(page, 'Physics')).toContainText(/25 Baisakh \d{4}, expected/); await page.goto('/'); await expect(page.getByText(/^Physics in \d+ days, day \d+ of 36[56]$/)).toBeVisible();
});
