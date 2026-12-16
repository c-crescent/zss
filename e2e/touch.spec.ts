import { expect, test, type Page } from '@playwright/test';

// A finger has no hover: what a mouse reads in a tip, it taps or holds for.
test.use({ viewport: { width: 393, height: 780 }, hasTouch: true, isMobile: true });

async function openFirstSurvivor(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Begin' }).tap();
  for (let i = 0; i < 3; i++)
    await page
      .getByRole('button', { name: /^Recruit / })
      .first()
      .tap();
  await page
    .getByRole('button', { name: /^Choose / })
    .first()
    .tap();
  await page
    .getByRole('list', { name: 'Living survivors' })
    .getByRole('article')
    .first()
    .getByRole('button')
    .first()
    .tap();
}

test('a tap on a trait explains it, and a tap elsewhere closes that', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Begin' }).tap();
  await page.getByRole('list', { name: 'Traits' }).first().locator('[data-tip]').first().tap();
  await expect(page.getByRole('tooltip')).toBeAttached();
  await page.getByRole('heading', { name: 'Recruit your survivors' }).tap();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('a tap on a greyed-out button says why, and leaves the sheet open', async ({ page }) => {
  await openFirstSurvivor(page);
  // Everyone starts the run well fed and unhurt.
  await page.locator('[data-tip]', { hasText: 'Restore all' }).tap();
  await expect(page.getByRole('tooltip')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Restore all' })).toBeVisible();
});
