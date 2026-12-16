import { expect, test, type Page } from '@playwright/test';

/** Reads the opening story, recruits the first candidate each round, then takes the first starting package. */
async function recruitFirstEachRound(page: Page) {
  await page.getByRole('button', { name: 'Begin' }).click();
  const recruit = page.getByRole('dialog', { name: 'Recruit your survivors' });
  for (let i = 0; i < 3; i++) {
    await recruit
      .getByRole('button', { name: /^Recruit / })
      .first()
      .click();
  }
  const supplies = page.getByRole('dialog', { name: 'Choose your supplies' });
  await supplies
    .getByRole('button', { name: /^Choose / })
    .first()
    .click();
  await expect(supplies).toBeHidden();
}

test('a full day passes in four turns', async ({ page }) => {
  await page.goto('/');
  await recruitFirstEachRound(page); // a first launch opens recruitment
  // A known seed whose first horde attack comes well after day 1 (base
  // events can end a run early with no Static Defence).
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('menuitem', { name: /new game/i }).click();
  await page.getByLabel(/seed/i).fill('E2E-DAY');
  await page.getByRole('button', { name: /start run/i }).click();
  await page.getByRole('button', { name: 'Abandon and start' }).click();
  await recruitFirstEachRound(page);
  await expect(page.getByTestId('time-slot')).toHaveText('Dawn');
  const endTurn = page.getByRole('button', { name: /end turn/i });
  for (let i = 0; i < 4; i++) {
    await endTurn.click();
    // Nobody has been given anything to do: confirm letting them idle.
    await page.getByRole('button', { name: 'Let them idle' }).click();
  }
  await expect(page.getByTestId('day')).toHaveText('2');
  await expect(page.getByTestId('time-slot')).toHaveText('Dawn');
});

test('the same seed gives the same survivors', async ({ page }) => {
  const menu = page.getByRole('button', { name: 'Game menu' });
  const namesForSeed = async (seed: string) => {
    await menu.click();
    await page.getByRole('menuitem', { name: /new game/i }).click();
    await page.getByLabel(/seed/i).fill(seed);
    await page.getByRole('button', { name: /start run/i }).click();
    await page.getByRole('button', { name: 'Abandon and start' }).click();
    await recruitFirstEachRound(page);
    const names = await page
      .getByRole('list', { name: 'Living survivors' })
      .getByRole('article')
      .evaluateAll((cards) => cards.map((c) => c.getAttribute('aria-label')));
    await menu.click();
    await expect(page.getByTestId('seed')).toHaveText(seed);
    await page.keyboard.press('Escape');
    return names;
  };
  await page.goto('/');
  await recruitFirstEachRound(page); // a first launch opens recruitment
  const first = await namesForSeed('E2E-SEED');
  await namesForSeed('OTHER');
  expect(await namesForSeed('E2E-SEED')).toEqual(first);
});
