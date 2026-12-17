const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const R = require('path').resolve(__dirname, '../..') + '/';
const b64 = (p, t) => `data:${t};base64,${fs.readFileSync(R + p).toString('base64')}`;
const font = (f) => b64('node_modules/@fontsource/' + f, 'font/woff2');
const CSS = `@font-face{font-family:B;font-weight:800;src:url(${font('baloo-2/files/baloo-2-latin-800-normal.woff2')})}
@font-face{font-family:N;font-weight:800;src:url(${font('nunito/files/nunito-latin-800-normal.woff2')})}
*{margin:0;box-sizing:border-box}body{font-family:N;font-weight:800;color:#2d2347;overflow:hidden}
.logo{font-family:B;color:#fff;-webkit-text-stroke:var(--st,12px) #2d2347;paint-order:stroke fill;text-shadow:0 var(--sh,7px) 0 #2d2347;line-height:.86}
.logo .s{display:block}.logo .b{display:block;color:#ffd166}
.pill{display:inline-block;background:#fff7e8;border:5px solid #2d2347;border-radius:999px;padding:12px 28px;box-shadow:0 7px 0 #2d2347}
.art{display:block;width:100%;border:6px solid #2d2347;border-radius:28px;object-fit:cover}`;
const art = (n) => b64(`src/assets/story/${n}.webp`, 'image/webp');
// the game's logo (docs/logo), on a paper card so it reads over any colour
const LOGO = fs.readFileSync(R + 'docs/logo/final/logo-color.svg', 'utf8').replace(/width="\d+" height="\d+"/, 'style="width:100%;height:auto;display:block"');
const logoCard = (w) => `<div style="width:${w}px;background:#fff7e8;border:6px solid #2d2347;border-radius:44px;padding:22px 40px 26px;box-shadow:0 10px 0 #2d2347;transform:rotate(-3deg)">${LOGO}</div>`;
const shot = (n) => b64(`docs/prensa/capturas/${n}.jpg`, 'image/jpeg');
const out = R + 'docs/prensa/';
// printed pieces carry the QR of the stable page in public/app.html (same as QR_URL in src/share.ts)
const QR_URL = 'https://yamils.github.io/taller-yamil/app.html';
const jobs = [
  ['poster.png', 1240, 1754, `<body style="background:#ff8c42;padding:60px;display:flex;flex-direction:column;justify-content:space-between;gap:30px;align-items:center;height:1754px;text-align:center">
   ${logoCard(720)}
   <img class="art" src="${art('w4')}" style="aspect-ratio:2/1;width:88%">
   <div style="font-size:58px;line-height:1.15;color:#fff;-webkit-text-stroke:10px #2d2347;paint-order:stroke fill;font-family:B">Armá inventos locos<br>y aprendé física de verdad</div>
   <div style="display:flex;gap:22px;flex-wrap:wrap;justify-content:center;font-size:34px"><span class="pill">110 niveles</span><span class="pill">Sin anuncios</span><span class="pill">Funciona sin internet</span><span class="pill">Para chicos y grandes</span></div>
   <div style="display:flex;gap:34px;align-items:center;width:88%"><img class="art" src="${art('w10-out')}" style="aspect-ratio:2/1;flex:1;min-width:0">{{QR_BIG}}</div></body>`],
  ['post-1-presentacion.png', 1080, 1350, `<body style="background:#2ec4b6;padding:60px;height:1350px;display:flex;flex-direction:column;justify-content:space-evenly;gap:30px;align-items:center;text-align:center">
   ${logoCard(600)}
   <img class="art" src="${art('prologue')}" style="aspect-ratio:2/1">
   <div style="font-size:50px;line-height:1.2">¿Te animás a terminar<br>el Gran Invento?</div>
   <span class="pill" style="font-size:34px">Un juego de física para chicos curiosos</span></body>`],
  ['post-2-como-se-juega.png', 1080, 1350, `<body style="background:#8e7dff;padding:60px;height:1350px;display:flex;flex-direction:column;justify-content:space-evenly;gap:30px;align-items:center;text-align:center">
   <div class="logo" style="font-size:86px;--st:12px">¿Cómo se juega?</div>
   <img class="art" src="${shot('02-reaccion-en-cadena')}" style="aspect-ratio:16/9">
   <div style="display:flex;flex-direction:column;gap:20px;font-size:40px;text-align:left;width:100%">
     <span class="pill" style="border-radius:28px">1. Mirá qué hay que lograr 🎯</span>
     <span class="pill" style="border-radius:28px">2. Poné rampas, trampolines, imanes… 🧩</span>
     <span class="pill" style="border-radius:28px">3. ¡Arrancá y mirá la reacción en cadena! ▶️</span></div></body>`],
  ['post-3-para-familias.png', 1080, 1350, `<body style="background:#ffd166;padding:60px;height:1350px;display:flex;flex-direction:column;justify-content:space-evenly;gap:30px;align-items:center;text-align:center">
   <div class="logo" style="font-size:80px;--st:12px">Pensado para familias</div>
   <img class="art" src="${art('w9')}" style="aspect-ratio:2/1">
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;font-size:34px;width:100%">
     <span class="pill" style="border-radius:28px">🚫 Sin anuncios</span><span class="pill" style="border-radius:28px">🔒 Sin datos personales</span>
     <span class="pill" style="border-radius:28px">📶 Sin internet</span><span class="pill" style="border-radius:28px">💡 Pistas, no respuestas</span></div>
   <div style="display:flex;gap:28px;align-items:center;justify-content:center"><div style="font-size:36px;line-height:1.3;text-align:left">Cada invento trae<br>un experimento<br>para probar en casa 🏠</div>{{QR}}</div></body>`],
];
(async () => {
  const qr = 'data:image/svg+xml;base64,' + Buffer.from(await require('qrcode').toString(QR_URL, { type: 'svg', margin: 0, color: { dark: '#2d2347', light: '#ffffff' } })).toString('base64');
  const qrBox = (px, label) => `<div style="background:#fff;border:5px solid #2d2347;border-radius:22px;padding:${px/9}px ${px/9}px 8px;box-shadow:0 7px 0 #2d2347;display:flex;flex-direction:column;align-items:center;gap:6px"><img src="${qr}" style="width:${px}px;height:${px}px"><b style="font-family:B;font-size:${px/6}px">${label}</b></div>`;
  for (const j of jobs) j[3] = j[3].replace('{{QR_BIG}}', qrBox(210, 'Escaneá y jugá')).replace('{{QR}}', qrBox(150, 'Escaneá y jugá'));
  const b = await chromium.launch();
  for (const [name, w, h, html] of jobs) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<style>${CSS}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: out + name.replace('.png', '.jpg'), type: 'jpeg', quality: 88 }); await p.close(); console.log(name);
  }
  await b.close();
})();
