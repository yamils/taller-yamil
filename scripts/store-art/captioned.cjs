const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = require('path').resolve(__dirname, '../..');
const shots = process.argv[2]; const out = process.argv[3];
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'node_modules/@fontsource', f)).toString('base64');
const fonts = `@font-face{font-family:B;font-weight:800;src:url(${font('baloo-2/files/baloo-2-latin-800-normal.woff2')})}
@font-face{font-family:N;font-weight:700;src:url(${font('nunito/files/nunito-latin-700-normal.woff2')})}`;
const lang = process.argv[4] || 'es';
const COLORS = ['#ff8c42', '#2ec4b6', '#8e7dff', '#ffd166', '#4cc9f0', '#ef476f', '#06d6a0'];
const FILES = ['01-portada', '02-reaccion-en-cadena', '03-luz-y-lupa', '04-correas-y-cables', '05-pistas-de-chispa', '06-mundos', '07-cuaderno'];
const TEXT = {
 es: [['¡Armá inventos locos!', 'Física de verdad, para chicos y grandes'],
      ['Reacciones en cadena', 'Rampas, dominós, trampolines… ¡y que todo arranque!'],
      ['Luz, espejos e imanes', 'Gravedad, energía, fuerzas y luz, jugando'],
      ['Correas y cables que conectás vos', 'Engranajes, generadores y electricidad'],
      ['Pistas que te hacen pensar', 'Chispa te da ideas, nunca la respuesta'],
      ['110 niveles en 10 mundos', 'Gratis · Sin anuncios · Sin internet'],
      ['Experimentos para hacer en casa', 'Cada nivel ganado trae uno para probar juntos']],
 en: [['Build crazy inventions!', 'Real physics, for kids and grown-ups'],
      ['Chain reactions', 'Ramps, dominoes, trampolines… and off it goes!'],
      ['Light, mirrors and magnets', 'Gravity, energy, forces and light, by playing'],
      ['Belts and wires you connect', 'Gears, generators and electricity'],
      ['Hints that make you think', 'Spark gives ideas, never the answer'],
      ['110 levels in 10 worlds', 'Free · No ads · Works offline'],
      ['Experiments to try at home', 'Every level you win brings one to try together']],
 pt: [['Monte invenções malucas!', 'Física de verdade, para crianças e adultos'],
      ['Reações em cadeia', 'Rampas, dominós, trampolins… e tudo começa!'],
      ['Luz, espelhos e ímãs', 'Gravidade, energia, forças e luz, brincando'],
      ['Correias e cabos que você liga', 'Engrenagens, geradores e eletricidade'],
      ['Dicas que fazem pensar', 'A Faísca dá ideias, nunca a resposta'],
      ['110 fases em 10 mundos', 'Grátis · Sem anúncios · Sem internet'],
      ['Experimentos para fazer em casa', 'Cada fase vencida traz um para testar juntos']],
 // French and Italian follow docs/GLOSARIO_FR_IT.md (Étincelle, Scintilla; tu to the player)
 fr: [['Construis des inventions folles\u00a0!', 'De la vraie physique, pour petits et grands'],
      ['Réactions en chaîne', 'Rampes, dominos, trampolines… et tout démarre\u00a0!'],
      ['Lumière, miroirs et aimants', 'Gravité, énergie, forces et lumière, en jouant'],
      ['Courroies et câbles que tu relies', 'Engrenages, générateurs et électricité'],
      ['Des indices qui font réfléchir', 'Étincelle donne des idées, jamais la réponse'],
      ['110 niveaux dans 10 mondes', 'Gratuit · Sans pub · Sans connexion'],
      ['Des expériences à faire à la maison', 'Chaque niveau gagné en apporte une à tester ensemble']],
 it: [['Crea invenzioni pazzesche!', 'Fisica vera, per bambini e grandi'],
      ['Reazioni a catena', 'Rampe, domino, trampolini… e tutto parte!'],
      ['Luce, specchi e calamite', 'Gravità, energia, forze e luce, giocando'],
      ['Cinghie e cavi che colleghi tu', 'Ingranaggi, generatori ed elettricità'],
      ['Indizi che fanno pensare', 'Scintilla dà idee, mai la risposta'],
      ['110 livelli in 10 mondi', 'Gratis · Senza pubblicità · Senza internet'],
      ['Esperimenti da fare a casa', 'Ogni livello vinto ne porta uno da provare insieme']],
};
if (!TEXT[lang]) { console.error(`captioned.cjs: no captions for "${lang}" (es, en, pt, fr, it)`); process.exit(1); }
const P = FILES.map((f, i) => [f, COLORS[i], ...TEXT[lang][i]]);
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  for (const [f, bg, t, sub] of P) {
    const img = 'data:image/png;base64,' + fs.readFileSync(path.join(shots, f + '.png')).toString('base64');
    let conf = ''; let seed = f.length * 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { const x = rnd() * 1920, y = rnd() * 1080, r = rnd() * 360; const c = ['#fff', '#2d2347', '#fff7e8'][i % 3];
      conf += i % 2 ? `<div class="c" style="left:${x}px;top:${y}px;transform:rotate(${r}deg);background:${c}"></div>` : `<div class="s" style="left:${x}px;top:${y}px;transform:rotate(${r}deg);color:${c}">★</div>`; }
    await pg.setContent(`<style>${fonts}
    *{margin:0;box-sizing:border-box} body{width:1920px;height:1080px;background:${bg};overflow:hidden;position:relative;font-family:N}
    body:before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 18% 30%,rgba(255,255,255,.28),transparent 55%)}
    .c{position:absolute;width:22px;height:10px;border-radius:5px;opacity:.35}.s{position:absolute;font-size:30px;opacity:.35}
    .txt{position:absolute;left:80px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:28px}
    h1{font-family:B;font-weight:800;font-size:80px;overflow-wrap:anywhere;line-height:.98;color:#fff;-webkit-text-stroke:14px #2d2347;paint-order:stroke fill;text-shadow:0 8px 0 #2d2347}
    p{font-size:40px;line-height:1.2;color:#2d2347;background:#fff7e8;border:5px solid #2d2347;border-radius:26px;padding:18px 26px;box-shadow:0 8px 0 #2d2347}
    .dev{position:absolute;right:70px;top:50%;transform:translateY(-50%) rotate(-1.5deg);width:1180px;padding:26px;background:#2d2347;border-radius:54px;box-shadow:0 18px 0 rgba(45,35,71,.45)}
    .dev img{display:block;width:100%;border-radius:30px}
    .dev:after{content:'';position:absolute;left:8px;top:50%;width:10px;height:70px;margin-top:-35px;border-radius:5px;background:#4b3f6b}
    </style>${conf}<div class="txt"><h1>${t}</h1><p>${sub}</p></div><div class="dev"><img src="${img}"></div>`);
    await pg.waitForTimeout(150);
    await pg.screenshot({ path: path.join(out, f + '.png') });
  }
  await b.close();
})();
