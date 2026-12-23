// Steam store and library graphics, from the same drawing and logo as the Google Play feature graphic.
// Usage: node scripts/store-art/steam.cjs [es|en|...]   → docs/store/steam/<lang>/
// Steam asks for artwork plus the game's logo only (no taglines, prices or awards on capsules), and
// for the library hero, artwork alone (Steam draws the logo over it).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..');
const lang = process.argv[2] || 'es';
const out = path.join(root, 'docs/store/steam', lang);
fs.mkdirSync(out, { recursive: true });

const logoFile = { es: 'logo-color.svg', en: 'logo-color-en.svg', pt: 'logo-color-pt.svg', fr: 'logo-color-fr.svg', it: 'logo-color-it.svg' }[lang];
const logo = fs.readFileSync(path.join(root, 'docs/logo/final', logoFile), 'utf8').replace(/width="\d+" height="\d+"/, 'style="width:100%;height:auto;display:block"');
const art = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'docs/store/art/feature-art.jpg')).toString('base64');
// the drawing is 2000×1000: sky on the left, Chispa and the machine on the right
const SKY = 'linear-gradient(180deg,#2f8fe6 0%,#5fb4f2 55%,#8fd0f7 100%)';
const glow = 'drop-shadow(0 0 16px rgba(255,255,255,.7)) drop-shadow(0 6px 0 rgba(45,35,71,.25))';

/** name, size, and the page: art positioning + where the logo goes (null = no logo) */
const ASSETS = [
  // store: header capsule (top of the store page, "more like this", etc.)
  { name: 'header-capsule', w: 920, h: 430, bg: `url(${art}) 78% 50%/cover`, logo: { left: 4, top: 9, width: 47, rot: -4 } },
  // store: small capsule (search results, lists): the logo has to be readable tiny, so it is large
  { name: 'small-capsule', w: 462, h: 174, bg: `url(${art}) 100% 62%/auto 135%`, logo: { left: 2.5, top: 6, width: 52, rot: -3 } },
  // store: main capsule (front page carousel)
  { name: 'main-capsule', w: 1232, h: 706, bg: `url(${art}) 80% 50%/cover`, logo: { left: 4, top: 8, width: 46, rot: -4 } },
  // store: vertical capsule (seasonal sales); library: capsule (the player's library grid)
  { name: 'vertical-capsule', w: 748, h: 896, tall: true, logo: { left: 8, top: 4, width: 84, rot: -3 } },
  { name: 'library-capsule', w: 600, h: 900, tall: true, logo: { left: 7, top: 4, width: 86, rot: -3 } },
  // library: header (same size as the store header capsule)
  { name: 'library-header', w: 920, h: 430, bg: `url(${art}) 78% 50%/cover`, logo: { left: 4, top: 9, width: 47, rot: -4 } },
  // library: hero, art only (no logo, no text): the logo below is drawn on top of it by Steam
  { name: 'library-hero', w: 3840, h: 1240, bg: `url(${art}) 50% 42%/cover`, logo: null },
  // library: logo on a transparent background
  { name: 'library-logo', w: 1280, h: 720, transparent: true, logo: { left: 5, top: 8, width: 90, rot: 0 } },
  // store: page background (optional)
  { name: 'page-background', w: 1438, h: 810, bg: `url(${art}) 50% 50%/cover`, logo: null, dim: true },
];

(async () => {
  const b = await chromium.launch();
  for (const a of ASSETS) {
    const p = await b.newPage({ viewport: { width: a.w, height: a.h }, deviceScaleFactor: 1 });
    // tall capsules: the drawing's right half at the bottom, a sky above it for the logo
    const body = a.transparent ? 'background:transparent'
      : a.tall ? `background:${SKY}`
      : `background:${a.bg} no-repeat`;
    const L = a.logo;
    await p.setContent(`<style>*{margin:0}html,body{width:${a.w}px;height:${a.h}px;overflow:hidden}
      body{${body};position:relative}
      .art{position:absolute;right:0;bottom:0;height:74%;width:100%;background:url(${art}) 88% 100%/auto 100% no-repeat;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 22%)}
      ${a.dim ? 'body::after{content:"";position:absolute;inset:0;background:rgba(27,23,48,.55)}' : ''}
      .logo{position:absolute;left:${L?.left}%;top:${L?.top}%;width:${L?.width}%;transform:rotate(${L?.rot}deg);filter:${a.transparent ? 'none' : glow}}
      </style>${a.tall ? '<div class="art"></div>' : ''}${L ? `<div class="logo">${logo}</div>` : ''}`);
    await p.waitForTimeout(150);
    const file = path.join(out, `${a.name}.png`);
    await p.screenshot({ path: file, omitBackground: !!a.transparent });
    console.log(file);
    await p.close();
  }
  await b.close();
})();
