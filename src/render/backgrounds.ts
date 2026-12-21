// World backgrounds, pre-rendered once per theme/size into an offscreen canvas by Renderer.buildBg.
// Style (docs/ESTILO.md): soft depth layers (far = lighter and less saturated), light from the
// top-left with one highlight and one solid shadow per object, softened ink outlines that get
// fainter with distance, and a calm bottom third so the parts on the board always read first.
import { BOARD_H, BOARD_W, FLOOR_Y } from '../core/simulation';
import { INK, star } from './art';
import { alpha, mix } from './color';
import { MINE_CLUSTERS, paintCrystalBed, paintCrystalCluster } from './lowpolyScene';

type C = CanvasRenderingContext2D;
type Rnd = () => number;
const W = BOARD_W, H = BOARD_H, FY = FLOOR_Y, TAU = Math.PI * 2;

// ------------------------------------------------------------------ colour helpers
export { alpha, mix } from './color';
/** ink, faded toward a layer colour: far layers get softer outlines */
const edge = (layer: string, k: number) => mix(INK, layer, k);

function vfill(c: C, y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}
function glow(c: C, x: number, y: number, r: number, col: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(col, a));
  g.addColorStop(1, alpha(col, 0));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
/** wash the lower part of the board toward a quiet colour so parts stand out there */
function calm(c: C, col: string, a: number, from = H * 0.62) {
  c.fillStyle = vfill(c, from, FY, [[0, alpha(col, 0)], [1, alpha(col, a)]]);
  c.fillRect(0, from, W, FY - from);
}

// ------------------------------------------------------------------ shape helpers
/** a smooth rolling ridge through random heights; returns the path (open at the bottom) */
function ridge(c: C, base: number, amp: number, rnd: Rnd, step: number, dx = 0) {
  const pts: { x: number; y: number }[] = [];
  for (let x = -step + dx; x <= W + step; x += step) pts.push({ x, y: base - amp * (0.35 + rnd() * 0.65) });
  c.beginPath();
  c.moveTo(-40, H);
  c.lineTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    c.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  c.lineTo(W + 40, pts[pts.length - 1].y);
  c.lineTo(W + 40, H);
  c.closePath();
}
/** a hill layer: solid shadow on the right of each bump, a light rim on top, optional soft edge */
function hills(c: C, base: number, amp: number, seed: Rnd, step: number, fill: string, shade: string, light: string | null, line: string | null) {
  const s = seed();
  const mk = () => mulberrySmall(s);
  c.save(); c.translate(12, 4); ridge(c, base, amp, mk(), step); c.fillStyle = shade; c.fill(); c.restore();
  ridge(c, base, amp, mk(), step);
  c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = 3; c.strokeStyle = line; c.stroke(); }
  if (light) {
    c.save(); ridge(c, base, amp, mk(), step); c.clip();
    c.translate(-6, 7); ridge(c, base, amp, mk(), step);
    c.lineWidth = 5; c.strokeStyle = light; c.stroke();
    c.restore();
  }
}
function mulberrySmall(a: number): Rnd {
  let s = Math.floor(a * 1e9) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cloudPath(c: C, x: number, y: number, s: number) {
  c.beginPath();
  c.arc(x - 30 * s, y + 2 * s, 24 * s, 0, TAU);
  c.moveTo(x + 34 * s, y - 16 * s); c.arc(x, y - 16 * s, 34 * s, 0, TAU);
  c.moveTo(x + 62 * s, y - 2 * s); c.arc(x + 36 * s, y - 2 * s, 26 * s, 0, TAU);
  c.moveTo(x + 78 * s, y + 10 * s); c.arc(x + 62 * s, y + 10 * s, 16 * s, 0, TAU);
  c.roundRect(x - 54 * s, y, 132 * s, 26 * s, 13 * s);
}
/** a soft cloud: one solid shadow (down-right), one highlight (top-left), optional soft outline */
function cloud(c: C, x: number, y: number, s: number, fill: string, shade: string, line: string | null, a = 1) {
  c.save();
  c.globalAlpha = a;
  if (line) {
    c.lineWidth = 5 * s; c.strokeStyle = line; c.lineJoin = 'round';
    cloudPath(c, x, y, s); c.stroke();
    c.save(); c.translate(5 * s, 6 * s); cloudPath(c, x, y, s); c.stroke(); c.restore();
  }
  c.save(); c.translate(5 * s, 6 * s); cloudPath(c, x, y, s); c.fillStyle = shade; c.fill(); c.restore();
  cloudPath(c, x, y, s); c.fillStyle = fill; c.fill();
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.beginPath(); c.ellipse(x - 12 * s, y - 32 * s, 13 * s, 6 * s, -0.4, 0, TAU); c.fill();
  c.restore();
}

function gearPath(c: C, x: number, y: number, r: number, teeth: number, rot: number, hole = 0.34) {
  c.beginPath();
  const step = TAU / teeth;
  for (let k = 0; k < teeth; k++) {
    const a = rot + k * step;
    c.lineTo(x + Math.cos(a - step * 0.3) * r, y + Math.sin(a - step * 0.3) * r);
    c.lineTo(x + Math.cos(a - step * 0.17) * r * 1.2, y + Math.sin(a - step * 0.17) * r * 1.2);
    c.lineTo(x + Math.cos(a + step * 0.17) * r * 1.2, y + Math.sin(a + step * 0.17) * r * 1.2);
    c.lineTo(x + Math.cos(a + step * 0.3) * r, y + Math.sin(a + step * 0.3) * r);
  }
  c.closePath();
  if (hole) { c.moveTo(x + r * hole, y); c.arc(x, y, r * hole, 0, TAU, true); }
}
/** a filled background gear: solid shadow, body, top-left highlight, hub, soft outline */
function gearFilled(c: C, x: number, y: number, r: number, teeth: number, rot: number, fill: string, shade: string, line: string, holeCol?: string) {
  c.save();
  c.lineJoin = 'round';
  gearPath(c, x + r * 0.07, y + r * 0.08, r, teeth, rot); c.fillStyle = shade; c.fill('evenodd');
  gearPath(c, x, y, r, teeth, rot); c.fillStyle = fill; c.fill('evenodd');
  c.lineWidth = Math.max(2.5, r * 0.06); c.strokeStyle = line; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = Math.max(2, r * 0.07); c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r * 0.78, Math.PI * 1.05, Math.PI * 1.45); c.stroke();
  // spokes ring and hub
  c.strokeStyle = shade; c.lineWidth = Math.max(2, r * 0.05);
  c.beginPath(); c.arc(x, y, r * 0.62, 0, TAU); c.stroke();
  if (holeCol) { c.fillStyle = holeCol; c.beginPath(); c.arc(x, y, r * 0.34, 0, TAU); c.fill(); }
  c.fillStyle = shade; c.beginPath(); c.arc(x, y, r * 0.16, 0, TAU); c.fill();
  c.restore();
}

/** clustered sparkle (4-point star) */
function twinkle(c: C, x: number, y: number, r: number, col: string) {
  c.fillStyle = col;
  star(c, x, y, r, r * 0.32, 4); c.fill();
}

// =================================================================== the worlds
export function paintBackground(c: C, deco: string, rnd: Rnd) {
  switch (deco) {
    case 'garden': return garden(c, rnd);
    case 'toys': return toys(c, rnd);
    case 'wind': return wind(c, rnd);
    case 'factory': return factory(c, rnd);
    case 'blueprint': return blueprint(c, rnd);
    case 'fair': return fair(c, rnd);
    case 'sea': return sea(c, rnd);
    case 'mine': return mine(c, rnd);
    case 'space': return space(c, rnd);
    case 'clock': return clock(c, rnd);
    case 'moon': return onMoon(c, rnd);
    case 'jupiter': return onJupiter(c, rnd);
    case 'mars': return onMars(c, rnd);
    case 'orbit': return inOrbit(c, rnd);
    default: return garden(c, rnd);
  }
}

// ---------------------------------------------------------------- Buenos Aires, far away
// Small, faint silhouettes of the city the workshop lives in (the game is made in Buenos Aires):
// they sit on the horizon, never where parts go, and read as scenery, not as landmarks to spot.
function obelisco(c: C, x: number, base: number, h: number, fill: string) {
  const w = h * 0.085;
  c.fillStyle = fill;
  c.beginPath(); c.moveTo(x - w, base); c.lineTo(x - w * 0.62, base - h * 0.93); c.lineTo(x, base - h); c.lineTo(x + w * 0.62, base - h * 0.93); c.lineTo(x + w, base); c.closePath(); c.fill();
  c.fillStyle = 'rgba(30,40,60,.18)'; c.fillRect(x - w * 0.12, base - h * 0.8, w * 0.24, h * 0.06); // its little window
}
/** the giant steel flower in Plaza de las Naciones Unidas (Floralis Genérica) */
function floralis(c: C, x: number, base: number, s: number, fill: string, shade: string) {
  c.save(); c.translate(x, base); c.scale(s, s);
  c.strokeStyle = shade; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -40, 0, -78); c.stroke();
  c.fillStyle = fill;
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI / 2 + (k - 2.5) * 0.42;
    c.save(); c.translate(0, -80); c.rotate(a + Math.PI / 2);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(16, -26, 0, -58); c.quadraticCurveTo(-16, -26, 0, 0); c.fill();
    c.restore();
  }
  c.fillStyle = shade; c.beginPath(); c.arc(0, -80, 7, 0, TAU); c.fill();
  c.restore();
}
/** Puente de la Mujer: one leaning mast and its fan of cables over the water */
function puenteMujer(c: C, x: number, base: number, s: number, col: string) {
  c.save(); c.translate(x, base); c.scale(s, s);
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round';
  c.lineWidth = 6; c.beginPath(); c.moveTo(-90, 0); c.lineTo(110, 0); c.stroke();
  c.lineWidth = 7; c.beginPath(); c.moveTo(-20, 0); c.lineTo(40, -92); c.stroke();
  c.lineWidth = 1.6;
  for (let k = 1; k <= 6; k++) { const t = k / 6; c.beginPath(); c.moveTo(-20 + 60 * t, -92 * t); c.lineTo(-20 - k * 11, 0); c.stroke(); }
  c.restore();
}
/** Planetario Galileo Galilei: a round dome resting on slanted legs */
function planetario(c: C, x: number, base: number, s: number, fill: string, shade: string) {
  c.save(); c.translate(x, base); c.scale(s, s);
  c.strokeStyle = shade; c.lineWidth = 7; c.lineCap = 'round';
  for (const [x0, x1] of [[-44, -26], [44, 26], [-10, -4], [10, 4]]) { c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, -46); c.stroke(); }
  c.fillStyle = shade; c.beginPath(); c.ellipse(0, -48, 62, 12, 0, 0, TAU); c.fill();
  c.fillStyle = fill; c.beginPath(); c.arc(0, -54, 54, Math.PI, 0); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(-14, -70, 18, 0, TAU); c.fill();
  c.restore();
}

/** Arbórea Magna (Nicola Costantino, Parque de la Innovación): a tall bundle of steel trunks with
 *  tiers of branches full of leaves and a few coloured lights */
function arborea(c: C, x: number, base: number, h: number, steel: string, leaf: string, rnd: Rnd) {
  c.save(); c.lineCap = 'round';
  c.strokeStyle = steel;
  for (const dx of [-5, 0, 5]) { c.lineWidth = 4; c.beginPath(); c.moveTo(x + dx, base); c.lineTo(x + dx * 0.5, base - h); c.stroke(); }
  // tiers of branches, wider below, narrower toward the top
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const y = base - h * (0.42 + t * 0.13), span = h * (0.34 - t * 0.05);
    for (const side of [-1, 1]) {
      c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 8); c.quadraticCurveTo(x + side * span * 0.5, y - 4, x + side * span, y - 14); c.stroke();
      for (let k = 0; k < 7; k++) {
        const u = 0.35 + k * 0.1, lx = x + side * span * u, ly = y - 4 - u * 12 + (rnd() - 0.5) * 10;
        c.fillStyle = leaf; c.beginPath(); c.ellipse(lx, ly, 6, 3.4, side * 0.5, 0, TAU); c.fill();
      }
    }
  }
  c.fillStyle = leaf; c.beginPath(); c.ellipse(x, base - h - 4, 7, 4, 0, 0, TAU); c.fill();
  // a few of its LED leaves lit up
  for (let i = 0; i < 9; i++) {
    const t = rnd(), yy = base - h * (0.42 + t * 0.55), xx = x + (rnd() - 0.5) * h * 0.5 * (1 - t * 0.6);
    c.fillStyle = ['rgba(239,71,180,.55)', 'rgba(117,169,219,.65)', 'rgba(255,209,102,.6)'][i % 3];
    c.beginPath(); c.arc(xx, yy, 2.6, 0, TAU); c.fill();
  }
  c.restore();
}
/** The Parque de la Innovación's PI monogram as a big standing sign (corpóreo), with some depth.
 *  Geometry traced from the park's logo (a P whose bowl meets a slanted I). */
function piSign(c: C, x: number, base: number, h: number, front: string, side: string) {
  const k = h / 1315, ox = x - 936 * k, oy = base - 1405 * k;
  const P = (px: number, py: number): [number, number] => [ox + px * k, oy + py * k];
  const shape = () => {
    c.beginPath();
    // stem + top of the bowl + outer bowl down to its foot, then back along the counter
    c.moveTo(...P(250, 90)); c.lineTo(...P(740, 90));
    c.arc(...P(740, 585), 495 * k, -Math.PI / 2, Math.PI / 2);
    c.lineTo(...P(678, 1080)); c.lineTo(...P(678, 752)); c.lineTo(...P(740, 752));
    c.arc(...P(740, 585), 167 * k, Math.PI / 2, -Math.PI / 2, true);
    c.lineTo(...P(580, 418)); c.lineTo(...P(580, 1405)); c.lineTo(...P(250, 1405)); c.closePath();
    // the slanted I
    c.moveTo(...P(1295, 270)); c.lineTo(...P(1622, 270)); c.lineTo(...P(1370, 1405)); c.lineTo(...P(1040, 1405)); c.closePath();
  };
  // depth: the same letters a little to the side, darker
  c.save(); c.translate(h * 0.05, -h * 0.03); c.fillStyle = side; shape(); c.fill('nonzero'); c.restore();
  c.fillStyle = front; shape(); c.fill('nonzero');
  // a low plinth
  c.fillStyle = side; c.fillRect(ox + 230 * k, base, 1420 * k, h * 0.06);
}

// ---------------------------------------------------------------- 1 · El Patio (play)
function garden(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#8fd3fb'], [0.55, '#cdeefc'], [1, '#effaf5']]);
  c.fillRect(0, 0, W, H);
  // sun tucked into the top-left corner, where the light comes from (kept small: levels often start a ball up there)
  glow(c, 46, 40, 130, '#fff6c4', 0.6);
  c.save(); c.translate(46, 40);
  c.fillStyle = 'rgba(255,224,120,.35)';
  for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.beginPath(); c.roundRect(-5, -78, 10, 24, 5); c.fill(); }
  c.restore();
  c.fillStyle = '#f4b64a'; c.beginPath(); c.arc(50, 44, 40, 0, TAU); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(46, 40, 40, 0, TAU); c.fill();
  c.lineWidth = 4; c.strokeStyle = edge('#ffd166', 0.55); c.stroke();
  c.fillStyle = '#fff1bf'; c.beginPath(); c.ellipse(32, 24, 11, 6, -0.6, 0, TAU); c.fill();
  // clouds: far ones small and faint, near ones with a soft outline
  for (const [x, y, s] of [[420, 120, 0.7], [760, 80, 0.55], [1010, 150, 0.8]] as const) cloud(c, x, y, s, '#f3fbff', '#d8edf8', null, 0.9);
  for (const [x, y, s] of [[600, 210, 1.05], [1180, 92, 0.95], [300, 280, 0.8]] as const) cloud(c, x + rnd() * 20, y, s, '#ffffff', '#d5ebf7', '#9fc4dd');
  // far away, past the hills: the city's Obelisco, and the Parque de la Innovación's Arbórea Magna
  obelisco(c, 760, 540, 150, 'rgba(184,214,226,.9)');
  arborea(c, 420, 548, 200, 'rgba(176,196,206,.95)', 'rgba(196,214,222,.95)', rnd);
  // far blue-green hills, then the nearer green ones
  hills(c, 560, 90, rnd, 260, '#bfe3d2', '#acd6c3', '#d6efe2', null);
  // far tree tufts on the far hills
  for (const [x, y, s] of [[230, 520, 0.6], [270, 530, 0.45], [820, 515, 0.55], [870, 528, 0.4]] as const) tree(c, x, y, s, '#9fd3b3', '#8cc3a2', null);
  hills(c, 640, 70, rnd, 220, '#a6dc94', '#8fcb7f', '#c4eab3', '#6fae66');
  // on the near hill, the Parque de la Innovación's PI sign, like the one at the park's entrance
  piSign(c, 150, 628, 64, 'rgba(39,60,140,.85)', 'rgba(26,40,98,.85)');
  // the big friendly tree on the right
  tree(c, 1160, 520, 1.25, '#8fd083', '#78bf6d', edge('#8fd083', 0.62));
  // picket fence
  fence(c, 680, '#fffaf0', '#e8e6d4', edge('#e9f5e0', 0.74));
  // a quiet near lawn and a few flowers
  hills(c, 742, 22, rnd, 300, '#93d47f', '#84c672', null, null);
  for (let i = 0; i < 14; i++) {
    const x = 30 + rnd() * (W - 60), y = 735 + rnd() * 26;
    c.fillStyle = ['#ffafcc', '#fff', '#ffd166'][i % 3];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4, 2.6, 0, TAU); c.fill(); }
    c.fillStyle = '#f4a261'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill();
  }
  calm(c, '#e9f7e3', 0.35);
}
function tree(c: C, x: number, y: number, s: number, fill: string, shade: string, line: string | null) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const trunk = mix('#9c6644', fill, line ? 0.15 : 0.55);
  c.fillStyle = trunk; c.beginPath(); c.roundRect(-14, -10, 28, 170, 10); c.fill();
  if (line) { c.lineWidth = 4 / s; c.strokeStyle = line; c.stroke(); }
  const blob = () => {
    c.beginPath();
    c.arc(-48, -30, 52, 0, TAU); c.moveTo(60, -40); c.arc(10, -70, 66, 0, TAU);
    c.moveTo(108, -24); c.arc(58, -24, 50, 0, TAU); c.moveTo(60, 0); c.arc(6, 0, 54, 0, TAU);
  };
  if (line) { c.lineWidth = 8 / s; c.strokeStyle = line; blob(); c.stroke(); }
  c.save(); c.translate(10, 10); blob(); c.fillStyle = shade; c.fill(); c.restore();
  blob(); c.fillStyle = fill; c.fill();
  c.fillStyle = 'rgba(255,255,255,.28)';
  c.beginPath(); c.ellipse(-20, -104, 26, 14, -0.5, 0, TAU); c.fill();
  // a couple of leaf marks only
  c.strokeStyle = shade; c.lineWidth = 4; c.lineCap = 'round';
  for (const [lx, ly] of [[-50, -26], [36, -60], [20, -6]]) { c.beginPath(); c.arc(lx, ly, 12, 0.3, 1.6); c.stroke(); }
  c.restore();
}
function fence(c: C, top: number, fill: string, shade: string, line: string) {
  c.save();
  c.globalAlpha = 0.6;
  const railY = [top + 22, top + 52];
  for (const y of railY) {
    c.fillStyle = shade; c.fillRect(0, y + 4, W, 12);
    c.fillStyle = fill; c.fillRect(0, y, W, 12);
    c.lineWidth = 2.5; c.strokeStyle = line; c.strokeRect(-4, y, W + 8, 12);
  }
  for (let x = 14; x < W; x += 46) {
    const pick = () => { c.beginPath(); c.moveTo(x, FY); c.lineTo(x, top + 12); c.quadraticCurveTo(x, top, x + 12, top - 6); c.quadraticCurveTo(x + 24, top, x + 24, top + 12); c.lineTo(x + 24, FY); c.closePath(); };
    c.save(); c.translate(4, 0); pick(); c.fillStyle = shade; c.fill(); c.restore();
    pick(); c.fillStyle = fill; c.fill(); c.lineWidth = 2.5; c.strokeStyle = line; c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- 2 · La Juguetería (wonder)
function toys(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#ffcfe4'], [0.6, '#ffe6f1'], [1, '#fff3f8']]);
  c.fillRect(0, 0, W, H);
  // wallpaper: soft stripes and tiny stars
  c.fillStyle = 'rgba(255,255,255,.35)';
  for (let x = 0; x < W; x += 84) c.fillRect(x, 0, 36, 560);
  for (let y = 40; y < 540; y += 70) for (let x = (y / 70) % 2 ? 60 : 102; x < W; x += 84) { c.fillStyle = 'rgba(232,140,190,.22)'; star(c, x, y, 7, 3, 5); c.fill(); }
  // an arched window full of evening sky
  const wx = 640, wy = 90, ww = 230, wh = 250;
  c.fillStyle = '#e7a9c9'; c.beginPath(); c.roundRect(wx - ww / 2 + 8, wy + 10, ww, wh, [ww / 2, ww / 2, 14, 14]); c.fill();
  c.fillStyle = vfill(c, wy, wy + wh, [[0, '#b9b0ff'], [1, '#ffd2ec']]);
  c.beginPath(); c.roundRect(wx - ww / 2, wy, ww, wh, [ww / 2, ww / 2, 14, 14]); c.fill();
  c.lineWidth = 8; c.strokeStyle = '#fff7fb'; c.stroke();
  c.lineWidth = 3; c.strokeStyle = edge('#ffd6e8', 0.55);
  c.beginPath(); c.roundRect(wx - ww / 2 - 4, wy - 4, ww + 8, wh + 8, [ww / 2 + 4, ww / 2 + 4, 16, 16]); c.stroke();
  for (let i = 0; i < 12; i++) twinkle(c, wx - 90 + rnd() * 180, wy + 40 + rnd() * 140, 3 + rnd() * 4, 'rgba(255,255,255,.85)');
  c.fillStyle = '#fff4c9'; c.beginPath(); c.arc(wx + 50, wy + 70, 24, 0, TAU); c.fill();
  c.fillStyle = '#c3b5ff'; c.beginPath(); c.arc(wx + 62, wy + 62, 21, 0, TAU); c.fill();
  c.strokeStyle = '#fff7fb'; c.lineWidth = 7;
  c.beginPath(); c.moveTo(wx, wy + 4); c.lineTo(wx, wy + wh); c.moveTo(wx - ww / 2, wy + 150); c.lineTo(wx + ww / 2, wy + 150); c.stroke();
  // star garland across the top
  c.strokeStyle = alpha('#b06d97', 0.5); c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(0, 26); c.quadraticCurveTo(W / 4, 80, W / 2, 30); c.quadraticCurveTo((W * 3) / 4, 80, W, 26); c.stroke();
  for (let i = 1; i < 16; i++) {
    const x = (i / 16) * W, seg = x < W / 2 ? x / (W / 2) : (x - W / 2) / (W / 2);
    const y = 26 + Math.sin(seg * Math.PI) * 26 + 4;
    const col = ['#ffd166', '#8e7dff', '#2ec4b6', '#ef476f'][i % 4];
    c.strokeStyle = alpha('#b06d97', 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 14); c.stroke();
    c.fillStyle = mix(col, '#ffd6e8', 0.35); star(c, x, y + 26, 13, 6, 5); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = edge(col, 0.55); c.stroke();
  }
  // toys in niches sunk into the wall, faded into the wallpaper: a play tester's child took the
  // old jutting shelves for planks the ball could roll on, so nothing here looks like a ledge
  c.save(); c.globalAlpha = 0.5;
  niche(c, 40, 260, 360); niche(c, 40, 440, 300); niche(c, 900, 250, 340); niche(c, 960, 430, 280);
  const soft = (col: string) => mix(col, '#ffe6f1', 0.6);
  blocks(c, 70, 260, soft); gift(c, 272, 260, 50, soft('#8e7dff'), soft('#ffd166')); top(c, 350, 260, soft('#2ec4b6'));
  rings(c, 110, 440, soft); drum(c, 250, 440, soft);
  rocket(c, 950, 250, soft); blocks(c, 1080, 250, soft); gift(c, 1200, 250, 40, soft('#2ec4b6'), soft('#ef476f'));
  top(c, 1010, 430, soft('#8e7dff')); rings(c, 1140, 430, soft);
  c.restore();
  // wainscot: a quiet lower wall
  c.fillStyle = '#f6c3da'; c.fillRect(0, 560, W, FY - 560);
  c.fillStyle = '#fbd7e7'; c.fillRect(0, 560, W, 10);
  c.strokeStyle = edge('#f6c3da', 0.7); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 572); c.lineTo(W, 572); c.stroke();
  c.strokeStyle = 'rgba(176,109,151,.18)'; c.lineWidth = 3;
  for (let x = 30; x < W; x += 210) { c.beginPath(); c.roundRect(x, 600, 170, 140, 14); c.stroke(); }
  calm(c, '#fbe4ef', 0.35);
}
/** A recess in the wall the toys stand in: darker inside, a shadow under its top edge, no ledge sticking out. */
function niche(c: C, x: number, y: number, w: number) {
  const top = y - 120;
  c.fillStyle = '#f3bcd6'; c.beginPath(); c.roundRect(x, top, w, y - top + 8, 18); c.fill();
  c.fillStyle = 'rgba(176,109,151,.16)'; c.beginPath(); c.roundRect(x, top, w, 16, [18, 18, 0, 0]); c.fill();
  c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.roundRect(x - 3, top - 3, w + 6, y - top + 14, 20); c.stroke();
}
function blob3d(c: C, path: () => void, fill: string, line: string) {
  c.save(); c.translate(4, 4); path(); c.fillStyle = mix(fill, INK, 0.18); c.fill(); c.restore();
  path(); c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
}
function blocks(c: C, x: number, y: number, soft: (s: string) => string) {
  const cols = ['#ef476f', '#ffd166', '#2ec4b6'];
  const at = [[0, -40], [42, -40], [21, -80]];
  at.forEach(([dx, dy], i) => {
    const col = soft(cols[i]);
    blob3d(c, () => { c.beginPath(); c.roundRect(x + dx, y + dy, 38, 38, 7); }, col, edge(col, 0.7));
    c.fillStyle = 'rgba(255,255,255,.75)';
    if (i === 0) { c.beginPath(); c.arc(x + dx + 19, y + dy + 19, 8, 0, TAU); c.fill(); }
    else if (i === 1) { star(c, x + dx + 19, y + dy + 20, 10, 4.5, 5); c.fill(); }
    else { c.beginPath(); c.moveTo(x + dx + 19, y + dy + 9); c.lineTo(x + dx + 29, y + dy + 28); c.lineTo(x + dx + 9, y + dy + 28); c.closePath(); c.fill(); }
  });
}
/** a wrapped present: a toy-shop shape that can't be mistaken for a board part */
function gift(c: C, x: number, y: number, w: number, box: string, ribbon: string) {
  blob3d(c, () => { c.beginPath(); c.roundRect(x - w / 2, y - w * 0.8, w, w * 0.8, 6); }, box, edge(box, 0.7));
  c.fillStyle = ribbon; c.fillRect(x - 5, y - w * 0.8 + 1.5, 10, w * 0.8 - 3);
  blob3d(c, () => { c.beginPath(); c.roundRect(x - w / 2 - 5, y - w * 0.8 - 12, w + 10, 14, 5); }, mix(box, '#ffffff', 0.25), edge(box, 0.7));
  c.fillStyle = ribbon; c.strokeStyle = edge(box, 0.7); c.lineWidth = 2.5;
  for (const k of [-1, 1]) { c.beginPath(); c.ellipse(x + k * 10, y - w * 0.8 - 20, 10, 7, k * 0.5, 0, TAU); c.fill(); c.stroke(); }
}
function top(c: C, x: number, y: number, col: string) {
  blob3d(c, () => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 34, y - 26, x - 30, y - 40); c.lineTo(x + 30, y - 40); c.quadraticCurveTo(x + 34, y - 26, x, y); c.closePath(); }, col, edge(col, 0.7));
  c.fillStyle = mix(col, '#fff', 0.5); c.beginPath(); c.roundRect(x - 30, y - 46, 60, 10, 5); c.fill(); c.strokeStyle = edge(col, 0.7); c.lineWidth = 3; c.stroke();
  c.fillStyle = edge(col, 0.7); c.fillRect(x - 3, y - 60, 6, 14);
}
function rings(c: C, x: number, y: number, soft: (s: string) => string) {
  c.fillStyle = soft('#d4a373'); c.fillRect(x - 4, y - 92, 8, 92);
  ['#8e7dff', '#2ec4b6', '#ffd166', '#ef476f'].forEach((col, i) => {
    const w = 64 - i * 12, yy = y - 14 - i * 20;
    const cc = soft(col);
    blob3d(c, () => { c.beginPath(); c.roundRect(x - w / 2, yy - 8, w, 18, 9); }, cc, edge(cc, 0.7));
  });
  c.fillStyle = soft('#ef476f'); c.beginPath(); c.arc(x, y - 96, 8, 0, TAU); c.fill();
}
function drum(c: C, x: number, y: number, soft: (s: string) => string) {
  const body = soft('#ef476f');
  blob3d(c, () => { c.beginPath(); c.roundRect(x - 34, y - 52, 68, 52, 10); }, body, edge(body, 0.7));
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - 30, y - 44); c.lineTo(x - 10, y - 8); c.lineTo(x + 10, y - 44); c.lineTo(x + 30, y - 8); c.stroke();
  const rim = soft('#ffd166');
  c.fillStyle = rim; c.beginPath(); c.ellipse(x, y - 52, 34, 9, 0, 0, TAU); c.fill(); c.strokeStyle = edge(rim, 0.7); c.lineWidth = 3; c.stroke();
}
function rocket(c: C, x: number, y: number, soft: (s: string) => string) {
  const body = soft('#fff7e8'), fin = soft('#ef476f');
  blob3d(c, () => { c.beginPath(); c.moveTo(x - 30, y); c.lineTo(x - 18, y - 30); c.lineTo(x - 14, y); c.closePath(); c.moveTo(x + 30, y); c.lineTo(x + 18, y - 30); c.lineTo(x + 14, y); c.closePath(); }, fin, edge(fin, 0.7));
  blob3d(c, () => { c.beginPath(); c.moveTo(x - 18, y - 4); c.quadraticCurveTo(x - 22, y - 70, x, y - 100); c.quadraticCurveTo(x + 22, y - 70, x + 18, y - 4); c.closePath(); }, body, edge('#ffd6e8', 0.7));
  const win = soft('#4cc9f0');
  c.fillStyle = win; c.beginPath(); c.arc(x, y - 58, 9, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = edge(win, 0.7); c.stroke();
}

// ---------------------------------------------------------------- 3 · El Taller del Viento (air)
function wind(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#a3e6dc'], [0.55, '#d9f7f1'], [1, '#f3fdfa']]);
  c.fillRect(0, 0, W, H);
  glow(c, 170, 100, 220, '#ffffff', 0.7);
  // high streaky clouds and fluffy ones
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (const [x, y, w] of [[90, 70, 260], [520, 46, 340], [980, 84, 280], [300, 180, 200]] as const) { c.beginPath(); c.roundRect(x, y, w, 14, 7); c.fill(); c.beginPath(); c.roundRect(x + 40, y + 20, w * 0.6, 10, 5); c.fill(); }
  for (const [x, y, s] of [[700, 190, 0.9], [1150, 230, 0.75], [180, 300, 0.7]] as const) cloud(c, x, y, s, '#ffffff', '#cfece6', '#97cfc5');
  // far mountains, pale and blue
  hills(c, 520, 150, rnd, 300, '#cdece9', '#bfe2df', '#e0f5f2', null);
  // far windmills on the hills
  windmill(c, 300, 470, 0.7, '#b9ddd6', '#a9d2ca', null, 0.35);
  windmill(c, 1000, 450, 0.85, '#b9ddd6', '#a9d2ca', null, 1.1);
  hills(c, 620, 80, rnd, 240, '#b2e0d4', '#9fd3c6', '#cbeee5', '#7fb9ad');
  windmill(c, 640, 560, 1.15, '#f2e3c8', '#e2cfae', edge('#f2e3c8', 0.66), 0.7);
  // kites riding the wind
  kite(c, 420, 150, 0.9, '#ef476f', '#ffd166');
  kite(c, 880, 300, 0.7, '#8e7dff', '#4cc9f0');
  // swirls of wind
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x = 60 + rnd() * (W - 260), y = 120 + rnd() * 340, s = 0.7 + rnd() * 0.5;
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5 * s;
    c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 60 * s, y - 24 * s, x + 120 * s, y + 18 * s, x + 170 * s, y);
    c.arc(x + 170 * s, y - 16 * s, 16 * s, Math.PI / 2, -Math.PI * 0.9, true); c.stroke();
  }
  hills(c, 730, 34, rnd, 280, '#a7dccf', '#98d0c2', null, null);
  // tall grass bending with the wind
  c.strokeStyle = '#8cc8b9'; c.lineWidth = 3;
  for (let x = 8; x < W; x += 14 + rnd() * 16) { const h = 14 + rnd() * 18; c.beginPath(); c.moveTo(x, FY); c.quadraticCurveTo(x + 2, FY - h * 0.6, x + 10, FY - h); c.stroke(); }
  calm(c, '#e9f8f4', 0.3);
}
function windmill(c: C, x: number, y: number, s: number, fill: string, shade: string, line: string | null, rot: number) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const lw = 4 / s;
  const body = () => { c.beginPath(); c.moveTo(-30, 220); c.lineTo(-18, -10); c.quadraticCurveTo(0, -36, 18, -10); c.lineTo(30, 220); c.closePath(); };
  c.save(); c.translate(7, 5); body(); c.fillStyle = shade; c.fill(); c.restore();
  body(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); }
  c.fillStyle = shade; c.beginPath(); c.roundRect(-8, 150, 16, 70, [8, 8, 0, 0]); c.fill();
  c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-14, 10, 5, 190);
  for (let k = 0; k < 4; k++) {
    c.save(); c.rotate(rot + (k * TAU) / 4);
    c.beginPath(); c.roundRect(-5, -110, 10, 104, 5); c.fillStyle = shade; c.fill();
    c.beginPath(); c.roundRect(5, -108, 30, 80, 8); c.fillStyle = fill; c.fill();
    if (line) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); }
    c.strokeStyle = shade; c.lineWidth = 2.5 / s; c.beginPath(); c.moveTo(20, -104); c.lineTo(20, -32); c.moveTo(7, -80); c.lineTo(33, -80); c.moveTo(7, -55); c.lineTo(33, -55); c.stroke();
    c.restore();
  }
  c.fillStyle = shade; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
  if (line) { c.lineWidth = lw; c.strokeStyle = line; c.stroke(); }
  c.restore();
}
function kite(c: C, x: number, y: number, s: number, a: string, b: string) {
  a = mix(a, '#d9f7f1', 0.42); b = mix(b, '#d9f7f1', 0.42);
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-0.25);
  c.strokeStyle = alpha('#5e979e', 0.6); c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, 60); c.bezierCurveTo(-30, 120, 40, 160, -10, 230); c.stroke();
  for (const [bx, by] of [[-14, 112], [8, 150], [-4, 192]]) { c.fillStyle = b; c.beginPath(); c.ellipse(bx - 7, by, 8, 5, 0.4, 0, TAU); c.ellipse(bx + 7, by, 8, 5, -0.4, 0, TAU); c.fill(); }
  const shape = () => { c.beginPath(); c.moveTo(0, -60); c.quadraticCurveTo(40, -16, 44, -8); c.lineTo(0, 62); c.lineTo(-44, -8); c.quadraticCurveTo(-40, -16, 0, -60); c.closePath(); };
  c.save(); c.translate(5, 5); shape(); c.fillStyle = mix(a, INK, 0.2); c.fill(); c.restore();
  shape(); c.fillStyle = a; c.fill();
  c.save(); shape(); c.clip(); c.fillStyle = b; c.fillRect(0, -70, 50, 70); c.fillRect(-50, -8, 50, 80); c.restore();
  shape(); c.lineWidth = 3.5; c.strokeStyle = edge(a, 0.66); c.lineJoin = 'round'; c.stroke();
  c.strokeStyle = edge(a, 0.66); c.lineWidth = 2; c.beginPath(); c.moveTo(0, -58); c.lineTo(0, 60); c.moveTo(-42, -8); c.lineTo(42, -8); c.stroke();
  c.restore();
}

// ---------------------------------------------------------------- 4 · La Fábrica (rhythm)
function factory(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#ffd59e'], [0.5, '#ffe9cc'], [1, '#fff5e6']]);
  c.fillRect(0, 0, W, H);
  glow(c, 200, 120, 260, '#fff4d6', 0.8);
  // far skyline: sawtooth roofs, chimneys and smoke
  const far = '#efcfac', farS = '#e6c19b';
  for (let x = -20; x < W; ) {
    const w = 120 + rnd() * 90, h = 160 + rnd() * 160, top = FY - h;
    c.fillStyle = farS; c.fillRect(x + 8, top + 6, w, h);
    c.fillStyle = far; c.fillRect(x, top, w, h);
    // sawtooth roof
    c.beginPath(); for (let k = 0; k < w; k += 40) { c.moveTo(x + k, top); c.lineTo(x + k + 40, top - 26); c.lineTo(x + k + 40, top); } c.fill();
    // rows of windows, the factory's rhythm
    c.fillStyle = '#fbe3c6';
    for (let wy = top + 24; wy < FY - 120; wy += 40) for (let wx = x + 14; wx < x + w - 24; wx += 30) c.fillRect(wx, wy, 16, 20);
    if (rnd() < 0.7) {
      const cx = x + w * (0.3 + rnd() * 0.4), ch = 70 + rnd() * 60;
      c.fillStyle = farS; c.fillRect(cx + 5, top - 26 - ch, 26, ch + 26);
      c.fillStyle = far; c.fillRect(cx, top - 26 - ch, 26, ch + 26);
      c.fillStyle = '#e2b88d'; c.fillRect(cx - 4, top - 30 - ch, 34, 12);
      for (let k = 0; k < 3; k++) cloud(c, cx + 30 + k * 46, top - 50 - ch - k * 18, 0.32 + k * 0.08, '#fffaf2', '#f3e5d2', null, 0.85 - k * 0.2);
    }
    x += w + 30 + rnd() * 60;
  }
  // big pipe along the top with flanges and rivets
  pipeRun(c);
  // the wall gears, turning together
  gearFilled(c, 170, 210, 78, 12, 0.1, '#f6d2a8', '#efc496', edge('#f6d2a8', 0.8), '#ffe9cc');
  gearFilled(c, 302, 300, 48, 9, 0.4, '#f9dcb6', '#f2cea4', edge('#f9dcb6', 0.82), '#ffe9cc');
  gearFilled(c, 1090, 230, 64, 11, 0.2, '#f6d2a8', '#efc496', edge('#f6d2a8', 0.8), '#ffe9cc');
  gearFilled(c, 980, 150, 36, 8, 0.5, '#f9dcb6', '#f2cea4', edge('#f9dcb6', 0.82), '#ffe9cc');
  // hazard stripes on a low wall band, quiet
  c.fillStyle = '#f2d3ad'; c.fillRect(0, 700, W, FY - 700);
  c.save(); c.beginPath(); c.rect(0, 700, W, 14); c.clip();
  c.fillStyle = '#f6c37c'; c.fillRect(0, 700, W, 14);
  c.fillStyle = '#e9b27a';
  for (let x = -20; x < W; x += 36) { c.beginPath(); c.moveTo(x, 714); c.lineTo(x + 14, 700); c.lineTo(x + 30, 700); c.lineTo(x + 16, 714); c.closePath(); c.fill(); }
  c.restore();
  c.strokeStyle = edge('#f2d3ad', 0.65); c.lineWidth = 3; c.beginPath(); c.moveTo(0, 700); c.lineTo(W, 700); c.stroke();
  calm(c, '#fff3e3', 0.35);
}
function pipeRun(c: C) {
  const col = '#f0c597', sh = '#e2af7f', line = edge(col, 0.68);
  c.fillStyle = sh; c.fillRect(0, 44, W, 30);
  c.fillStyle = col; c.fillRect(0, 38, W, 30);
  c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(0, 43, W, 5);
  c.strokeStyle = line; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 38); c.lineTo(W, 38); c.moveTo(0, 68); c.lineTo(W, 68); c.stroke();
  // elbow down the left side
  c.fillStyle = sh; c.beginPath(); c.roundRect(46, 40, 30, 420, [0, 0, 12, 12]); c.fill();
  c.fillStyle = col; c.beginPath(); c.roundRect(40, 40, 30, 416, [0, 0, 12, 12]); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(45, 70, 5, 370);
  for (let x = 120; x < W; x += 240) flange(c, x, 53, false, col, line);
  for (const y of [200, 380]) flange(c, 55, y, true, col, line);
}
function flange(c: C, x: number, y: number, vert: boolean, col: string, line: string) {
  c.save(); c.translate(x, y); if (vert) c.rotate(Math.PI / 2);
  c.fillStyle = mix(col, INK, 0.12); c.beginPath(); c.roundRect(-9, -22, 18, 44, 5); c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
  c.fillStyle = mix(col, '#fff', 0.5); for (const dy of [-13, 13]) { c.beginPath(); c.arc(0, dy, 3, 0, TAU); c.fill(); }
  c.restore();
}

// ---------------------------------------------------------------- 5 · La Feria (noise)
function fair(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#ffa98f'], [0.5, '#ffd3c0'], [1, '#ffece2']]);
  c.fillRect(0, 0, W, H);
  // faint fireworks
  for (const [x, y, r, col] of [[240, 140, 60, '#ffd166'], [560, 90, 44, '#ffffff'], [780, 170, 52, '#8e7dff']] as const) {
    c.strokeStyle = alpha(col, 0.55); c.lineWidth = 4; c.lineCap = 'round';
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
    twinkle(c, x, y, 8, alpha(col, 0.7));
  }
  for (const [x, y, s] of [[120, 260, 0.8], [640, 260, 0.65], [420, 210, 0.5]] as const) cloud(c, x, y, s, '#fff3ec', '#ffd9c8', null, 0.9);
  // the big wheel, far away
  ferris(c, 1010, 330, 230);
  // striped tents
  tent(c, 160, 700, 230, '#ef476f', '#fff7e8');
  tent(c, 470, 700, 190, '#2ec4b6', '#fff7e8');
  tent(c, 720, 700, 150, '#ffd166', '#fff7e8');
  // bunting and string lights
  bunting(c, 0, 34, W, 70);
  bulbs(c, 0, 130, W, 60, rnd);
  calm(c, '#ffeee6', 0.35);
}
function ferris(c: C, x: number, y: number, r: number) {
  const col = '#f7c3b4', sh = '#efb1a0', line = edge('#ffd3c0', 0.62);
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  // legs
  c.strokeStyle = sh; c.lineWidth = 18;
  c.beginPath(); c.moveTo(x - r * 0.55, FY); c.lineTo(x, y); c.lineTo(x + r * 0.55, FY); c.stroke();
  c.strokeStyle = col; c.lineWidth = 12;
  c.beginPath(); c.moveTo(x - r * 0.55 - 4, FY); c.lineTo(x - 4, y); c.lineTo(x + r * 0.55 - 4, FY); c.stroke();
  // spokes and rims
  c.strokeStyle = col; c.lineWidth = 4;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
  c.lineWidth = 12; c.strokeStyle = sh; c.beginPath(); c.arc(x + 4, y + 4, r, 0, TAU); c.stroke();
  c.lineWidth = 10; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  c.lineWidth = 2.5; c.strokeStyle = line; c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y, r - 5, 0, TAU); c.stroke();
  c.lineWidth = 6; c.strokeStyle = col; c.beginPath(); c.arc(x, y, r * 0.55, 0, TAU); c.stroke();
  // gondolas
  const gc = ['#ffd166', '#2ec4b6', '#8e7dff', '#ef476f'];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2, gx = x + Math.cos(a) * r, gy = y + Math.sin(a) * r;
    const g = mix(gc[k % 4], '#ffd3c0', 0.5);
    c.strokeStyle = line; c.lineWidth = 2.5; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + 14); c.stroke();
    c.fillStyle = mix(g, INK, 0.12); c.beginPath(); c.roundRect(gx - 17, gy + 16, 36, 26, [4, 4, 13, 13]); c.fill();
    c.fillStyle = g; c.beginPath(); c.roundRect(gx - 19, gy + 13, 36, 26, [4, 4, 13, 13]); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = line; c.stroke();
  }
  c.fillStyle = sh; c.beginPath(); c.arc(x, y, 18, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
  c.restore();
}
function tent(c: C, x: number, base: number, w: number, a: string, b: string) {
  a = mix(a, '#ffd3c0', 0.55); b = mix(b, '#ffd3c0', 0.35);
  const h = w * 0.62, top = base - w * 0.55 - h * 0.6, eave = base - w * 0.55;
  const line = edge(a, 0.68);
  const roof = () => { c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + w * 0.3, eave - 30, x + w * 0.55, eave); c.lineTo(x - w * 0.55, eave); c.quadraticCurveTo(x - w * 0.3, eave - 30, x, top); c.closePath(); };
  // walls
  c.fillStyle = mix(b, INK, 0.08); c.fillRect(x - w * 0.46 + 8, eave, w * 0.92, base - eave);
  c.fillStyle = b; c.fillRect(x - w * 0.46, eave, w * 0.92, base - eave);
  c.save(); c.beginPath(); c.rect(x - w * 0.46, eave, w * 0.92, base - eave); c.clip();
  c.fillStyle = a; for (let k = -6; k < 6; k += 2) c.fillRect(x + (k * w) / 12, eave, w / 12, base - eave);
  c.restore();
  // the doorway
  c.fillStyle = mix(a, INK, 0.25); c.beginPath(); c.moveTo(x - 20, base); c.quadraticCurveTo(x, eave + 10, x + 20, base); c.closePath(); c.fill();
  c.lineWidth = 3; c.strokeStyle = line; c.strokeRect(x - w * 0.46, eave, w * 0.92, base - eave);
  // roof with stripes and a scalloped edge
  c.save(); c.translate(7, 6); roof(); c.fillStyle = mix(a, INK, 0.15); c.fill(); c.restore();
  roof(); c.fillStyle = b; c.fill();
  c.save(); roof(); c.clip(); c.fillStyle = a;
  for (let k = -5; k <= 5; k += 2) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + (k * w * 0.55) / 5, eave + 2); c.lineTo(x + ((k + 1) * w * 0.55) / 5, eave + 2); c.closePath(); c.fill(); }
  c.restore();
  roof(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = line; c.stroke();
  for (let k = 0; k < 10; k++) {
    const sx = x - w * 0.55 + (k + 0.5) * (w * 1.1) / 10;
    c.fillStyle = k % 2 ? a : b; c.beginPath(); c.arc(sx, eave, (w * 1.1) / 20, 0, Math.PI); c.fill(); c.lineWidth = 2.5; c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(x - w * 0.16, top + h * 0.35, 6, 16, 0.7, 0, TAU); c.fill();
  // pennant
  c.strokeStyle = line; c.lineWidth = 3; c.beginPath(); c.moveTo(x, top); c.lineTo(x, top - 34); c.stroke();
  c.fillStyle = mix('#ffd166', '#ffd3c0', 0.2); c.beginPath(); c.moveTo(x, top - 34); c.lineTo(x + 28, top - 26); c.lineTo(x, top - 18); c.closePath(); c.fill(); c.lineWidth = 2.5; c.stroke();
}
function bunting(c: C, x0: number, y0: number, w: number, sag: number) {
  const cols = ['#ffd166', '#2ec4b6', '#4cc9f0', '#ef476f', '#8e7dff'];
  const yAt = (x: number) => y0 + Math.sin(((x - x0) / w) * Math.PI * 2) ** 2 * sag * 0.5 + Math.sin(((x - x0) / w) * Math.PI) * sag * 0.3;
  c.strokeStyle = alpha('#7d2e3c', 0.5); c.lineWidth = 2.5;
  c.beginPath(); for (let x = x0; x <= x0 + w; x += 10) c.lineTo(x, yAt(x)); c.stroke();
  let i = 0;
  for (let x = x0 + 10; x < x0 + w - 20; x += 42, i++) {
    const ya = yAt(x), yb = yAt(x + 30), col = mix(cols[i % 5], '#ffd3c0', 0.15);
    c.fillStyle = mix(col, INK, 0.15); c.beginPath(); c.moveTo(x + 3, ya + 3); c.lineTo(x + 33, yb + 3); c.lineTo(x + 18, (ya + yb) / 2 + 34); c.closePath(); c.fill();
    c.fillStyle = col; c.beginPath(); c.moveTo(x, ya); c.lineTo(x + 30, yb); c.lineTo(x + 15, (ya + yb) / 2 + 30); c.closePath(); c.fill();
    c.lineWidth = 2.5; c.lineJoin = 'round'; c.strokeStyle = edge(col, 0.5); c.stroke();
  }
}
function bulbs(c: C, x0: number, y0: number, w: number, sag: number, rnd: Rnd) {
  c.strokeStyle = alpha('#7d2e3c', 0.4); c.lineWidth = 2;
  const yAt = (x: number) => y0 + Math.abs(Math.sin(((x - x0) / w) * Math.PI * 3)) * sag;
  c.beginPath(); for (let x = x0; x <= x0 + w; x += 10) c.lineTo(x, yAt(x)); c.stroke();
  for (let x = x0 + 20; x < x0 + w; x += 48) {
    const y = yAt(x) + 8;
    glow(c, x, y, 22, '#fff1a8', 0.55 + rnd() * 0.2);
    c.fillStyle = '#fff4c2'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
    c.lineWidth = 2; c.strokeStyle = alpha('#7d2e3c', 0.5); c.stroke();
  }
}

// ---------------------------------------------------------------- 6 · El Faro (sea)
function sea(c: C, rnd: Rnd) {
  const HZ = 470;
  c.fillStyle = vfill(c, 0, HZ, [[0, '#86cff3'], [0.7, '#c9ecfb'], [1, '#eef9fd']]);
  c.fillRect(0, 0, W, HZ);
  glow(c, 170, 110, 220, '#fff6d1', 0.8);
  c.fillStyle = '#ffe28a'; c.beginPath(); c.arc(170, 110, 44, 0, TAU); c.fill();
  c.fillStyle = '#fff3c4'; c.beginPath(); c.ellipse(154, 94, 12, 7, -0.6, 0, TAU); c.fill();
  for (const [x, y, s] of [[470, 110, 0.8], [760, 70, 0.6], [330, 230, 0.6]] as const) cloud(c, x, y, s, '#ffffff', '#d8eef9', '#a6cde3');
  cloud(c, 900, 200, 0.5, '#f5fbff', '#e1f1fa', null, 0.85);
  // far islands on the horizon
  c.fillStyle = '#b9dcea';
  c.beginPath(); c.ellipse(150, HZ, 170, 40, 0, Math.PI, 0); c.ellipse(330, HZ, 110, 24, 0, Math.PI, 0); c.fill();
  // across the river, the Puente de la Mujer, and the steel flower by the water
  puenteMujer(c, 820, HZ - 2, 0.62, '#a9d2e4');
  floralis(c, 640, HZ - 2, 0.5, '#b4d8e8', '#a2cadc');
  // the sea: deeper at the horizon, lighter and quieter toward the shore
  c.fillStyle = vfill(c, HZ, FY, [[0, '#56bde3'], [0.45, '#8fd6ee'], [1, '#d3f0f7']]);
  c.fillRect(0, HZ, W, FY - HZ);
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, HZ, W, 3);
  // sun glitter path
  for (let i = 0; i < 18; i++) { const y = HZ + 10 + i * 9; c.fillStyle = `rgba(255,248,214,${0.6 - i * 0.03})`; c.beginPath(); c.roundRect(150 + Math.sin(i * 2.1) * 30 - (10 + i * 2), y, 20 + i * 4, 3, 2); c.fill(); }
  // wave crests, sparser toward the shore
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineCap = 'round';
  for (let row = 0; row < 6; row++) {
    const y = HZ + 22 + row * row * 7 + row * 16, n = 9 - row;
    c.lineWidth = 2.5 + row * 0.5;
    for (let k = 0; k < n; k++) {
      const x = rnd() * W, w = 18 + row * 8;
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 6 - row, x + w, y); c.stroke();
    }
  }
  // a sailboat far away
  sail(c, 560, HZ + 6, 0.8);
  // the lighthouse on its rocks
  lighthouse(c, 1130, 560);
  calm(c, '#e6f6fa', 0.3, HZ + 120);
}
function sail(c: C, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, s);
  const line = edge('#c9ecfb', 0.6);
  c.fillStyle = '#f1a3a3'; c.beginPath(); c.moveTo(-40, -8); c.lineTo(40, -8); c.lineTo(28, 8); c.lineTo(-28, 8); c.closePath(); c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-2, -14); c.lineTo(-2, -78); c.quadraticCurveTo(26, -40, 30, -14); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e8f4fb'; c.beginPath(); c.moveTo(-6, -14); c.lineTo(-6, -64); c.quadraticCurveTo(-26, -34, -30, -14); c.closePath(); c.fill(); c.stroke();
  c.restore();
}
function lighthouse(c: C, x: number, base: number) {
  const line = edge('#d6ecf4', 0.64);
  // the light beam, soft
  c.save();
  const bg = c.createLinearGradient(x, 0, x - 700, 0);
  bg.addColorStop(0, 'rgba(255,240,170,.55)'); bg.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = bg; c.beginPath(); c.moveTo(x, 214); c.lineTo(x - 700, 120); c.lineTo(x - 700, 330); c.closePath(); c.fill();
  c.restore();
  // rocks
  const rock = (rx: number, ry: number, rw: number, rh: number, col: string) => {
    c.fillStyle = mix(col, INK, 0.2); c.beginPath(); c.ellipse(rx + 8, ry + 6, rw, rh, 0, Math.PI, 0); c.fill();
    c.fillStyle = col; c.beginPath(); c.ellipse(rx, ry, rw, rh, 0, Math.PI, 0); c.closePath(); c.fill();
    c.lineWidth = 3; c.strokeStyle = edge(col, 0.66); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(rx - rw * 0.35, ry - rh * 0.6, rw * 0.22, rh * 0.12, -0.3, 0, TAU); c.fill();
  };
  rock(x + 20, base + 160, 220, 150, '#9fb3bf');
  rock(x - 110, base + 170, 110, 70, '#b1c3cd');
  rock(x + 120, base + 120, 110, 90, '#a8bbc6');
  // tower
  const tw = (y: number) => 44 - ((base - y) / (base - 250)) * 12;
  const tower = () => { c.beginPath(); c.moveTo(x - tw(base), base); c.lineTo(x - tw(250), 250); c.lineTo(x + tw(250), 250); c.lineTo(x + tw(base), base); c.closePath(); };
  c.save(); c.translate(8, 0); tower(); c.fillStyle = '#c9d6de'; c.fill(); c.restore();
  tower(); c.fillStyle = '#fbfdff'; c.fill();
  c.save(); tower(); c.clip();
  c.fillStyle = '#f08f94'; for (let y = 290; y < base; y += 96) c.fillRect(x - 60, y, 120, 44);
  c.fillStyle = 'rgba(45,35,71,.08)'; c.fillRect(x + 14, 240, 60, base - 240);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x - 30, 250, 6, base - 250);
  c.restore();
  tower(); c.lineWidth = 3.5; c.strokeStyle = line; c.stroke();
  // door and window
  c.fillStyle = '#7fa3b5'; c.beginPath(); c.roundRect(x - 12, base - 46, 24, 46, [12, 12, 0, 0]); c.fill();
  c.beginPath(); c.roundRect(x - 8, 360, 16, 22, 8); c.fill();
  // gallery, lantern room and roof
  c.fillStyle = '#e66a72'; c.beginPath(); c.roundRect(x - 50, 238, 100, 14, 5); c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
  glow(c, x, 212, 70, '#fff1a8', 0.85);
  c.fillStyle = '#ffe28a'; c.beginPath(); c.roundRect(x - 26, 192, 52, 46, 6); c.fill(); c.stroke();
  c.strokeStyle = alpha('#e09b3d', 0.8); c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 9, 194); c.lineTo(x - 9, 236); c.moveTo(x + 9, 194); c.lineTo(x + 9, 236); c.stroke();
  c.fillStyle = '#e66a72'; c.beginPath(); c.moveTo(x - 34, 194); c.quadraticCurveTo(x, 140, x + 34, 194); c.closePath(); c.fill(); c.strokeStyle = line; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#e66a72'; c.beginPath(); c.arc(x, 152, 6, 0, TAU); c.fill(); c.stroke();
}

// ---------------------------------------------------------------- 7 · El Laboratorio + sandbox (experiment)
function blueprint(c: C, rnd: Rnd) {
  const g = c.createRadialGradient(W * 0.4, H * 0.35, 60, W * 0.5, H * 0.5, W * 0.75);
  g.addColorStop(0, '#3f68a6'); g.addColorStop(1, '#2a4676');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.lineWidth = 1;
  c.strokeStyle = 'rgba(255,255,255,.07)';
  c.beginPath();
  for (let x = 0; x <= W; x += 20) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); }
  for (let y = 0; y <= H; y += 20) { c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); }
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1.5;
  c.beginPath();
  for (let x = 0; x <= W; x += 100) { c.moveTo(x, 0); c.lineTo(x, H); }
  for (let y = 0; y <= H; y += 100) { c.moveTo(0, y); c.lineTo(W, y); }
  c.stroke();
  // faint technical drawings: the lab's experiments in chalk-white
  c.save();
  c.strokeStyle = 'rgba(220,236,255,.2)'; c.fillStyle = 'rgba(220,236,255,.2)';
  c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
  // a wheel with its dimension lines
  c.beginPath(); c.arc(190, 190, 90, 0, TAU); c.stroke();
  c.beginPath(); c.arc(190, 190, 18, 0, TAU); c.stroke();
  c.setLineDash([10, 8]);
  c.beginPath(); c.moveTo(70, 190); c.lineTo(310, 190); c.moveTo(190, 70); c.lineTo(190, 310); c.stroke();
  c.setLineDash([]);
  dimension(c, 100, 320, 280, 320);
  // a flask with bubbles
  c.beginPath(); c.moveTo(1050, 90); c.lineTo(1050, 160); c.lineTo(990, 280); c.quadraticCurveTo(985, 300, 1005, 300); c.lineTo(1135, 300); c.quadraticCurveTo(1155, 300, 1150, 280); c.lineTo(1090, 160); c.lineTo(1090, 90); c.stroke();
  c.beginPath(); c.moveTo(1040, 90); c.lineTo(1100, 90); c.stroke();
  c.beginPath(); c.moveTo(1010, 240); c.quadraticCurveTo(1070, 225, 1130, 240); c.stroke();
  for (const [bx, by, r] of [[1050, 270, 7], [1085, 255, 5], [1066, 200, 4], [1074, 150, 6], [1060, 115, 3.5]]) { c.beginPath(); c.arc(bx, by, r, 0, TAU); c.stroke(); }
  // a gear drawing
  gearPath(c, 760, 170, 50, 10, 0.2, 0); c.stroke();
  c.beginPath(); c.arc(760, 170, 16, 0, TAU); c.stroke();
  gearPath(c, 838, 222, 30, 8, 0.5, 0); c.stroke();
  // a dashed trajectory with a ball
  c.setLineDash([3, 12]); c.lineWidth = 4;
  c.beginPath(); c.moveTo(380, 470); c.quadraticCurveTo(560, 140, 740, 470); c.stroke();
  c.setLineDash([]); c.lineWidth = 2.5;
  c.beginPath(); c.arc(380, 470, 14, 0, TAU); c.stroke();
  c.beginPath(); c.moveTo(560, 300); c.lineTo(560, 240); c.moveTo(552, 252); c.lineTo(560, 240); c.lineTo(568, 252); c.stroke();
  // a protractor arc
  c.beginPath(); c.arc(1040, 520, 90, Math.PI, 0); c.closePath(); c.stroke();
  for (let k = 1; k < 18; k++) { const a = Math.PI + (k / 18) * Math.PI, r0 = k % 3 ? 80 : 70; c.beginPath(); c.moveTo(1040 + Math.cos(a) * r0, 520 + Math.sin(a) * r0); c.lineTo(1040 + Math.cos(a) * 90, 520 + Math.sin(a) * 90); c.stroke(); }
  // concentric circles and a grid of dots, the drawing style of the city's innovation park
  for (let r = 22; r <= 110; r += 22) { c.beginPath(); c.arc(420, 640, r, 0, TAU); c.stroke(); }
  for (let gx = 0; gx < 7; gx++) for (let gy = 0; gy < 4; gy++) { c.beginPath(); c.arc(620 + gx * 22, 560 + gy * 22, 3, 0, TAU); c.fill(); }
  // drafting corner marks
  for (const [x, y, sx, sy] of [[24, 24, 1, 1], [W - 24, 24, -1, 1]]) { c.beginPath(); c.moveTo(x, y + 40 * sy); c.lineTo(x, y); c.lineTo(x + 40 * sx, y); c.stroke(); }
  c.restore();
  // a few plus marks, like pins on the board
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2;
  for (let i = 0; i < 10; i++) { const x = Math.round(rnd() * 12) * 100, y = Math.round(1 + rnd() * 5) * 100; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); }
  // a light-blue sphere with a deep blue core glowing in the corner (the park's colours)
  const sph = c.createRadialGradient(1188, 92, 4, 1188, 92, 54);
  sph.addColorStop(0, '#1300d8'); sph.addColorStop(0.3, '#4a6fe0'); sph.addColorStop(1, '#75a9db');
  glow(c, 1188, 92, 120, '#75a9db', 0.45);
  c.save(); c.globalAlpha = 0.7;
  c.fillStyle = sph; c.beginPath(); c.arc(1188, 92, 46, 0, TAU); c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(1172, 74, 13, 8, -0.6, 0, TAU); c.fill();
  // a gentle vignette keeps the middle brightest
  const v = c.createRadialGradient(W / 2, H * 0.45, H * 0.45, W / 2, H * 0.45, W * 0.72);
  v.addColorStop(0, 'rgba(16,30,60,0)'); v.addColorStop(1, 'rgba(16,30,60,.35)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}
function dimension(c: C, x0: number, y: number, x1: number, _y: number) {
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y);
  c.moveTo(x0 + 10, y - 7); c.lineTo(x0, y); c.lineTo(x0 + 10, y + 7);
  c.moveTo(x1 - 10, y - 7); c.lineTo(x1, y); c.lineTo(x1 - 10, y + 7);
  c.moveTo(x0, y - 14); c.lineTo(x0, y + 14); c.moveTo(x1, y - 14); c.lineTo(x1, y + 14);
  c.stroke();
}

// ---------------------------------------------------------------- 8 · La Mina de Cristal (shine)
function mine(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#3a2e52'], [0.55, '#4f3f68'], [1, '#5f4c74']]);
  c.fillRect(0, 0, W, H);
  // the far tunnel, glowing warm
  glow(c, 640, 470, 330, '#ffb86b', 0.28);
  c.fillStyle = '#6a5582'; c.beginPath(); c.roundRect(470, 300, 340, 420, [170, 170, 0, 0]); c.fill();
  c.fillStyle = vfill(c, 330, 720, [[0, '#a5789a'], [1, '#d9a184']]);
  c.beginPath(); c.roundRect(520, 340, 240, 380, [120, 120, 0, 0]); c.fill();
  glow(c, 640, 520, 140, '#ffd28a', 0.45);
  // where the singing crystal floats (lowpolyScene.ts)
  glow(c, 640, 216, 150, '#8e7dff', 0.25);
  // a tiny far lantern and the rails running in
  c.fillStyle = '#ffe3a3'; c.beginPath(); c.arc(640, 420, 6, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(80,56,80,.45)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(620, 720); c.lineTo(560, FY); c.moveTo(660, 720); c.lineTo(720, FY); c.stroke();
  // ceiling and walls as big rounded lumps
  const lumps = (pts: [number, number, number][], col: string, shade: string, line: string) => {
    c.fillStyle = shade; for (const [x, y, r] of pts) { c.beginPath(); c.arc(x + 8, y + 8, r, 0, TAU); c.fill(); }
    c.lineWidth = 7; c.strokeStyle = line; for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
    c.fillStyle = col; for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.07)'; for (const [x, y, r] of pts) { c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU); c.fill(); }
  };
  const ceil: [number, number, number][] = [];
  for (let x = -40; x < W + 80; x += 90) ceil.push([x, -30 + rnd() * 30, 70 + rnd() * 30]);
  lumps(ceil, '#2e2442', '#251d36', '#22192f');
  // rounded stalactites
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 140 + rnd() * 50, l = 30 + rnd() * 50;
    c.fillStyle = '#2e2442'; c.beginPath(); c.moveTo(x - 18, 40); c.quadraticCurveTo(x - 6, 40 + l, x, 50 + l); c.quadraticCurveTo(x + 6, 40 + l, x + 18, 40); c.closePath(); c.fill();
  }
  const leftWall: [number, number, number][] = [[-30, 180, 90], [-10, 330, 80], [-40, 480, 100], [-20, 640, 90]];
  const rightWall: [number, number, number][] = [[W + 30, 200, 90], [W + 10, 360, 80], [W + 40, 520, 100], [W + 20, 680, 90]];
  lumps(leftWall, '#3a2e52', '#2e2442', '#251d36');
  lumps(rightWall, '#3a2e52', '#2e2442', '#251d36');
  // timber frames with hanging lanterns
  for (const x of [250, 1030]) timber(c, x, 150, 210);
  for (const x of [250, 1030]) lantern(c, x, 178);
  // crystal clusters glowing on the walls
  // (faceted, like the crystal that sings: lowpolyScene.ts)
  MINE_CLUSTERS.forEach((cl, i) => paintCrystalCluster(c, cl, i));
  // the rock over the arch where the crystal that sings rises from
  paintCrystalBed(c);
  // glints in the rock
  for (let i = 0; i < 22; i++) twinkle(c, rnd() * W, 80 + rnd() * 500, 2 + rnd() * 3, `rgba(255,255,255,${0.25 + rnd() * 0.4})`);
  calm(c, '#5f4c74', 0.4);
}
function timber(c: C, x: number, top: number, w: number) {
  const wood = '#9a6a45', sh = '#7a5134', line = '#2a2036';
  const beam = (bx: number, by: number, bw: number, bh: number) => {
    c.fillStyle = sh; c.fillRect(bx + 6, by + 6, bw, bh);
    c.fillStyle = wood; c.fillRect(bx, by, bw, bh);
    c.lineWidth = 3.5; c.strokeStyle = line; c.strokeRect(bx, by, bw, bh);
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(bx + 3, by + 3, bw > bh ? bw - 6 : 4, bw > bh ? 4 : bh - 6);
  };
  beam(x - w / 2, top + 20, 22, FY - top - 20);
  beam(x + w / 2 - 22, top + 20, 22, FY - top - 20);
  beam(x - w / 2 - 14, top, w + 28, 24);
  // a little wood grain
  c.strokeStyle = sh; c.lineWidth = 2.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - 60, top + 12); c.lineTo(x + 20, top + 12); c.moveTo(x - w / 2 + 11, top + 70); c.lineTo(x - w / 2 + 11, top + 150); c.stroke();
  // bracing
  c.strokeStyle = sh; c.lineWidth = 9;
  c.beginPath(); c.moveTo(x - w / 2 + 22, top + 70); c.lineTo(x - w / 2 + 62, top + 24); c.moveTo(x + w / 2 - 22, top + 70); c.lineTo(x + w / 2 - 62, top + 24); c.stroke();
}
function lantern(c: C, x: number, y: number) {
  glow(c, x, y + 40, 130, '#ffd166', 0.42);
  c.strokeStyle = '#2a2036'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 14); c.stroke();
  c.fillStyle = '#ffe9a8'; c.beginPath(); c.roundRect(x - 13, y + 18, 26, 34, 8); c.fill();
  c.lineWidth = 3; c.strokeStyle = '#2a2036'; c.stroke();
  c.fillStyle = '#fff8dc'; c.beginPath(); c.ellipse(x - 4, y + 30, 4, 7, 0, 0, TAU); c.fill();
  c.fillStyle = '#5e4c3c'; c.beginPath(); c.roundRect(x - 15, y + 12, 30, 9, 4); c.fill(); c.stroke();
  c.beginPath(); c.roundRect(x - 15, y + 50, 30, 7, 3); c.fill(); c.stroke();
}

// ---------------------------------------------------------------- 9 · El Observatorio (space)
function space(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#0d1f3f'], [0.55, '#1c3765'], [1, '#2f5084']]);
  c.fillRect(0, 0, W, H);
  // milky way: a soft band of violet and teal haze
  c.save(); c.translate(W / 2, 260); c.rotate(-0.22);
  for (let i = 0; i < 9; i++) { const x = -660 + i * 165 + rnd() * 40, y = (rnd() - 0.5) * 50; glow(c, x, y, 110 + rnd() * 60, i % 2 ? '#8e7dff' : '#4cc9f0', 0.13); }
  for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.5})`; c.beginPath(); c.arc((rnd() - 0.5) * 1400, (rnd() - 0.5) * 110 * (0.4 + rnd()), 0.9 + rnd() * 0.8, 0, TAU); c.fill(); }
  c.restore();
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * 600, r = rnd() < 0.12 ? 2.2 : 1.1;
    c.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  for (let i = 0; i < 9; i++) twinkle(c, rnd() * W, 30 + rnd() * 420, 5 + rnd() * 4, i % 3 ? 'rgba(255,255,255,.85)' : 'rgba(255,214,102,.85)');
  // a constellation
  const con = [[520, 110], [580, 80], [650, 100], [700, 60], [760, 90], [720, 150]];
  c.strokeStyle = 'rgba(180,210,255,.3)'; c.lineWidth = 2; c.setLineDash([4, 6]);
  c.beginPath(); con.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]);
  for (const [x, y] of con) twinkle(c, x, y, 6, 'rgba(255,255,255,.9)');
  // a shooting star
  const sg = c.createLinearGradient(880, 60, 1000, 110); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,.8)');
  c.strokeStyle = sg; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(860, 50); c.lineTo(1000, 110); c.stroke();
  // the ringed planet itself turns in front of this glow (lowpolyScene.ts)
  glow(c, 210, 170, 120, '#f6bd60', 0.18);
  // crescent moon
  glow(c, 1110, 120, 110, '#fff6d6', 0.25);
  moon(c, 1110, 120, 42);
  // far hills with the observatory
  // the city's planetarium resting on the far hills
  planetario(c, 430, 600, 0.75, '#3a5488', '#2a4070');
  hills(c, 640, 70, rnd, 260, '#22386a', '#1d305c', '#2c4a80', null);
  observatory(c, 980, 600);
  hills(c, 720, 40, rnd, 300, '#2a4476', '#243b69', '#355690', null);
  // tiny lit windows of a town far off
  for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(255,214,102,${0.35 + rnd() * 0.4})`; c.fillRect(80 + rnd() * 600, 700 + rnd() * 50, 5, 6); }
}
function moon(c: C, x: number, y: number, r: number) {
  // a crescent: the disc with a bite taken out (cut on a scratch canvas so the sky stays intact)
  const sz = Math.ceil(r * 2 + 8);
  const cv = document.createElement('canvas');
  const k = Math.max(1, c.getTransform().a);
  cv.width = Math.ceil(sz * k); cv.height = Math.ceil(sz * k);
  const m = cv.getContext('2d')!;
  m.scale(k, k);
  const cx = sz / 2, cy = sz / 2;
  m.fillStyle = '#e2d6b4'; m.beginPath(); m.arc(cx + 3, cy + 3, r, 0, TAU); m.fill();
  m.fillStyle = '#f6efd6'; m.beginPath(); m.arc(cx, cy, r, 0, TAU); m.fill();
  m.fillStyle = 'rgba(220,206,170,.7)'; m.beginPath(); m.arc(cx - r * 0.55, cy + r * 0.3, r * 0.14, 0, TAU); m.fill(); m.beginPath(); m.arc(cx - r * 0.3, cy + r * 0.62, r * 0.09, 0, TAU); m.fill();
  m.lineWidth = 3; m.strokeStyle = 'rgba(45,35,71,.55)'; m.beginPath(); m.arc(cx, cy, r - 1.5, 0, TAU); m.stroke();
  m.globalCompositeOperation = 'destination-out';
  m.beginPath(); m.arc(cx + r * 0.5, cy - r * 0.38, r * 0.92, 0, TAU); m.fill();
  c.drawImage(cv, x - sz / 2, y - sz / 2, sz, sz);
}
function observatory(c: C, x: number, base: number) {
  const col = '#5b6f99', sh = '#4a5c86', line = '#1a2a4f';
  // telescope poking out of the slit
  c.save(); c.translate(x + 10, base - 120); c.rotate(-0.75);
  c.fillStyle = '#7d8db3'; c.beginPath(); c.roundRect(-14, -120, 28, 120, 8); c.fill(); c.lineWidth = 3.5; c.strokeStyle = line; c.stroke();
  c.fillStyle = '#9fb0d3'; c.beginPath(); c.roundRect(-18, -126, 36, 18, 6); c.fill(); c.stroke();
  c.restore();
  c.fillStyle = sh; c.fillRect(x - 100 + 8, base - 90 + 6, 200, 130);
  c.fillStyle = col; c.fillRect(x - 100, base - 90, 200, 130);
  c.lineWidth = 3.5; c.strokeStyle = line; c.strokeRect(x - 100, base - 90, 200, 130);
  c.fillStyle = sh; c.beginPath(); c.arc(x + 6, base - 86, 110, Math.PI, 0); c.fill();
  c.fillStyle = '#8295bf'; c.beginPath(); c.arc(x, base - 90, 110, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#2a3a66'; c.beginPath(); c.moveTo(x - 4, base - 198); c.lineTo(x + 26, base - 196); c.lineTo(x + 26, base - 90); c.lineTo(x - 4, base - 90); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(x, base - 90, 92, Math.PI * 1.1, Math.PI * 1.4); c.stroke();
  glow(c, x - 54, base - 40, 30, '#ffd166', 0.3);
  c.fillStyle = '#d9c38a'; c.beginPath(); c.roundRect(x - 64, base - 52, 20, 20, 4); c.fill(); c.lineWidth = 3; c.strokeStyle = line; c.stroke();
  c.fillStyle = '#3b4c7a'; c.beginPath(); c.roundRect(x + 30, base - 46, 34, 86, [17, 17, 0, 0]); c.fill(); c.stroke();
}

// ---------------------------------------------------------------- 10 · La Torre del Reloj (precision)
function clock(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#f29a5c'], [0.45, '#f8c48c'], [1, '#fce6c8']]);
  c.fillRect(0, 0, W, H);
  // the low sun behind the haze
  glow(c, 560, 470, 320, '#fff1c4', 0.75);
  c.fillStyle = '#ffe2a3'; c.beginPath(); c.arc(560, 470, 110, 0, TAU); c.fill();
  // long dusk clouds
  c.fillStyle = 'rgba(255,214,190,.75)';
  for (const [x, y, w] of [[40, 110, 380], [620, 70, 320], [300, 220, 300], [760, 300, 260]] as const) { c.beginPath(); c.roundRect(x, y, w, 22, 11); c.fill(); c.beginPath(); c.roundRect(x + 50, y - 16, w * 0.5, 20, 10); c.fill(); }
  for (const [x, y, s] of [[190, 330, 0.8], [820, 180, 0.6]] as const) cloud(c, x, y, s, '#ffeede', '#f6cdb0', null, 0.9);
  // gears turning in the haze
  gearFilled(c, 150, 210, 88, 12, 0.15, '#f3b98a', '#eaa676', mix(INK, '#f3b98a', 0.7), '#f8c48c');
  gearFilled(c, 296, 336, 54, 9, 0.5, '#f5c79e', '#ecb487', mix(INK, '#f5c79e', 0.72), '#f8c48c');
  gearFilled(c, 820, 470, 40, 8, 0.3, '#f5cba2', '#efba8f', mix(INK, '#f5cba2', 0.75), '#f9cf9c');
  // a far town of roofs and towers
  const town = '#e9b294', townS = '#e0a487';
  for (let x = -10; x < 940; ) {
    const w = 60 + rnd() * 70, h = 70 + rnd() * 110, top = 640 - h;
    c.fillStyle = townS; c.fillRect(x + 6, top + 4, w, FY - top);
    c.fillStyle = town; c.fillRect(x, top, w, FY - top);
    c.beginPath(); c.moveTo(x - 6, top); c.lineTo(x + w / 2, top - 30 - rnd() * 30); c.lineTo(x + w + 6, top); c.closePath(); c.fill();
    c.fillStyle = '#f6d2ae'; for (let wy = top + 18; wy < 660; wy += 34) c.fillRect(x + w / 2 - 6, wy, 12, 16);
    x += w + 10 + rnd() * 30;
  }
  // the Obelisco among the far roofs
  obelisco(c, 620, 660, 300, '#f0c4a6');
  tower(c, 1080);
  calm(c, '#fbe3c6', 0.4);
}
function tower(c: C, x: number) {
  // brick with a copper-green roof, like the old clock tower by the Retiro station
  const brick = '#dba47a', sh = '#c98e66', line = mix(INK, brick, 0.58), roof = '#6f9e8c';
  const top = 170;
  c.fillStyle = sh; c.fillRect(x - 100 + 10, top + 6, 200, FY - top);
  c.fillStyle = brick; c.fillRect(x - 100, top, 200, FY - top);
  // brick joints, just a few
  c.strokeStyle = sh; c.lineWidth = 2.5;
  for (let y = top + 200; y < FY - 20; y += 52) { c.beginPath(); c.moveTo(x - 100, y); c.lineTo(x + 100, y); c.stroke(); const off = ((y / 52) | 0) % 2 ? 0 : 40; for (let bx = x - 80 + off; bx < x + 100; bx += 80) { c.beginPath(); c.moveTo(bx, y); c.lineTo(bx, y + 26); c.stroke(); } }
  c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x - 92, top + 8, 8, FY - top - 8);
  c.lineWidth = 4; c.strokeStyle = line; c.strokeRect(x - 100, top, 200, FY - top);
  // cornice
  c.fillStyle = sh; c.beginPath(); c.roundRect(x - 112 + 6, top - 16, 224, 22, 6); c.fill();
  c.fillStyle = '#e8b085'; c.beginPath(); c.roundRect(x - 112, top - 20, 224, 22, 6); c.fill(); c.stroke();
  // belfry and roof
  c.fillStyle = brick; c.fillRect(x - 70, top - 110, 140, 92);
  c.strokeRect(x - 70, top - 110, 140, 92);
  c.fillStyle = '#8f5a47'; c.beginPath(); c.roundRect(x - 40, top - 96, 80, 76, [40, 40, 0, 0]); c.fill();
  // wooden louvres in the belfry
  c.strokeStyle = '#b07a5c'; c.lineWidth = 5; c.lineCap = 'round';
  for (let y = top - 74; y < top - 24; y += 13) { c.beginPath(); c.moveTo(x - 30, y); c.lineTo(x + 30, y + 4); c.stroke(); }
  c.strokeStyle = line;
  c.lineWidth = 4;
  c.fillStyle = mix(roof, INK, 0.2); c.beginPath(); c.moveTo(x - 86 + 8, top - 108); c.quadraticCurveTo(x - 20, top - 160, x + 8, top - 238); c.quadraticCurveTo(x + 20, top - 160, x + 94, top - 108); c.closePath(); c.fill();
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 86, top - 110); c.quadraticCurveTo(x - 20, top - 160, x, top - 240); c.quadraticCurveTo(x + 20, top - 160, x + 86, top - 110); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(x - 50, top - 120); c.quadraticCurveTo(x - 16, top - 160, x - 4, top - 214); c.quadraticCurveTo(x - 24, top - 150, x - 34, top - 118); c.closePath(); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x, top - 244, 8, 0, TAU); c.fill(); c.lineWidth = 3; c.stroke();
  // the clock face, precise ticks
  const cy = top + 90, R = 74;
  c.fillStyle = '#c99a3c'; c.beginPath(); c.arc(x + 4, cy + 5, R + 8, 0, TAU); c.fill();
  c.fillStyle = '#f3c25c'; c.beginPath(); c.arc(x, cy, R + 8, 0, TAU); c.fill(); c.lineWidth = 4; c.strokeStyle = line; c.stroke();
  c.fillStyle = '#fff7e8'; c.beginPath(); c.arc(x, cy, R - 2, 0, TAU); c.fill(); c.lineWidth = 3; c.stroke();
  c.strokeStyle = mix(INK, '#fff7e8', 0.25);
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * TAU, big = k % 5 === 0;
    c.lineWidth = big ? 4.5 : 1.8; c.lineCap = 'round';
    const r0 = big ? R - 18 : R - 10;
    c.beginPath(); c.moveTo(x + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6)); c.stroke();
  }
  c.strokeStyle = INK; c.lineCap = 'round';
  c.lineWidth = 7; c.beginPath(); c.moveTo(x, cy); c.lineTo(x + Math.cos(-2.2) * 36, cy + Math.sin(-2.2) * 36); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(x, cy); c.lineTo(x + Math.cos(-0.35) * 54, cy + Math.sin(-0.35) * 54); c.stroke();
  c.fillStyle = '#ef476f'; c.beginPath(); c.arc(x, cy, 8, 0, TAU); c.fill(); c.lineWidth = 3; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.ellipse(x - R * 0.45, cy - R * 0.5, 14, 7, -0.7, 0, TAU); c.fill();
  // arched windows below
  c.strokeStyle = line; c.lineWidth = 3;
  for (const [wx, wy] of [[x - 44, top + 220], [x + 20, top + 220], [x - 12, top + 360]]) {
    c.fillStyle = '#7a4a3a'; c.beginPath(); c.roundRect(wx, wy, 26, 54, [13, 13, 0, 0]); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,214,102,.55)'; c.beginPath(); c.roundRect(wx + 4, wy + 6, 8, 40, [4, 4, 0, 0]); c.fill();
  }
}

// =================================================================== the floor
export interface GroundTheme { ground: string; ground2: string; deco: string }
/** the strip parts rest on: a lit top edge, one ink line and a hint of the material */
export function paintGround(c: C, th: GroundTheme, rnd: Rnd) {
  const gh = H - FY;
  c.fillStyle = th.ground; c.fillRect(0, FY, W, gh);
  c.fillStyle = th.ground2; c.fillRect(0, FY + gh - 8, W, 8);
  c.fillStyle = mix(th.ground, '#ffffff', 0.28); c.fillRect(0, FY + 1, W, 5);
  const seam = mix(th.ground, INK, 0.25);
  c.save();
  switch (th.deco) {
    case 'toys': case 'fair': case 'clock':
      // floorboards
      c.strokeStyle = seam; c.lineWidth = 2.5;
      for (let x = 40 + rnd() * 40; x < W; x += 110 + rnd() * 40) { c.beginPath(); c.moveTo(x, FY + 8); c.lineTo(x, H); c.stroke(); }
      c.beginPath(); c.moveTo(0, FY + 17); c.lineTo(W, FY + 17); c.stroke();
      break;
    case 'factory': case 'space': case 'jupiter': case 'orbit':
      // riveted plates
      c.strokeStyle = seam; c.lineWidth = 2.5;
      for (let x = 160; x < W; x += 160) { c.beginPath(); c.moveTo(x, FY + 6); c.lineTo(x, H); c.stroke(); }
      c.fillStyle = mix(th.ground, '#ffffff', 0.35);
      for (let x = 14; x < W; x += 32) { c.beginPath(); c.arc(x, FY + 15, 2.4, 0, TAU); c.fill(); }
      break;
    case 'blueprint':
      // a ruler along the floor
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1.5;
      c.beginPath(); for (let x = 0; x <= W; x += 20) { const l = x % 100 === 0 ? 14 : 7; c.moveTo(x + 0.5, FY + 6); c.lineTo(x + 0.5, FY + 6 + l); } c.stroke();
      break;
    case 'moon': case 'mars':
      for (let i = 0; i < 40; i++) {
        c.fillStyle = mix(th.ground, i % 2 ? INK : '#ffffff', 0.2);
        c.beginPath(); c.ellipse(rnd() * W, FY + 9 + rnd() * 14, 2 + rnd() * 4, 1.2 + rnd() * 2, 0, 0, TAU); c.fill();
      }
      break;
    case 'mine': case 'sea': {
      // pebbles / sand speckles
      const pc = th.deco === 'sea' ? mix(th.ground, '#ffffff', 0.35) : mix(th.ground, INK, 0.3);
      for (let i = 0; i < 70; i++) {
        c.fillStyle = i % 3 ? pc : mix(th.ground, INK, 0.18);
        c.beginPath(); c.ellipse(rnd() * W, FY + 9 + rnd() * 14, 2 + rnd() * (th.deco === 'mine' ? 5 : 1.5), 1.5 + rnd() * 2, 0, 0, TAU); c.fill();
      }
      break;
    }
    default:
      // soil specks under the grass
      c.fillStyle = mix(th.ground, INK, 0.18);
      for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(rnd() * W, FY + 11 + rnd() * 12, 1.4 + rnd() * 1.6, 0, TAU); c.fill(); }
  }
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); c.moveTo(0, FY); c.lineTo(W, FY); c.stroke();
  if (th.deco === 'garden' || th.deco === 'wind') {
    // grass tufts over the line, rounded blades
    c.fillStyle = th.deco === 'garden' ? '#5aa952' : '#5e979e';
    for (let x = 6; x < W; x += 16 + rnd() * 26) {
      c.beginPath(); c.moveTo(x - 5, FY + 1);
      c.quadraticCurveTo(x - 4, FY - 6, x - 7, FY - 10 - rnd() * 4);
      c.quadraticCurveTo(x, FY - 6, x + 1, FY - 12 - rnd() * 5);
      c.quadraticCurveTo(x + 3, FY - 5, x + 8, FY - 9 - rnd() * 3);
      c.quadraticCurveTo(x + 5, FY - 3, x + 6, FY + 1); c.closePath(); c.fill();
    }
  }
}


// =================================================================== other gravities
// Levels (and "Desafíos extra") with another gravity happen off Earth: the board says where.

/** a field of stars over the top of the board */
function starfield(c: C, rnd: Rnd, n: number, maxY: number) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * maxY, r = rnd() < 0.1 ? 2.2 : 1 + rnd() * 0.6;
    c.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  for (let i = 0; i < 8; i++) twinkle(c, rnd() * W, 20 + rnd() * maxY * 0.8, 4 + rnd() * 4, i % 3 ? 'rgba(255,255,255,.85)' : 'rgba(255,214,102,.8)');
}
function crater(c: C, x: number, y: number, rx: number, base: string) {
  const ry = rx * 0.32;
  c.fillStyle = mix(base, INK, 0.22); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
  c.fillStyle = mix(base, '#000000', 0.08); c.beginPath(); c.ellipse(x + rx * 0.08, y + ry * 0.18, rx * 0.86, ry * 0.7, 0, 0, TAU); c.fill();
  c.strokeStyle = mix(base, '#ffffff', 0.35); c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke();
}

// ---------------------------------------------------------------- the Moon
function onMoon(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#070b1e'], [0.6, '#141c3c'], [1, '#232c52']]);
  c.fillRect(0, 0, W, H);
  starfield(c, rnd, 170, 560);
  // the Earth itself turns in front of this glow (lowpolyScene.ts)
  glow(c, 1050, 150, 112, '#7ec8ff', 0.22);
  // a far lunar lander on the hills
  hills(c, 600, 80, rnd, 320, '#7d7b86', '#6a6874', '#9a98a3', null);
  const lx = 300, ly = 560;
  c.save(); c.globalAlpha = 0.85;
  c.strokeStyle = '#5a5866'; c.lineWidth = 4; c.beginPath(); c.moveTo(lx - 30, ly); c.lineTo(lx - 16, ly - 26); c.moveTo(lx + 30, ly); c.lineTo(lx + 16, ly - 26); c.stroke();
  c.fillStyle = '#d9b44a'; c.fillRect(lx - 22, ly - 40, 44, 18);
  c.fillStyle = '#b9b7c2'; c.beginPath(); c.moveTo(lx - 14, ly - 40); c.lineTo(lx - 10, ly - 62); c.lineTo(lx + 12, ly - 62); c.lineTo(lx + 16, ly - 40); c.closePath(); c.fill();
  c.fillStyle = '#3b4a7a'; c.fillRect(lx - 4, ly - 56, 9, 7);
  c.restore();
  // a little flag
  c.strokeStyle = '#d8d6de'; c.lineWidth = 3; c.beginPath(); c.moveTo(860, 640); c.lineTo(860, 580); c.stroke();
  c.fillStyle = '#ff8c42'; c.fillRect(861, 580, 34, 20); c.fillStyle = '#ffd166'; c.fillRect(872, 585, 10, 10);
  hills(c, 700, 50, rnd, 380, '#a9a7b1', '#918f9a', '#c8c6cf', null);
  for (let i = 0; i < 7; i++) crater(c, 60 + rnd() * (W - 120), 655 + rnd() * 70, 26 + rnd() * 36, '#a9a7b1');
  calm(c, '#232c52', 0.12);
}

// ---------------------------------------------------------------- Jupiter (a lab floating near the giant)
function onJupiter(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#0e0a22'], [0.6, '#22183c'], [1, '#3a2a4e']]);
  c.fillRect(0, 0, W, H);
  starfield(c, rnd, 150, 620);
  // the giant itself, huge in the sky: cream and brown bands and the Great Red Spot
  const x = 1010, y = 210, r = 250;
  glow(c, x, y, r * 1.35, '#f3c98b', 0.2);
  // the planet itself turns in front of this glow (lowpolyScene.ts)
  // three of its moons
  const moonDot = (mx: number, my: number, mr: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(45,35,71,.55)'; c.stroke(); };
  moonDot(640, 120, 14, '#e6d38a'); moonDot(720, 330, 9, '#d6dbe6'); moonDot(470, 230, 7, '#b9a48a');
  // the lab's far deck and antennas on the horizon
  c.fillStyle = '#2e2846'; c.fillRect(0, 660, W, FY - 660);
  for (const ax of [140, 420, 1180]) { c.fillStyle = '#3d3658'; c.fillRect(ax - 4, 600, 8, 60); c.beginPath(); c.arc(ax, 598, 9, 0, TAU); c.fill(); c.fillStyle = '#ff8c42'; c.beginPath(); c.arc(ax, 598, 3.5, 0, TAU); c.fill(); }
  c.strokeStyle = '#4a4268'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 660); c.lineTo(W, 660); c.stroke();
  calm(c, '#3a2a4e', 0.15);
}

// ---------------------------------------------------------------- Mars
function onMars(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#c97b5a'], [0.55, '#e7a77d'], [1, '#f3c8a2']]);
  c.fillRect(0, 0, W, H);
  // a small, pale sun and the tiny blue dot of the Earth
  glow(c, 260, 130, 120, '#fff4dc', 0.45);
  c.fillStyle = '#fff6e4'; c.beginPath(); c.arc(260, 130, 26, 0, TAU); c.fill();
  c.fillStyle = '#7ec8ff'; c.beginPath(); c.arc(1030, 110, 4, 0, TAU); c.fill(); glow(c, 1030, 110, 16, '#7ec8ff', 0.5);
  // its two little moons tumble in front of this sky (lowpolyScene.ts)
  // mesas far away
  c.fillStyle = '#c4785a';
  for (const [x, w, h] of [[120, 220, 90], [520, 160, 60], [980, 260, 110]] as const) {
    c.beginPath(); c.moveTo(x, 560); c.lineTo(x + 30, 560 - h); c.lineTo(x + w - 30, 560 - h); c.lineTo(x + w, 560); c.closePath(); c.fill();
  }
  hills(c, 600, 70, rnd, 300, '#cf7a52', '#b86644', '#e8996d', null);
  // a rover on the dunes
  const rx = 760, ry = 612;
  c.save(); c.globalAlpha = 0.9;
  c.fillStyle = '#e9e4dc'; c.fillRect(rx - 34, ry - 26, 68, 18);
  c.fillStyle = '#3b4a7a'; c.fillRect(rx - 30, ry - 34, 40, 8);
  c.strokeStyle = '#6b5d58'; c.lineWidth = 3; c.beginPath(); c.moveTo(rx + 20, ry - 26); c.lineTo(rx + 28, ry - 48); c.stroke();
  c.fillStyle = '#e9e4dc'; c.beginPath(); c.arc(rx + 28, ry - 50, 5, 0, TAU); c.fill();
  c.fillStyle = '#4a3f3c'; for (const dx of [-26, 0, 26]) { c.beginPath(); c.arc(rx + dx, ry - 4, 8, 0, TAU); c.fill(); }
  c.restore();
  hills(c, 700, 45, rnd, 360, '#d98a5f', '#c0754d', '#efa77a', null);
  for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(120,60,40,.35)'; c.beginPath(); c.ellipse(rnd() * W, 670 + rnd() * 90, 3 + rnd() * 6, 2 + rnd() * 3, 0, 0, TAU); c.fill(); }
  calm(c, '#f3c8a2', 0.16);
}

// ---------------------------------------------------------------- in orbit (no gravity)
function inOrbit(c: C, rnd: Rnd) {
  c.fillStyle = vfill(c, 0, FY, [[0, '#03061a'], [1, '#0c1638']]);
  c.fillRect(0, 0, W, H);
  starfield(c, rnd, 220, 520);
  // the Moon (lowpolyScene.ts) and the sun's glare at the edge
  glow(c, 990, 140, 80, '#e9e7f2', 0.16);
  glow(c, 1240, 60, 260, '#fff2c2', 0.35);
  // the Earth's curve filling the bottom, with its thin blue air
  const R = 1400, cx = W * 0.45, cy = FY + R - 170;
  glow(c, cx, cy - R + 40, 420, '#5fb6ff', 0.25);
  c.fillStyle = '#2f7fd0'; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fill();
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
  c.fillStyle = '#5fb35d';
  for (const [x, y, rx, ry] of [[300, 680, 160, 45], [760, 710, 220, 55], [1120, 670, 120, 35]] as const) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(255,255,255,.45)';
  for (let i = 0; i < 10; i++) { c.beginPath(); c.ellipse(rnd() * W, 630 + rnd() * 140, 50 + rnd() * 90, 6 + rnd() * 8, 0, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(6,12,40,.35)'; c.fillRect(0, 0, W, H);
  c.restore();
  c.lineWidth = 8; c.strokeStyle = 'rgba(140,210,255,.55)'; c.beginPath(); c.arc(cx, cy, R + 4, 0, TAU); c.stroke();
  // a solar panel of the station, far away
  c.save(); c.translate(230, 170); c.rotate(-0.12);
  c.fillStyle = '#c9cfe6'; c.fillRect(-6, -40, 12, 80);
  for (const sgn of [-1, 1]) { c.fillStyle = '#2b4b8f'; c.fillRect(sgn > 0 ? 8 : -98, -22, 90, 44); c.strokeStyle = '#8fb0ff'; c.lineWidth = 1.5; for (let k = 1; k < 5; k++) { const x = (sgn > 0 ? 8 : -98) + k * 18; c.beginPath(); c.moveTo(x, -22); c.lineTo(x, 22); c.stroke(); } }
  c.restore();
  calm(c, '#0c1638', 0.12);
}

// =================================================================== the wall around the board
/** a small repeating motif tile for the space around the board */
export function frameTile(deco: string, base: string, dpr: number): HTMLCanvasElement {
  const s = Math.round(56 * dpr);
  const cv = document.createElement('canvas');
  cv.width = s; cv.height = s;
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const light = mix(base, '#ffffff', 0.12), dark = mix(base, '#000000', 0.12);
  c.fillStyle = light; c.strokeStyle = light; c.lineWidth = 3; c.lineCap = 'round';
  const m = 28;
  switch (deco) {
    case 'garden': for (const [x, y] of [[14, 14], [42, 42]]) { for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; c.beginPath(); c.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, TAU); c.fill(); } } break;
    case 'toys': star(c, 14, 14, 7, 3, 5); c.fill(); c.beginPath(); c.arc(42, 42, 4, 0, TAU); c.fill(); break;
    case 'wind': c.beginPath(); c.moveTo(6, 18); c.bezierCurveTo(16, 10, 24, 24, 34, 16); c.moveTo(22, 44); c.bezierCurveTo(32, 36, 40, 50, 50, 42); c.stroke(); break;
    case 'factory': case 'clock': gearPath(c, 14, 14, 6, 6, 0, 0.4); c.fill('evenodd'); gearPath(c, 42, 42, 6, 6, 0.3, 0.4); c.fill('evenodd'); break;
    case 'fair': c.beginPath(); c.moveTo(8, 8); c.lineTo(20, 8); c.lineTo(14, 20); c.closePath(); c.fill(); c.beginPath(); c.moveTo(36, 36); c.lineTo(48, 36); c.lineTo(42, 48); c.closePath(); c.fill(); break;
    case 'sea': c.beginPath(); c.moveTo(4, 16); c.quadraticCurveTo(10, 10, 16, 16); c.quadraticCurveTo(22, 22, 28, 16); c.moveTo(30, 44); c.quadraticCurveTo(36, 38, 42, 44); c.quadraticCurveTo(48, 50, 54, 44); c.stroke(); break;
    case 'blueprint': c.lineWidth = 2; c.beginPath(); c.moveTo(m - 5, m); c.lineTo(m + 5, m); c.moveTo(m, m - 5); c.lineTo(m, m + 5); c.stroke(); break;
    case 'mine': c.beginPath(); c.moveTo(14, 6); c.lineTo(19, 14); c.lineTo(14, 22); c.lineTo(9, 14); c.closePath(); c.fill(); c.beginPath(); c.moveTo(42, 34); c.lineTo(47, 42); c.lineTo(42, 50); c.lineTo(37, 42); c.closePath(); c.fill(); break;
    case 'space': case 'moon': case 'jupiter': case 'mars': case 'orbit': star(c, 14, 14, 5, 1.8, 4); c.fill(); c.beginPath(); c.arc(42, 40, 1.8, 0, TAU); c.fill(); break;
  }
  void dark;
  return cv;
}
