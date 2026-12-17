// A level shared as a challenge ("¿Lo podés resolver?"): another family opens the link on the web,
// lands right in that level (no story first) and, after solving it, is invited to the app.
import { expect, test } from '@playwright/test';
import { seed, settle } from './helpers';

test('a challenge link opens the level for a new family and invites to the app after the win', async ({ page }) => {
  await seed(page, null); // a device that never played
  await page.goto('/?reto=w1-3&solution=1');
  await expect(page.locator('.briefing')).toBeVisible();
  await expect(page.locator('.story')).toHaveCount(0);
  await expect(page.locator('#toasts')).toContainText(/desafiaron|challenged|desafiado/i);
  await page.locator('.big-go').click();
  await settle(page, 300);
  await page.locator('button.play, .btn.play').first().click();
  const skip = page.locator('.predict-skip');
  if (await skip.count()) await skip.click();
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.modal .win .reward.app-r')).toBeVisible();
});

test('the win screen offers to challenge another family (through the adult question)', async ({ page }) => {
  await seed(page, { lang: 'es', contentV: 1, tutorialDone: true, voice: false, scenes: { prologue: true, 'w1-in': true }, profile: { name: 'Clara', mode: 'explorer', onboarded: true }, stars: {}, tries: {} });
  await page.goto('/?level=w1-3&solution=1');
  await page.locator('.big-go').click();
  await settle(page, 300);
  await page.locator('button.play, .btn.play').first().click();
  const skip = page.locator('.predict-skip');
  if (await skip.count()) await skip.click();
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 20000 });
  // a family playing in the app (not from a challenge) is not sent to the app
  await expect(page.locator('.modal .win .reward.app-r')).toHaveCount(0);
  await page.locator('.modal .win .more-btn').click();
  await page.getByRole('button', { name: /Desafiar a otra familia/ }).click();
  await expect(page.locator('.modal').filter({ hasText: /\d+\s*[×x]\s*\d+/ }).last()).toBeVisible();
});
