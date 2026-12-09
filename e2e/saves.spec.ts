import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

// A run saved by an older version of the game carries over (docs/save-migrations.md).
// Uses the oldest committed sample save, the one with the most upgrading to do.
// Found from this file, so it doesn't matter where Playwright is started.
const SAMPLES = fileURLToPath(new URL('../src/sim/fixtures/saves', import.meta.url));
const oldest = readdirSync(SAMPLES)
  .map((file) => /^v(\d+)\.json$/.exec(file)?.[1])
  .filter((v): v is string => v !== undefined)
  .map(Number)
  .sort((a, b) => a - b)[0];

test('a run saved by an older version carries over', async ({ page }) => {
  expect(oldest).toBeDefined();
  const data = readFileSync(`${SAMPLES}/v${oldest}.json`, 'utf8');
  const { state } = JSON.parse(data) as { state: { seed: string; turnsElapsed: number } };

  // Let the app create its database (a first launch opens recruitment), then
  // put the old save in the autosave slot, as that version would have left it.
  await page.goto('/');
  await expect(page.getByRole('dialog', { name: 'Recruit your survivors' })).toBeVisible();
  await page.evaluate(
    ({ data, turnsElapsed }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('zss');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({ id: 'autosave', savedAt: Date.now(), turnsElapsed, data });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { data, turnsElapsed: state.turnsElapsed },
  );

  await page.reload();
  await expect(page.getByRole('alert')).toContainText('carried over from an older version');
  await expect(page.getByTestId('day')).toHaveText(String(Math.floor(state.turnsElapsed / 4) + 1));
  await page.getByRole('button', { name: 'Game menu' }).click();
  await expect(page.getByTestId('seed')).toHaveText(state.seed);
});
