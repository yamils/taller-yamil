import { expect, test, type Page } from '@playwright/test';
import { SEED, btn, expectFits, gearButton, open, passAdultGate, seed, settle, titleItem, type Save } from './helpers';
import { CHALLENGES } from '../src/levels/challenges';

// One test per screen and size, each in a fresh browser context (Playwright's default).

test.describe('first run', () => {
  test('onboarding', async ({ page }) => {
    await open(page, null);
    await expect(page.locator('.screen.onboard')).toBeVisible();
    await expectFits(page, 'onboarding');
  });

  test('who plays', async ({ page }) => {
    await open(page, null);
    await btn(page, /Prefiero no decirlo|Skip/i).click();
    await expect(page.locator('.mode-card')).toHaveCount(2);
    await expectFits(page, 'who plays');
  });

  test('adult profile: where to start, then the tutorial (no age check)', async ({ page }) => {
    await open(page, null);
    await btn(page, /Prefiero no decirlo|Skip/i).click();
    await page.locator('.mode-card').nth(1).click();
    expect(await passAdultGate(page), 'choosing "grown-up" is taken at face value: no adult gate').toBe(false);
    // grown-ups are told the first worlds are for kids and may skip them
    await expect(page.locator('.screen.ob-start .mode-card')).toHaveCount(2);
    await expect(page.locator('body.adult')).toBeAttached();
    await expectFits(page, 'where to start (adult)');
    await page.locator('.mode-card[data-start="top"]').click();
    await expect(page.locator('.game')).toBeVisible();
    await expectFits(page, 'tutorial (adult)');
  });

  test('adult profile: straight to the challenges', async ({ page }) => {
    await open(page, null);
    await btn(page, /Prefiero no decirlo|Skip/i).click();
    await page.locator('.mode-card').nth(1).click();
    await page.locator('.mode-card[data-start="skip"]').click();
    // the cover, with "Continue" on world 4 (La Fábrica)
    await expect(page.locator('#app > .screen.home .hero .hero-level')).toContainText('4-1');
    await expectFits(page, 'title after skipping ahead (adult)');
    await (await titleItem(page, /Mundos|Worlds/i)).click();
    await expect(page.locator('.world').first()).toBeAttached();
    // every world open, no card offering to skip, and the tutorial still there to play (not ✅)
    await expect(page.locator('.world.locked:not(.weekly-card)')).toHaveCount(0);
    await expect(page.locator('.skip-card')).toHaveCount(0);
    await expect(page.locator('.tutorial-card.done')).toHaveCount(0);
    await expectFits(page, 'worlds after skipping ahead (adult)');
  });

  test('tutorial + skip', async ({ page }) => {
    await open(page, null);
    await btn(page, /Prefiero no decirlo|Skip/i).click();
    await page.locator('.mode-card').first().click();
    await expect(page.locator('.game')).toBeVisible();
    await expect(page.locator('.skip-tut'), 'the tutorial must offer a skip button').toBeVisible();
    await expectFits(page, 'tutorial');
    await page.locator('.skip-tut').click();
    const confirm = page.locator('.modal .confirm');
    await expect(confirm).toBeVisible();
    await expectFits(page, 'skip-tutorial confirmation');
    await confirm.locator('.btn.primary').click();
    await expect(page.locator('.world').first()).toBeAttached();
    await expectFits(page, 'worlds after skipping the tutorial');
  });
});

test.describe('title', () => {
  test('title screen', async ({ page }) => {
    await open(page, SEED());
    // the title is being redesigned: .screen.title (old) or .screen.home (new)
    await expect(page.locator('#app > .screen.title, #app > .screen.home')).toBeVisible();
    await expectFits(page, 'title');
  });

  test('⚙️ menu', async ({ page }) => {
    await open(page, SEED());
    const gear = gearButton(page);
    test.skip(!(await gear.count()), 'title screen has no ⚙️ button');
    await gear.click();
    await settle(page);
    test.skip(await page.locator('.panel.settings').isVisible(), '⚙️ opens Settings directly (covered by the settings tests), no separate menu');
    await expectFits(page, '⚙️ menu');
  });

  test('players modal', async ({ page }) => {
    await open(page, SEED());
    const chip = page.locator('.player-chip').filter({ visible: true });
    await ((await chip.count()) ? chip.first() : await titleItem(page, /Quién juega|Who.?s playing|Jugador|Player/i)).click();
    await expect(page.locator('.modal .players')).toBeVisible();
    await expectFits(page, 'players modal');
  });
});

async function toWorlds(page: Page, extra = {}) {
  await open(page, SEED(extra));
  await (await titleItem(page, /Mundos|Worlds/i)).click();
  await expect(page.locator('.world').first()).toBeAttached();
}
async function toLevels(page: Page, extra = {}) {
  await toWorlds(page, extra);
  await settle(page);
  await page.locator('.world:not(.tutorial-card):not(.locked)').first().click();
  await expect(page.locator('.lvl').first()).toBeAttached();
}

/** A device with a second player (Benicio) who solved some levels, and the sibling comparison turned on. */
async function openWithSibling(page: Page, path = '/', extra: Save = {}) {
  await seed(page, SEED(extra));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e.sib')) return;
    sessionStorage.setItem('e2e.sib', '1');
    localStorage.setItem('chispa.players.v1', JSON.stringify({ current: 'p1', ids: ['p1', 'p2'] }));
    localStorage.setItem('chispa.save.v1:p2', JSON.stringify({ lang: 'es', contentV: 1, tutorialDone: true, profile: { name: 'Benicio', onboarded: true }, stars: { 'w1-1': 2, 'w1-4': 3, 'w1-6': 1 }, parts: { 'w1-1': 3, 'w1-4': 2 } }));
    localStorage.setItem('chispa.device.v1', JSON.stringify({ siblings: true }));
  });
  await page.goto(path);
  await page.waitForSelector('#app > *, body > .story');
  await settle(page);
}

test.describe('worlds and levels', () => {
  test('worlds', async ({ page }) => {
    await toWorlds(page);
    await expectFits(page, 'worlds');
  });

  test('levels', async ({ page }) => {
    await toLevels(page);
    await expectFits(page, 'levels of world 1');
  });

  test('levels with the sibling comparison', async ({ page }) => {
    await openWithSibling(page);
    await (await titleItem(page, /Mundos|Worlds/i)).click();
    await expect(page.locator('.world').first()).toBeAttached();
    await settle(page);
    await page.locator('.world:not(.tutorial-card):not(.locked)').first().click();
    await expect(page.locator('.lvl .sib').first()).toContainText('Benicio');
    await expectFits(page, 'levels with the sibling comparison');
  });

  test('replay dialog', async ({ page }) => {
    await toLevels(page, { drafts: { 'w1-1': [{ t: 'plank', x: 300, y: 300, a: 30 }] } });
    await page.locator('.lvl').first().click();
    await expect(page.locator('.modal .replay')).toBeVisible();
    await expectFits(page, 'replay dialog');
  });

  // "Desafíos extra": a won level offers its challenges (SEED has w1-1 won)
  test('challenges dialog', async ({ page }) => {
    test.skip(!CHALLENGES['w1-1']?.length, 'w1-1 has no extra challenges');
    await toLevels(page);
    await page.locator('.lvl').first().click();
    await expect(page.locator('.modal .replay .ch-item').first()).toBeVisible();
    await expectFits(page, 'challenges dialog');
  });

  test('challenge run', async ({ page }) => {
    test.skip(!CHALLENGES['w1-1']?.length, 'w1-1 has no extra challenges');
    await toLevels(page);
    await page.locator('.lvl').first().click();
    await page.locator('.modal .replay .ch-item').first().click();
    await expect(page.locator('.game .stage')).toBeVisible();
    await expect(page.locator('.goal.ch-rule').first()).toBeAttached();
    await expectFits(page, 'challenge run');
  });

  test('story scene', async ({ page }) => {
    await open(page, SEED({ scenes: {} }), '/?level=w1-2');
    await expect(page.locator('.story-card')).toBeVisible();
    await expectFits(page, 'story scene (prologue)');
  });

  test('briefing', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-2');
    await expect(page.locator('.briefing')).toBeVisible();
    // the mission comes first and is always there; the key idea and the question are optional
    await expect(page.locator('.briefing .mission-goals li').first()).toBeVisible();
    await expect(page.locator('.briefing .brief-idea')).toBeHidden();
    await expectFits(page, 'briefing');
  });

  test('briefing, thinking first', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-2');
    await page.locator('.briefing .brief-think').click();
    await expect(page.locator('.briefing .brief-idea')).toBeVisible();
    await expect(page.locator('.briefing .brief-ask')).toBeVisible();
    await expectFits(page, 'briefing, thinking first');
  });

  // grown-ups in the easy worlds: a card on the map lets them skip to the hard ones
  test('worlds, adult: skip the easy worlds', async ({ page }) => {
    // (only the first worlds' story seen: a world whose story was seen stays open)
    await open(page, SEED({ profile: { name: 'Ana', mode: 'explorer', onboarded: true, age: 'adult' }, scenes: { prologue: true, 'w1-in': true, 'w2-in': true } }));
    await (await titleItem(page, /Mundos|Worlds/i)).click();
    const card = page.locator('.skip-card');
    await expect(card).toBeVisible();
    await expect(page.locator('.world.locked:not(.weekly-card)').first()).toBeAttached();
    await expectFits(page, 'worlds (adult, skip card)');
    await card.click();
    await expect(page.locator('.modal .skip-ask')).toBeVisible();
    await expectFits(page, 'skip the easy worlds: confirmation');
    await page.locator('.modal .skip-ask .btn.primary').click();
    await expect(page.locator('.skip-card')).toHaveCount(0);
    await expect(page.locator('.world.locked:not(.weekly-card)')).toHaveCount(0);
  });

  // grown-ups get "Modo ingeniero" on the briefing: the same level with more of the machine to build
  const ADULT = { profile: { name: 'Ana', mode: 'explorer', onboarded: true, age: 'adult' } };
  test('briefing, adult: engineer mode', async ({ page }) => {
    await open(page, SEED(ADULT), '/?level=w9-5');
    await expect(page.locator('.briefing .brief-eng')).toBeVisible();
    await page.locator('.briefing .brief-think').click();
    await expectFits(page, 'briefing, adult, engineer mode');
    await page.locator('.briefing .brief-eng').click();
    await expect(page.locator('.goal.ch-rule.build')).toBeAttached();
    await expectFits(page, 'engineer mode run');
  });

  test('briefing, kid: no engineer mode before winning', async ({ page }) => {
    await open(page, SEED(), '/?level=w9-5');
    await expect(page.locator('.briefing')).toBeVisible();
    await expect(page.locator('.briefing .brief-eng')).toHaveCount(0);
  });

  test('engineer mode win solves the level and goes on to the next one', async ({ page }) => {
    await open(page, SEED(ADULT), '/?level=w1-6&challenge=build&solution=1');
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .ch-win')).toBeVisible({ timeout: 25_000 });
    await expect(page.locator('.modal .ch-win .win-next')).toContainText(/Siguiente/);
    await settle(page, 900);
    await expectFits(page, 'engineer mode win modal');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('chispa.save.v1:p1')!).stars['w1-6'])).toBeGreaterThan(0);
  });
});

test.describe('game', () => {
  // w10-8 has 5 goals: the longest goal list in the header
  // w7-4 and w9-4 happen off Earth (Jupiter, orbit): their own boards
  for (const id of ['w1-1', 'w5-7', 'w8-8', 'w10-8', 'w7-4', 'w9-4']) {
    test(`game ${id}`, async ({ page }) => {
      await open(page, SEED(), `/?level=${id}`);
      await page.locator('.big-go').click();
      await expect(page.locator('.game .stage')).toBeVisible();
      await expectFits(page, `game ${id}`);
    });
  }

  test('win modal', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click(); // the solution is already on the board
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await settle(page, 900); // stars pop in
    await expectFits(page, 'win modal');
  });

  // going into a reward from the win screen and pressing back must return to the win screen (keeps the flow)
  test('win modal: reward -> notebook -> back returns to the win screen', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await page.locator('.modal .win button.reward').first().click();
    await expect(page.locator('.screen-overlay .notebook')).toBeVisible({ timeout: 10_000 });
    await expectFits(page, 'notebook over the win screen');
    await page.locator('.screen-overlay .topbar .btn.icon').first().click();
    await expect(page.locator('.screen-overlay')).toHaveCount(0);
    await expect(page.locator('.modal .win')).toBeVisible();
  });

  // "Barra de tiempo": the run paused, with its bar over the board
  test('game: time bar', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await page.waitForTimeout(1200);
    await page.locator('.stage-tools .tl-pause').click();
    await expect(page.locator('.tl-bar')).toBeVisible();
    await expectFits(page, 'game: time bar');
  });

  // "Tu invento y el de Chispa": three numbers next to Chispa's own solution
  test('win modal: tu invento y el de Chispa', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await page.locator('.modal .win .measures-btn').click();
    await expect(page.locator('.modal .measures-sheet table.measures')).toBeVisible();
    await expect(page.locator('.modal .measures-sheet tbody tr')).toHaveCount(3);
    await expectFits(page, 'win modal: tu invento y el de Chispa');
  });

  // "🎬 Repetición" holds watch again / slow motion / record, so the win screen keeps a few big buttons
  test('win modal: más', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await page.locator('.modal .win .more-btn').click();
    await expect(page.locator('.modal .more-sheet')).toBeVisible();
    await expectFits(page, 'win modal: más');
  });

  // "Grabar": the decisive moment comes first (short, vertical, zooming in on the part that wins)
  test('record sheet with the big moment', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await page.locator('.modal .win .more-btn').click();
    await page.locator('.modal .more-sheet button', { hasText: 'Grabar' }).click();
    await expect(page.locator('.modal .record-sheet .rf-shape.moment')).toBeVisible();
    await expectFits(page, 'record sheet');
    // the clip itself, end to end (records for real: one screen size is enough)
    if (test.info().project.name !== '844x390') return;
    test.setTimeout(90_000);
    await page.locator('.modal .record-sheet .rec-format', { has: page.locator('.moment') }).click();
    await expect(page.locator('.modal .panel.video video')).toBeVisible({ timeout: 45_000 });
  });

  // the app closed with a machine half-built: the cover offers to go straight back to it
  test('cover: keep building', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await expect(page.locator('.game .stage')).toBeVisible();
    await page.goto('/');
    await expect(page.locator('.hero.resume')).toContainText('Seguí armando');
    await settle(page);
    await expectFits(page, 'cover: keep building');
    await page.locator('.hero.resume').click();
    await expect(page.locator('.game')).toBeVisible({ timeout: 10_000 });
  });

  // "La postal del invento": the picture is drawn on the device and previewed before saving
  test('postcard preview', async ({ page }) => {
    await open(page, SEED(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await settle(page, 600);
    await page.locator('.modal .win .postcard-btn').click();
    const img = page.locator('.modal .postcard .postcard-img');
    await expect(img).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(1200);
    // the whole picture shows inside the dialog (nothing cut off)
    const inside = await img.evaluate((el) => { const a = el.getBoundingClientRect(), m = el.closest('.modal')!.getBoundingClientRect(); return a.left >= m.left - 1 && a.right <= m.right + 1 && a.top >= m.top - 1 && a.bottom <= m.bottom + 1; });
    expect(inside, 'the postcard preview is cut off').toBe(true);
    await expectFits(page, 'postcard preview');
  });

  // opt-in comparison with siblings: shows on the win screen when another kid here solved the level
  test('sibling comparison (win modal)', async ({ page }) => {
    await openWithSibling(page, '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.modal .win .sib-line')).toContainText('Benicio');
    await settle(page, 900);
    await expectFits(page, 'win modal with the sibling line');
  });

  // "🧪 Probá la pieza nueva": offered on the briefing of the level that brings in the spring
  test('playground before a new part', async ({ page }) => {
    await open(page, SEED(), '/?level=w2-6');
    await expect(page.locator('.briefing .brief-extra')).toBeVisible();
    await expectFits(page, 'briefing with the playground offer');
    await page.locator('.briefing .brief-extra').click();
    await expect(page.locator('.game.playground .stage')).toBeVisible();
    await expect(page.locator('.game.playground .pg-go')).toBeVisible();
    await expectFits(page, 'playground');
    await page.locator('.game.playground .pg-go').click();
    await expect(page.locator('.game:not(.playground) .stage')).toBeVisible();
  });

  test('challenge win modal', async ({ page }) => {
    // the quickest one to watch: Jupiter's strong gravity, else whatever w1-1 has
    const ch = CHALLENGES['w1-1']?.find((c) => c.id === 'jupiter') ?? CHALLENGES['w1-1']?.[0];
    test.skip(!ch, 'w1-1 has no extra challenges');
    await open(page, SEED(), `/?level=w1-1&challenge=${ch!.id}&solution=1`);
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .ch-win')).toBeVisible({ timeout: 25_000 });
    await settle(page, 900);
    await expectFits(page, 'challenge win modal');
  });

  // the free workshop is the last card of the worlds pager
  test('sandbox', async ({ page }) => {
    await toWorlds(page);
    await settle(page);
    const card = page.locator('.world.sandbox-card');
    const next = page.locator('.pager-btn').last();
    for (let i = 0; i < 20 && !(await card.isVisible()) && (await next.isEnabled()); i++) await next.click();
    await expectFits(page, 'worlds, free workshop card');
    await card.click();
    await expect(page.locator('.game.mode-sandbox')).toBeVisible();
    await expectFits(page, 'sandbox');
    // the measuring tools, open
    await page.locator('.measure-tools .mt-open').click();
    await expect(page.locator('.measure-tools .mt-tools')).toBeVisible();
    await expectFits(page, 'sandbox, measuring tools');
  });
});

async function toShop(page: Page) {
  await open(page, SEED());
  await (await titleItem(page, /Tienda|Shop/i)).click();
  await expect(page.locator('.screen.shop-screen')).toBeVisible();
  await settle(page, 250);
}

async function toNotebook(page: Page, tab = 0, extra: Save = {}) {
  await open(page, SEED(extra));
  await (await titleItem(page, /Cuaderno|Notebook/i)).click();
  await expect(page.locator('.screen.notebook')).toBeVisible();
  if (tab) {
    await page.locator('.screen.notebook .tabs .tab').nth(tab).click();
    await settle(page, 250);
  }
}

test.describe('weekly challenge, level creator, shared links', () => {
  const toCard = async (page: Page, sel: string) => {
    await toWorlds(page);
    await settle(page);
    const card = page.locator(sel);
    const next = page.locator('.pager-btn').last();
    for (let i = 0; i < 20 && !(await card.isVisible()) && (await next.isEnabled()); i++) await next.click();
    return card;
  };

  test('weekly challenge card + run', async ({ page }) => {
    const card = await toCard(page, '.world.weekly-card');
    await expect(card).not.toHaveClass(/locked/);
    await expectFits(page, 'worlds, weekly challenge card');
    await card.click();
    await expect(page.locator('.game')).toBeVisible();
    await expectFits(page, 'weekly challenge run');
  });

  test('level creator from the worlds screen', async ({ page }) => {
    const card = await toCard(page, '.world.creator-card');
    await card.click();
    await expect(page.locator('.mylevels, .emptybox').first()).toBeVisible();
    await expectFits(page, 'my levels');
    // a new level: the editor fits, and its name is picked from the game's own words
    await page.locator('.screen .topbar .btn.primary, .screen .btn.primary').first().click();
    await expect(page.locator('.lvname')).toBeVisible();
    await settle(page);
    await expectFits(page, 'level editor');
    await page.locator('.lvname').click();
    await expect(page.locator('.name-picker .np-row .chip').first()).toBeVisible();
    await page.locator('.name-picker .np-row').first().locator('.chip').nth(2).click();
    await expect(page.locator('.np-preview')).toContainText('Volcán');
    await expectFits(page, 'level name picker');
  });

  // a level that was never won can't be shared yet: "win it first", with a button to test it
  test('my levels: win it before sharing it', async ({ page }) => {
    await toWorlds(page, { custom: [{ id: 'c1', name: 'n:1-2', goals: [{ type: 'inBasket', target: 'ball' }], parts: [{ t: 'ball', x: 200, y: 100, lock: true }, { t: 'basket', x: 900, y: 600, lock: true }], inventory: { plank: 2 }, updated: 1 }] });
    await settle(page);
    const card = page.locator('.world.creator-card');
    const next = page.locator('.pager-btn').last();
    for (let i = 0; i < 20 && !(await card.isVisible()) && (await next.isEnabled()); i++) await next.click();
    await card.click();
    await expect(page.locator('.mylevel').first()).toBeVisible();
    await page.locator('.mylevel .btn.needs-win').click();
    await expect(page.locator('.modal .win-first')).toBeVisible();
    await expectFits(page, 'win it before sharing it');
  });

  test('a shared level link', async ({ page }) => {
    const code = 'CHISPA1:' + Buffer.from(JSON.stringify({ n: 'Nivel compartido', g: [{ type: 'inBasket', target: 'ball' }], p: [{ t: 'ball', x: 200, y: 100 }, { t: 'basket', x: 900, y: 600 }], i: { plank: 2 } })).toString('base64url');
    await open(page, SEED(), `/#nivel=${code.slice('CHISPA1:'.length)}`);
    await expect(page.locator('.modal .shared-level')).toBeVisible();
    await expectFits(page, 'shared level offer');
    await page.locator('.modal .shared-level .btn.primary').click();
    await expect(page.locator('.game')).toBeVisible();
  });
});

test.describe('Português', () => {
  const PT = () => SEED({ lang: 'pt' });
  test('title (pt)', async ({ page }) => {
    await open(page, PT());
    await expect(page.locator('#app > .screen.home, #app > .screen.title')).toBeVisible();
    await expectFits(page, 'title (pt)');
  });
  test('game w10-8 (pt)', async ({ page }) => {
    await open(page, PT(), '/?level=w10-8');
    await page.locator('.big-go').click();
    await expect(page.locator('.game .stage')).toBeVisible();
    await expectFits(page, 'game w10-8 (pt)');
  });
  test('win modal (pt)', async ({ page }) => {
    await open(page, PT(), '/?level=w1-1&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await settle(page, 900);
    await expectFits(page, 'win modal (pt)');
  });
  test('settings (pt)', async ({ page }) => {
    await open(page, PT());
    await (await titleItem(page, /Configurações|Ajustes|Settings/i)).click();
    await expect(page.locator('.panel.settings')).toBeVisible();
    await expectFits(page, 'settings (pt)');
  });
});

// French and Italian: the longest texts of the game, on every main screen
for (const lang of ['fr', 'it'] as const) {
  test.describe(lang === 'fr' ? 'Français' : 'Italiano', () => {
    const L2 = (extra: Save = {}) => SEED({ lang, ...extra });
    test(`title (${lang})`, async ({ page }) => {
      await open(page, L2());
      await expect(page.locator('#app > .screen.home')).toBeVisible();
      await expectFits(page, `title (${lang})`);
    });
    test(`first run (${lang})`, async ({ page }) => {
      await page.addInitScript((l) => { localStorage.setItem('chispa.device.v1', JSON.stringify({ backupAskAt: Date.now() })); sessionStorage.setItem('chispa.intro', '1'); Object.defineProperty(navigator, 'language', { get: () => l }); }, lang);
      await page.goto('/');
      await expect(page.locator('.screen.onboard')).toBeVisible();
      await settle(page);
      await expectFits(page, `onboarding (${lang})`);
    });
    test(`game w10-8 (${lang})`, async ({ page }) => {
      await open(page, L2(), '/?level=w10-8');
      await page.locator('.big-go').click();
      await expect(page.locator('.game .stage')).toBeVisible();
      await expectFits(page, `game w10-8 (${lang})`);
    });
    test(`briefing (${lang})`, async ({ page }) => {
      await open(page, L2(), '/?level=w5-7');
      await expect(page.locator('.briefing')).toBeVisible();
      await expectFits(page, `briefing (${lang})`);
    });
    test(`win modal (${lang})`, async ({ page }) => {
      await open(page, L2(), '/?level=w1-1&solution=1');
      await page.locator('.big-go').click();
      await page.locator('.gamefoot .btn.play').click();
      await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
      await settle(page, 900);
      await expectFits(page, `win modal (${lang})`);
    });
    test(`settings (${lang})`, async ({ page }) => {
      await open(page, L2());
      await (await titleItem(page, /Réglages|Impostazioni|Ajustes|Settings/i)).click();
      await expect(page.locator('.panel.settings')).toBeVisible();
      await expectFits(page, `settings (${lang})`);
    });
    test(`worlds, notebook and shop (${lang})`, async ({ page }) => {
      await open(page, L2());
      await page.locator('.tile-map').click();
      await settle(page);
      await expectFits(page, `worlds (${lang})`);
      await page.locator('.topbar .btn').first().click();
      await page.locator('.tile-notebook').click();
      await expect(page.locator('.screen.notebook')).toBeVisible();
      await settle(page);
      await expectFits(page, `notebook (${lang})`);
      await page.locator('.topbar .btn').first().click();
      await page.locator('.tile-shop').click();
      await expect(page.locator('.screen.shop-screen')).toBeVisible();
      await settle(page);
      await expectFits(page, `shop (${lang})`);
    });
  });
}

// playing in pairs: Blue builds, Orange guesses before the run; points for both, then they swap
test('playing in pairs: guess, points and the swap', async ({ page }) => {
  await open(page, SEED());
  await gearButton(page).click();
  await page.locator('.duo-item').click();
  await expect(page.locator('.duo-sheet')).toBeVisible();
  await expectFits(page, 'pairs sheet');
  await page.locator('.duo-sheet .btn.primary').click();
  await page.goto('/?level=w1-1&solution=1');
  await page.locator('.big-go').click();
  await expect(page.locator('.duo-score')).toBeVisible();
  await page.locator('.gamefoot .btn.play').click();
  await expect(page.locator('.predict')).toContainText(/Naranja/);
  await expectFits(page, 'pairs: the guess');
  await page.locator('.predict-yes').click();
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
  const duo = await page.evaluate(() => JSON.parse(localStorage.getItem('chispa.save.v1:p1')!).duo);
  expect(duo).toEqual({ turn: 1, score: [1, 1] });
});

// the holiday season (December 1 to January 6; ?fiestas=1 forces it): a card with three levels
test('holiday season: the card, its levels and a win', async ({ page }) => {
  await open(page, SEED(), '/?fiestas=1');
  await page.locator('.tile-map').click();
  await settle(page);
  await expectFits(page, 'worlds with the holiday card');
  await page.locator('.holiday-card').click();
  await expect(page.locator('.holiday-lv')).toHaveCount(3);
  await expectFits(page, 'holiday sheet');
  await page.goto('/?fiestas=1&level=x1&solution=1');
  // a special level has no briefing card: the solution is already on the board
  await page.locator('.gamefoot .btn.play').click();
  await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
});

test.describe('notebook', () => {
  // the notebook is only what the player achieved: experiments and badges
  test('notebook: only experiments and badges', async ({ page }) => {
    await toNotebook(page);
    await expect(page.locator('.screen.notebook .tabs .tab')).toHaveCount(2);
    await expect(page.locator('.screen.notebook .shop')).toHaveCount(0);
  });

  ['experiments', 'badges'].forEach((name, i) => {
    test(`notebook: ${name}`, async ({ page }) => {
      await toNotebook(page, i);
      await expectFits(page, `notebook tab "${name}"`);
    });
  });

  // the story has its own screen, from the strip of the Great Invention on the worlds screen
  test('story: from the worlds screen', async ({ page }) => {
    await toWorlds(page);
    await page.locator('button.gi-strip').click();
    await expect(page.locator('.screen.story-screen')).toBeVisible();
    await expect(page.locator('.screen.story-screen button.xcard').first()).toBeVisible();
    await expectFits(page, 'story');
    expect(await page.evaluate(() => (window as any).__back())).toBe(true);
    await expect(page.locator('.screen .worlds, .screen .pager').first()).toBeVisible();
  });

  test('shop: its own screen from the title', async ({ page }) => {
    await toShop(page);
    await expect(page.locator('.screen.shop-screen .tabs')).toHaveCount(0);
    // not a page of the notebook: no notebook look, no notebook download
    await expect(page.locator('.screen.notebook')).toHaveCount(0);
    expect(await page.evaluate(() => performance.getEntriesByType('resource').some((r) => /\/notebook[-.][^/]*\.js/.test(r.name)))).toBe(false);
    await expectFits(page, 'shop');
  });

  ['colors', 'accessories', 'part skins'].forEach((name, i) => {
    test(`shop: ${name}`, async ({ page }) => {
      await toShop(page);
      const cats = page.locator('.shop-cats .chip');
      await expect(cats).toHaveCount(3);
      await cats.nth(i).click();
      await expectFits(page, `shop category "${name}"`);
    });
  });

  // a Chispa that does not wave keeps its arm raised at the shoulder (it once hung below the body)
  test('shop: Chispa\'s arm is at the shoulder', async ({ page }) => {
    await toShop(page);
    const svg = page.locator('.shop-preview svg.chispa');
    await expect(svg).toBeVisible();
    const [s, a] = await Promise.all([svg.boundingBox(), svg.locator('.ch-arm').boundingBox()]);
    expect(a!.x + a!.width / 2).toBeGreaterThan(s!.x + s!.width * 0.6);       // on Chispa's right
    expect(a!.y + a!.height).toBeLessThan(s!.y + s!.height * 0.86);          // not hanging below the body
  });

  test('experiment card', async ({ page }) => {
    await toNotebook(page);
    await page.locator('button.xcard').first().click();
    await expect(page.locator('.modal')).toBeVisible();
    await expectFits(page, 'experiment card');
    await expect(page.locator('.modal .formula'), 'kids do not see formulas').toHaveCount(0);
  });

  test('experiment card (adult: with the formula)', async ({ page }) => {
    await toNotebook(page, 0, { profile: { name: 'Clara', mode: 'explorer', onboarded: true, age: 'adult' } });
    await page.locator('button.xcard').first().click();
    await expect(page.locator('.modal .formula')).toBeVisible();
    await expectFits(page, 'experiment card (adult)');
  });
});

test.describe('settings and families', () => {
  ['general', 'sound', 'game', 'breaks', 'accessibility'].forEach((name, i) => {
    test(`settings: ${name}`, async ({ page }) => {
      await open(page, SEED());
      await (await titleItem(page, /Ajustes|Settings/i)).click();
      await expect(page.locator('.panel.settings')).toBeVisible();
      if (i) await page.locator('.panel.settings .tabs .tab').nth(i).click();
      await expectFits(page, `settings tab "${name}"`);
    });
  });

  // the adult gate stays only where something leaves the app (backup, sharing, external links)
  test('backup: the adult gate fits', async ({ page }) => {
    await open(page, SEED());
    await (await titleItem(page, /Copia de seguridad|Backup/i)).click();
    await settle(page, 250);
    expect(await passAdultGate(page, () => expectFits(page, 'adult gate'))).toBe(true);
  });

  ['what they learned', 'the game', 'learning', 'privacy'].forEach((name, i) => {
    test(`families: ${name}`, async ({ page }) => {
      await open(page, SEED());
      await (await titleItem(page, /familias|families/i)).click();
      await settle(page, 250);
      await expect(page.locator('.panel.families'), 'Para familias opens straight away (no adult gate)').toBeVisible();
      if (i) await page.locator('.panel.families .tabs .tab').nth(i).click();
      await expectFits(page, `families tab "${name}"`);
    });
  });
});

// a kid stuck on a level (6 runs) may play the next one and come back later; only one can wait
test('levels: a stuck level opens the next one', async ({ page }) => {
  await toLevels(page, { stars: { 'w1-1': 3 }, tries: { 'w1-1': 1, 'w1-4': 6 } });
  await settle(page);
  const cards = page.locator('.lvl');
  await expect(cards.nth(1)).not.toHaveClass(/locked/);
  await expect(cards.nth(2), 'the level after the stuck one is open').not.toHaveClass(/locked/);
  await expect(cards.nth(3), 'but only one level can be skipped').toHaveClass(/locked/);
});

// special levels: a "relámpago" after levels 3 and 6, the grand finale at the end of each world
test.describe('special levels', () => {
  const W1 = ['w1-1', 'w1-4', 'w1-6', 'w1-5', 'w1-7', 'w1-2', 'w1-3', 'w1-8'];
  const stars = (n: number) => Object.fromEntries(W1.slice(0, n).map((id) => [id, 2]));

  test('the level list shows them and opens a lightning level', async ({ page }) => {
    await toLevels(page, { stars: stars(3) });
    await settle(page);
    const flash = page.locator('.lvl.flash').first();
    await expect(flash).toBeAttached();
    const next = page.locator('.pager-btn').last();
    for (let i = 0; i < 6 && !(await flash.isVisible()) && (await next.isEnabled()); i++) await next.click();
    await expect(flash).not.toHaveClass(/locked/);
    await expectFits(page, 'levels with a lightning level');
    await flash.click();
    await expect(page.locator('.game')).toBeVisible();
    await settle(page, 500);
    await expectFits(page, 'lightning level');
  });

  test('the grand finale opens once the world is done', async ({ page }) => {
    await toLevels(page, { stars: stars(8) });
    await settle(page);
    const fin = page.locator('.lvl.finale');
    const next = page.locator('.pager-btn').last();
    for (let i = 0; i < 6 && !(await fin.isVisible()) && (await next.isEnabled()); i++) await next.click();
    await expect(fin).not.toHaveClass(/locked/);
    await expectFits(page, 'levels with the grand finale');
    await fin.click();
    await expect(page.locator('.game')).toBeVisible();
    await settle(page, 500);
    await expectFits(page, 'grand finale');
  });
});

// "¡Novedades en el taller!": once after an update, for players who had already played
test.describe('what\'s new', () => {
  const OLD = { newsSeen: 'an-older-release' };
  test('a returning player sees it once, and it fits', async ({ page }) => {
    await open(page, SEED(OLD));
    await expect(page.locator('.modal .panel.news')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.news-item')).toHaveCount(3);
    await expect(page.locator('.news-item[data-news="engineer"]')).toHaveCount(0); // that one is for grown-ups
    await expectFits(page, 'what\'s new');
    await page.locator('.panel.news .btn.primary').click();
    await page.reload();
    await settle(page, 900);
    await expect(page.locator('.panel.news')).toHaveCount(0);
  });
  test('grown-ups are told about engineer mode first', async ({ page }) => {
    await open(page, SEED({ ...OLD, profile: { name: 'Ana', mode: 'explorer', onboarded: true, age: 'adult' } }));
    await expect(page.locator('.news-item').first()).toHaveAttribute('data-news', 'engineer');
    await expectFits(page, 'what\'s new (adult)');
  });
  test('"Try it" goes straight to the novelty', async ({ page }) => {
    await open(page, SEED(OLD));
    await page.locator('.news-item[data-news="space"] .news-try').click();
    await expect(page.locator('.goal.ch-rule.grav')).toBeAttached({ timeout: 10_000 });
  });
  test('a brand-new player never gets it', async ({ page }) => {
    await open(page, null);
    await settle(page, 900);
    await expect(page.locator('.panel.news')).toHaveCount(0);
  });
});

// comments, world ratings, classroom mode and the backup reminder
test.describe('for families and classrooms', () => {
  const W1 = ['w1-1', 'w1-4', 'w1-6', 'w1-5', 'w1-7', 'w1-2', 'w1-3'];
  test('"Contanos algo" is in the ⚙️ menu, behind the grown-up question', async ({ page }) => {
    await open(page, SEED());
    await gearButton(page).click();
    const item = page.locator('.sheet-item.fb-item');
    await expect(item).toBeVisible();
    await expectFits(page, 'options menu with comments');
    await item.click();
    await expect(page.locator('.modal').filter({ hasText: /\d+\s*[×x*·]\s*\d+/ })).toBeVisible();
  });

  test('finishing a world asks "¿Te gustó?" once, after its closing scene', async ({ page }) => {
    await open(page, SEED({ stars: Object.fromEntries(W1.map((id) => [id, 2])) }), '/?level=w1-8&solution=1');
    await page.locator('.big-go').click();
    await page.locator('.gamefoot .btn.play').click();
    await expect(page.locator('.modal .win')).toBeVisible({ timeout: 15_000 });
    await page.locator('.modal .win .win-next').click();
    await expect(page.locator('.story')).toBeVisible();
    await page.locator('.story .story-skip').click();
    await expect(page.locator('.modal .panel.rate')).toBeVisible();
    await expectFits(page, 'world rating');
    await page.locator('.rate-btn[data-rate="3"]').click();
    await expect(page.locator('.modal .panel.rate')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('chispa.save.v1:p1')!).ratings)).toEqual({ 1: 3 });
  });

  test('classroom mode: bigger screens and whose turn it is', async ({ page }) => {
    await open(page, SEED({ classroom: { groups: 3, turn: 1 } }), '/?level=w1-2');
    await expect(page.locator('.briefing .brief-turn')).toContainText('2');
    await expect(page.locator('body')).toHaveClass(/classroom/);
    await expectFits(page, 'briefing, classroom');
  });

  test('settings: the classroom row fits', async ({ page }) => {
    await open(page, SEED({ classroom: { groups: 4, turn: 0 } }));
    await (await titleItem(page, /Ajustes|Settings/i)).click();
    await page.locator('.panel.settings .tabs .tab').nth(2).click();
    await expect(page.locator('.class-seg')).toBeVisible();
    await expectFits(page, 'settings: game, classroom');
  });

  test('a month without a copy of real progress: a reminder for grown-ups', async ({ page }) => {
    const many = Object.fromEntries(['w1-1', 'w1-4', 'w1-6', 'w1-5', 'w1-7', 'w1-2', 'w1-3', 'w1-8', 'w2-1', 'w2-6'].map((id) => [id, 3]));
    await open(page, SEED({ stars: many }));
    await page.evaluate(() => localStorage.removeItem('chispa.device.v1'));
    await page.reload();
    await expect(page.locator('.modal .panel.nudge')).toBeVisible({ timeout: 5000 });
    await expectFits(page, 'backup reminder');
    await page.locator('.panel.nudge .btn.ghost').click();
    await page.reload();
    await settle(page, 1200);
    await expect(page.locator('.panel.nudge')).toHaveCount(0); // not again for two weeks
  });
});

test.describe('opening animation', () => {
  /** a launch where the intro plays (the helpers skip it everywhere else) */
  const launch = async (page: Page, fullSeen: boolean) => {
    await page.addInitScript((seen) => {
      localStorage.setItem('chispa.device.v1', JSON.stringify({ backupAskAt: Date.now() }));
      if (seen) localStorage.setItem('chispa.introFull', '1');
    }, fullSeen);
    await page.goto('/');
  };

  test('first time: the little machine, then Chispa and the logo; a tap goes to the game', async ({ page }) => {
    await launch(page, false);
    await expect(page.locator('.intro.full .intro-machine svg')).toBeVisible();
    // the burst with the logo comes after the bulb lights
    await expect(page.locator('.intro-machine svg.lit')).toHaveCount(1, { timeout: 4000 });
    await expect(page.locator('.intro-title .logo-img')).toBeVisible();
    await page.mouse.click(20, 20);
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 2000 });
    await expect(page.locator('.screen.onboard')).toBeVisible();
  });

  test('later launches: only the short ending, and it ends by itself', async ({ page }) => {
    await launch(page, true);
    await expect(page.locator('.intro.short')).toBeVisible();
    await expect(page.locator('.intro-machine')).toHaveCount(0);
    await expect(page.locator('.intro')).toHaveCount(0, { timeout: 4000 });
    await expect(page.locator('.screen.onboard')).toBeVisible();
  });
});
