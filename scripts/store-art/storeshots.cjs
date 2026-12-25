const { chromium } = require('playwright');
const CONTENT_V = +require('fs').readFileSync(require('path').join(__dirname, '../../src/storage.ts'), 'utf8').match(/CONTENT_VERSION = (\d+)/)[1];
const fs = require('fs');
const path = require('path');
// the newest "what's new" (src/news.json): already seen, so it doesn't cover the screens
const NEWS_ID = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'news.json'), 'utf8')).releases[0].id;
(async () => {
  const out = process.argv[2];
  const lang = process.argv[3] || 'es';
  const b = await chromium.launch();
  const sc = { prologue: true }; for (let w = 1; w <= 10; w++) sc[`w${w}-in`] = true;
  const stars = {}; for (const id of ['w1-1','w1-2','w1-3','w1-4','w1-5','w1-6','w1-7','w1-8','w2-1','w2-2','w2-3']) stars[id] = 3;
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  await p.goto('http://localhost:5173/');
  await p.evaluate(([sc, stars, lang, newsSeen, CONTENT_V]) => { localStorage.setItem('chispa.players.v1', JSON.stringify({ current: 'p1', ids: ['p1'] })); localStorage.setItem('chispa.save.v1:p1', JSON.stringify({ lang, contentV: CONTENT_V, tutorialDone: true, newsSeen, scenes: sc, seen: { 'pg:w4-8': true, 'pg:w9-1': true, 'pg:w1-4': true }, profile: { name: 'Sol', onboarded: true, g: 'a' }, stars, stats: { prevOff: 1 } }));
    // a backup reminder was just shown on this device (it would cover the screens)
    localStorage.setItem('chispa.device.v1', JSON.stringify({ backupAskAt: Date.now() }));
    sessionStorage.setItem('chispa.intro', '1');
    // the store shots are for all year: without the holiday season's snow and hat (src/season.ts)
    sessionStorage.setItem('taller.fiestas', '0'); }, [sc, stars, lang, NEWS_ID, CONTENT_V]);
  const shot = async (name) => { await p.screenshot({ path: `${out}/${name}.png` }); console.log(name); };
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(2500); await p.addStyleTag({ content: '.home-foot{visibility:hidden}' }); await shot('01-portada');
  const run = async (id, t, name) => {
    await p.goto(`http://localhost:5173/?level=${id}&solution=1`); await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('.big-go')?.click()); await p.waitForTimeout(400);
    await p.evaluate(() => window.__game.start()); await p.waitForTimeout(t); await shot(name);
  };
  await run('w10-8', 4200, '02-reaccion-en-cadena');
  await run('w9-6', 2600, '03-luz-y-lupa');
  await run('w4-8', 3000, '04-correas-y-cables');
  await p.goto('http://localhost:5173/?level=w2-4'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.big-go')?.click()); await p.waitForTimeout(400);
  await p.click('.hintbtn'); await p.waitForTimeout(300); await p.click('.clue-card .btn.primary'); await p.waitForTimeout(700); await shot('05-pistas-de-chispa');
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(800);
  await p.locator('.tile-map').click(); await p.waitForTimeout(1500); await shot('06-mundos');
  // the notebook: an experiment to try at home (what grown-ups look for)
  await p.goto('http://localhost:5173/'); await p.waitForTimeout(800);
  await p.locator('.tile-notebook').click(); await p.waitForTimeout(900);
  await p.locator('button.xcard').first().click().catch(() => {});
  await p.waitForTimeout(900); await shot('07-cuaderno');
  await b.close();
})();
