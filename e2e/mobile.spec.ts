import { expect, test, type Locator, type Page } from '@playwright/test';

// A small phone in portrait. Panels must fit inside it, scrolling inside
// themselves rather than running off the screen.
const VIEWPORT = { width: 360, height: 640 };
test.use({ viewport: VIEWPORT });

async function fitsViewport(page: Page, dialog: Locator) {
  await expect(dialog).toBeVisible();
  // Sheets open slightly too large and slam into place: measure where they land.
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = await dialog.boundingBox();
  if (!box) throw new Error('dialog has no box');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(VIEWPORT.width);
  expect(box.y + box.height).toBeLessThanOrEqual(VIEWPORT.height);
  // The page itself must not scroll sideways either.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Reads the opening story, recruits the first candidate each round, then takes the first starting package. */
async function startRun(page: Page) {
  await page.getByRole('button', { name: 'Begin' }).click();
  const recruit = page.getByRole('dialog', { name: 'Recruit your survivors' });
  for (let i = 0; i < 3; i++)
    await recruit
      .getByRole('button', { name: /^Recruit / })
      .first()
      .click();
  await page
    .getByRole('dialog', { name: 'Choose your supplies' })
    .getByRole('button', { name: /^Choose / })
    .first()
    .click();
}

test('the new game panels fit a phone screen, every step of the way', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Begin' }).click(); // the opening story
  const recruit = page.getByRole('dialog', { name: 'Recruit your survivors' });
  for (let i = 0; i < 3; i++) {
    await fitsViewport(page, recruit);
    // The footer (so far: …) and the panel's own scrolling keep every button reachable.
    const pick = recruit.getByRole('button', { name: /^Recruit / }).first();
    await pick.scrollIntoViewIfNeeded();
    await pick.click();
  }
  const supplies = page.getByRole('dialog', { name: 'Choose your supplies' });
  await fitsViewport(page, supplies);
  const choose = supplies.getByRole('button', { name: /^Choose / }).first();
  await choose.scrollIntoViewIfNeeded();
  await choose.click();
  await expect(supplies).toBeHidden();
});

test('the new game dialog and the header fit a phone screen', async ({ page }) => {
  await page.goto('/');
  await startRun(page);
  await fitsViewport(page, page.getByRole('banner')); // the page's header, not the cards' own
  await page.getByRole('button', { name: 'Game menu' }).click();
  await page.getByRole('menuitem', { name: /new game/i }).click();
  await fitsViewport(page, page.getByRole('dialog', { name: 'Start a new run?' }));
});

test('the locations and the crew are in sight together on a phone', async ({ page }) => {
  await page.goto('/');
  await startRun(page);
  await expect(page.getByRole('tab')).toHaveCount(0);
  const crew = page.getByRole('list', { name: 'Living survivors' });
  await expect(crew.getByRole('article').first()).toBeInViewport();
  await expect(page.getByTestId('location-base')).toBeInViewport();
  const places = page.getByRole('main').getByRole('article');
  await expect(places.first()).toBeInViewport();
  // The board scrolls by itself: the last place can be reached, and the crew stays put.
  await places.last().scrollIntoViewIfNeeded();
  await expect(places.last()).toBeInViewport();
  await expect(page.getByTestId('location-base')).toBeInViewport();
});
