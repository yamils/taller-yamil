// Smoke test of the packaged desktop version (run on GitHub Actions after packaging for Linux):
//  1. the game opens from the bundled files, with no errors, and draws its first screen;
//  2. closing it writes the save file Steam Cloud syncs;
//  3. on "another computer" (an empty profile) the game brings that progress back from the file.
// Usage: xvfb-run node desktop/smoke.cjs <path to the TallerDeYamil executable>
const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const exe = path.resolve(process.argv[2]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'taller-smoke-'));
const dataHome = path.join(tmp, 'xdg');
const saveFile = path.join(dataHome, 'TallerDeYamil', 'save', 'taller-save.json');
const fail = (msg) => { console.error(`✗ ${msg}`); process.exit(1); };

async function open(profile) {
  const app = await electron.launch({
    executablePath: exe,
    args: ['--no-sandbox', `--user-data-dir=${path.join(tmp, profile)}`],
    env: { ...process.env, XDG_DATA_HOME: dataHome },
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.waitForLoadState('load');
  await page.waitForTimeout(4000);
  return { app, page, errors };
}

(async () => {
  // 1 + 2: first computer
  let { app, page, errors } = await open('pc1');
  const info = await page.evaluate(() => ({ url: location.href, bridge: !!window.tallerDesktop, text: document.body.innerText.slice(0, 200), keys: localStorage.length }));
  console.log('first screen:', JSON.stringify(info));
  if (!info.url.startsWith('app://')) fail(`not served from app:// (${info.url})`);
  if (!info.bridge) fail('the desktop bridge is missing');
  if (!info.text.trim()) fail('the first screen is empty');
  await page.screenshot({ path: path.join(__dirname, 'smoke.png') });
  await page.evaluate(() => localStorage.setItem('taller.smoke', 'pc1'));
  await app.close();
  if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
  if (!fs.existsSync(saveFile)) fail(`no save file at ${saveFile}`);
  const saved = JSON.parse(fs.readFileSync(saveFile, 'utf8'));
  if (saved.items?.['taller.smoke'] !== 'pc1') fail('the save file does not have the progress');
  console.log(`✓ save file written (${Object.keys(saved.items).length} keys)`);

  // 3: second computer, same Steam Cloud file
  ({ app, page, errors } = await open('pc2'));
  const back = await page.evaluate(() => localStorage.getItem('taller.smoke'));
  await app.close();
  if (back !== 'pc1') fail(`the progress did not come back from the save file (got ${back})`);
  if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
  console.log('✓ progress restored on a new profile');
})().catch((e) => fail(e.stack || String(e)));
