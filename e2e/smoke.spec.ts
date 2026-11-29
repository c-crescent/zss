import { expect, test } from '@playwright/test';

test('a full day passes in four turns', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('time-slot')).toHaveText('Morning');
  const endTurn = page.getByRole('button', { name: /end turn/i });
  for (let i = 0; i < 4; i++) await endTurn.click();
  await expect(page.getByTestId('day')).toHaveText('2');
  await expect(page.getByTestId('time-slot')).toHaveText('Morning');
});

test('the same seed gives the same survivors', async ({ page }) => {
  const namesForSeed = async (seed: string) => {
    await page.getByRole('button', { name: /new game/i }).click();
    await page.getByLabel(/seed/i).fill(seed);
    await page.getByRole('button', { name: /start run/i }).click();
    await expect(page.getByTestId('seed')).toHaveText(seed);
    return page.getByRole('article').locator('h3').allTextContents();
  };
  await page.goto('/');
  const first = await namesForSeed('E2E-SEED');
  await namesForSeed('OTHER');
  expect(await namesForSeed('E2E-SEED')).toEqual(first);
});
