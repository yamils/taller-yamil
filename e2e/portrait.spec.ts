import { expect, test } from '@playwright/test';
import { SEED, open } from './helpers';

// Upright phones: the web version asks to turn the phone on every screen, goes away by itself when
// the phone is turned, and has a "¡Listo!" button for browsers that don't report the turn.
// (In the Android app the same card has no button: see src/ui/rotate.ts.)
test('asks to rotate in portrait, on the title screen too', async ({ page }) => {
  await open(page, SEED());
  const card = page.locator('.rotate-card');
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  const vp = page.viewportSize()!;
  expect(box!.width, 'the card covers the screen').toBeGreaterThan(vp.width * 0.9);
  await expect(card.getByRole('button', { name: '¡Listo!' })).toBeVisible();
});

test('goes away by itself when the phone is turned', async ({ page }) => {
  await open(page, SEED(), '/?level=w1-1');
  await expect(page.locator('.rotate-card')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.rotate-card')).toHaveCount(0);
  await expect(page.locator('.game .stage')).toBeVisible();
});

test('"¡Listo!" lets the player carry on, for the whole session', async ({ page }) => {
  await open(page, SEED());
  await page.getByRole('button', { name: '¡Listo!' }).click();
  await expect(page.locator('.rotate-card')).toHaveCount(0);
  await page.reload();
  await page.waitForSelector('#app > *');
  await expect(page.locator('.rotate-card')).toHaveCount(0);
});

test('carries on by itself after a few seconds, with nothing else asking to turn the phone', async ({ page }) => {
  await open(page, SEED());
  await expect(page.locator('.rotate-card .rotate-count')).toBeVisible();
  await expect(page.locator('.rotate-card')).toHaveCount(0, { timeout: 12000 });
  // the title screen is reachable: nothing else covers it
  const top = await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return e?.closest('#app') ? 'app' : e?.className; });
  expect(top).toBe('app');
});
