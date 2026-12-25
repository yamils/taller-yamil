const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = require('path').resolve(__dirname, '../..');
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'node_modules/@fontsource', f)).toString('base64');
const lang = process.argv[4] || 'es';
// size: the Google Play feature graphic is 1024×500; link previews (WhatsApp, social) use 1200×630
const [W, H] = (process.argv[5] || '1024x500').split('x').map(Number);
const k = H / 500;
const TXT = { es: ['logo-color.svg', 'Armá inventos locos y aprendé física'], en: ['logo-color-en.svg', 'Build crazy inventions and learn physics'], pt: ['logo-color-pt.svg', 'Monte invenções malucas e aprenda física'],
  fr: ['logo-color-fr.svg', 'Construis des inventions folles et apprends la physique'], it: ['logo-color-it.svg', 'Crea invenzioni pazzesche e impara la fisica'] }[lang];
if (!TXT) { console.error(`feature.cjs: no text for "${lang}" (es, en, pt, fr, it)`); process.exit(1); }
// the logo (docs/logo, made by brand.py): the Y of Yamil is a wrench
const logo = fs.readFileSync(path.join(root, 'docs/logo/final', TXT[0]), 'utf8').replace(/width="\d+" height="\d+"/, 'style="width:100%;height:auto;display:block"');
const art = 'data:image/png;base64,' + fs.readFileSync(process.argv[2]).toString('base64');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.setContent(`<style>@font-face{font-family:B;font-weight:800;src:url(${font('baloo-2/files/baloo-2-latin-800-normal.woff2')})}
  @font-face{font-family:N;font-weight:800;src:url(${font('nunito/files/nunito-latin-800-normal.woff2')})}
  *{margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:url(${art}) right center/cover no-repeat;position:relative}
  .logo{position:absolute;left:${40 * k}px;top:${54 * k}px;width:${430 * k}px;transform:rotate(-4deg);filter:drop-shadow(0 0 18px rgba(255,255,255,.55))}
  .tag{position:absolute;left:${62 * k}px;top:${352 * k}px;font-family:N;font-weight:800;font-size:${23 * k}px;color:#2d2347;background:#fff7e8;border:4px solid #2d2347;border-radius:20px;padding:10px 20px;box-shadow:0 6px 0 #2d2347}
  </style><div class="logo">${logo}</div><div class="tag">${TXT[1]}</div>`);
  await p.waitForTimeout(200); await p.screenshot({ path: process.argv[3], ...(process.argv[3].endsWith('.jpg') ? { type: 'jpeg', quality: 86 } : {}) }); await b.close();
})();
