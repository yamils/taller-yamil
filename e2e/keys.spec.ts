import { expect, test, type Page } from '@playwright/test';
import { SEED, open, settle, titleItem } from './helpers';

// Playing without touch or mouse (the Steam Deck asks for it): a whole level with the keyboard,
// the same with a gamepad, and the menus with the gamepad's cross. Also the free workshop's
// measuring tools.

type P = { t: string; x: number; y: number; a?: number; w?: number };
const mine = (page: Page) => page.evaluate(() => (window as any).__board.mine() as P[]);
const won = (page: Page) => page.evaluate(() => (window as any).__board.won() as boolean);

/** w1-1's plank goes to (280, 280) turned 30° (its reference solution): get the selected plank there */
async function steer(page: Page, press: (k: 'left' | 'right' | 'up' | 'down' | 'turn') => Promise<void>) {
  const [p] = await mine(page);
  for (let i = 0; i < Math.abs(280 - p.x) / 10; i++) await press(p.x > 280 ? 'left' : 'right');
  for (let i = 0; i < Math.abs(280 - p.y) / 10; i++) await press(p.y > 280 ? 'up' : 'down');
  for (let i = 0; i < 2; i++) await press('turn');
  const [q] = await mine(page);
  expect(q).toMatchObject({ t: 'plank', x: 280, y: 280, a: 30 });
}

test('a whole level with the keyboard only', async ({ page }) => {
  await open(page, SEED(), '/?level=w1-1');
  await page.locator('.big-go').focus();
  await page.keyboard.press('Enter');
  await settle(page, 400);
  // the plank of the toolbox: Enter puts it on the board, selected
  await page.locator('.toolbox .tool').first().focus();
  await page.keyboard.press('Enter');
  await settle(page, 200);
  expect(await mine(page)).toHaveLength(1);
  const key = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', turn: 'e' } as const;
  await steer(page, (k) => page.keyboard.press(key[k]));
  await page.keyboard.press('Enter'); // let go
  await page.keyboard.press(' '); // start
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 20_000 });
  expect(await won(page)).toBe(true);
});

test('[ and ] go through the player\'s parts, Escape lets go', async ({ page }) => {
  await open(page, SEED(), '/?level=w1-1&solution=1');
  await page.locator('.big-go').click();
  await settle(page, 300);
  await page.keyboard.press(']');
  expect(await page.evaluate(() => (window as any).__board.selected())).toBe(0);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => (window as any).__board.selected())).toBe(-1);
  // Escape again, with nothing selected: back to the levels (like Android's Back)
  await page.keyboard.press('Escape');
  await expect(page.locator('main.game')).toHaveCount(0, { timeout: 5000 });
});

// ---------------------------------------------------------------- a fake gamepad (standard layout)
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, up: 12, down: 13, left: 14, right: 15 } as const;
async function withPad(page: Page) {
  await page.addInitScript(() => {
    const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    (window as any).__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
  });
}
async function pad(page: Page, b: keyof typeof BTN) {
  await page.evaluate((i) => { (window as any).__pad.buttons[i].pressed = true; }, BTN[b]);
  await page.waitForTimeout(80);
  await page.evaluate((i) => { (window as any).__pad.buttons[i].pressed = false; }, BTN[b]);
  await page.waitForTimeout(80);
}

test('a whole level with a gamepad', async ({ page }) => {
  await withPad(page);
  await open(page, SEED(), '/?level=w1-1');
  await page.locator('.big-go').focus();
  await pad(page, 'a');
  await settle(page, 400);
  await page.locator('.toolbox .tool').first().focus();
  await pad(page, 'a');
  await settle(page, 200);
  expect(await mine(page)).toHaveLength(1);
  await expect(page.locator('main.game.kb-sel')).toBeAttached();
  const map = { left: 'left', right: 'right', up: 'up', down: 'down', turn: 'rb' } as const;
  await steer(page, (k) => pad(page, map[k]));
  await pad(page, 'a'); // let go
  await pad(page, 'y'); // start
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 20_000 });
});

test('gamepad: the cross moves the focus in menus, B goes back', async ({ page }) => {
  await withPad(page);
  await open(page, SEED());
  await (await titleItem(page, /Mundos|Worlds/i)).click();
  await expect(page.locator('.world').first()).toBeAttached();
  await settle(page);
  await pad(page, 'right');
  const first = await page.evaluate(() => document.activeElement?.tagName);
  expect(first).toBe('BUTTON');
  await expect(page.locator('body.pad')).toBeAttached();
  await pad(page, 'b');
  await expect(page.locator('.world')).toHaveCount(0, { timeout: 5000 });
});

// ---------------------------------------------------------------- measuring tools (free workshop)
test('free workshop: ruler, stopwatch and speedometer', async ({ page }) => {
  await open(page, SEED());
  await (await titleItem(page, /Mundos|Worlds/i)).click();
  await settle(page);
  const card = page.locator('.world.sandbox-card');
  const next = page.locator('.pager-btn').last();
  for (let i = 0; i < 20 && !(await card.isVisible()) && (await next.isEnabled()); i++) await next.click();
  await card.click();
  await expect(page.locator('.game.mode-sandbox')).toBeVisible();
  await page.locator('.measure-tools .mt-open').click();
  await expect(page.locator('.measure-tools .mt-tools')).toBeVisible();
  // the ruler: one meter is about 102 board units
  await page.locator('.measure-tools .mt-btn').first().click();
  const a = await page.evaluate(() => (window as any).__board.toPage(200, 300));
  const b = await page.evaluate(() => (window as any).__board.toPage(608, 300));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  const m = await page.evaluate(() => (window as any).__board.measure());
  expect(m.distance).toBeGreaterThan(3.8);
  expect(m.distance).toBeLessThan(4.2);
  await expect(page.locator('.ruler-label')).toContainText('m');
  // a ball from the toolbox, the speedometer on, and a run: the stopwatch counts, the speed shows
  await page.locator('.measure-tools .mt-btn').first().click(); // ruler off
  await page.locator('.toolbox .tool[data-t="ball"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('.measure-tools .mt-btn').last().click();
  await page.locator('canvas.board').focus().catch(() => {});
  await page.locator('.gamefoot .btn.play').click();
  await page.waitForTimeout(1200);
  const run = await page.evaluate(() => (window as any).__board.measure());
  expect(run.clock.t).toBeGreaterThan(0.3);
  expect(run.topSpeed).toBeGreaterThan(0);
  // a tap stops the stopwatch, the invention goes on
  await page.locator('.measure-tools .mt-clock').click();
  const stopped = await page.evaluate(() => (window as any).__board.measure().clock);
  expect(stopped.stopped).toBe(true);
  await page.waitForTimeout(400);
  expect((await page.evaluate(() => (window as any).__board.measure().clock)).t).toBe(stopped.t);
});

// ---------------------------------------------------------------- "Dibujá tu predicción"
test('draw a prediction, run, and Chispa says how close it was', async ({ page }) => {
  await open(page, SEED(), '/?level=w1-1&solution=1');
  await page.locator('.big-go').click();
  await settle(page, 300);
  await page.locator('.stage-tools .draw-btn').click();
  await expect(page.locator('.stage-tools .draw-btn')).toHaveAttribute('aria-pressed', 'true');
  const pts = [[300, 130], [300, 250], [420, 330], [560, 420], [700, 560], [760, 700]];
  const at = (x: number, y: number) => page.evaluate(([x, y]) => (window as any).__board.toPage(x, y) as { x: number; y: number }, [x, y]);
  const p0 = await at(pts[0][0], pts[0][1]);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  for (const [x, y] of pts.slice(1)) { const q = await at(x, y); await page.mouse.move(q.x, q.y, { steps: 5 }); }
  await page.mouse.up();
  await expect(page.locator('.stage-tools .draw-btn')).toHaveAttribute('aria-pressed', 'false');
  expect((await page.locator('.draw-svg polyline').getAttribute('points'))!.split(' ').length).toBeGreaterThan(5);
  await page.locator('.gamefoot .btn.play').click();
  await expect(page.locator('.bubble')).toContainText(/predicción|otro camino/, { timeout: 15_000 });
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 20_000 });
});

// ---------------------------------------------------------------- "Barra de tiempo"
test('pause the run and move it back and forth on the time bar', async ({ page }) => {
  await open(page, SEED(), '/?level=w1-1');
  await page.locator('.big-go').click();
  await settle(page, 300);
  await page.locator('.gamefoot .btn.play').click();
  await page.waitForTimeout(1500);
  await page.locator('.stage-tools .tl-pause').click();
  await expect(page.locator('.tl-bar')).toBeVisible();
  const tl = () => page.evaluate(() => (window as any).__board.timeline() as { i: number; n: number; t: number; paused: boolean });
  const a = await tl();
  expect(a.paused).toBe(true);
  expect(a.n).toBeGreaterThan(20);
  expect(a.i).toBe(a.n - 1);
  // paused: the run doesn't go on
  await page.waitForTimeout(400);
  expect((await tl()).n).toBe(a.n);
  // back in time with the slider's arrows, and with ⏪
  for (let k = 0; k < 10; k++) await page.keyboard.press('ArrowLeft');
  await page.locator('.tl-bar .tl-step').first().click();
  const b = await tl();
  expect(b.i).toBe(a.n - 12);
  expect(b.t).toBeLessThan(a.t);
  await expect(page.locator('.tl-bar .tl-clock')).toContainText('s');
  // and on: the run goes on from where it really was
  await page.locator('.tl-bar .tl-go').click();
  await expect(page.locator('.tl-bar')).toBeHidden();
  await page.waitForTimeout(500);
  const c = await tl();
  expect(c.paused).toBe(false);
  expect(c.n).toBeGreaterThan(a.n);
  expect(await page.evaluate(() => (window as any).__board.running())).toBe(true);
});
