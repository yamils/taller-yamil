import { partSkins, renderPrefs } from './prefs';
import type { PartInstance } from '../core/simulation';
import { DEG, WATER_DROPS } from '../core/simulation';
import { beltPath, cableCurve } from '../core/links';
import type { Placement } from '../core/types';
import { FUNNEL, HALFPIPE, PENDULUM } from '../core/catalog';
import { drawBird, drawBone, drawHamster, drawPuppy } from './characters';
export { chispaLook, chispaSVG } from './characters';

export const INK = '#2d2347';
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
}
export function fillStroke(c: C, fill: string | CanvasGradient, lw = 3) {
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = lw;
  c.strokeStyle = INK;
  c.stroke();
}
export function circle(c: C, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
}
export function shine(c: C, x: number, y: number, rx: number, ry: number, alpha = 0.55) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = '#fff';
  c.beginPath();
  c.ellipse(x, y, rx, ry, -0.6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// ------------------------------------------------------------------ light & shading
// The style guide: light always from the top-left, ONE highlight and ONE solid shadow
// (bottom-right) per object. Parts rotate, so the light direction is kept in the
// part's local frame (LX, LY: unit vector pointing *away* from the light).

let LX = Math.SQRT1_2, LY = Math.SQRT1_2;
/** Points the light for a frame rotated by `angle` (and mirrored when `flip`). */
function setLight(angle: number, flip = false) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  // world shadow direction (1,1)/√2 brought into the local frame: R(-angle), then the mirror
  const x = (cs + sn) * Math.SQRT1_2, y = (cs - sn) * Math.SQRT1_2;
  LX = flip ? -x : x; LY = y;
}

/** A closed outline, added to the current path (no beginPath inside). */
type Shape = (c: C) => void;
const box = (x: number, y: number, w: number, h: number, r: number): Shape => (c) => c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
type Disc = Shape & { cx?: number; cy?: number; r?: number };
const disc = (x: number, y: number, r: number): Shape => {
  const s: Disc = (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
  s.cx = x; s.cy = y; s.r = r;
  return s;
};
const oval = (x: number, y: number, rx: number, ry: number): Shape => (c) => { c.moveTo(x + rx, y); c.ellipse(x, y, rx, ry, 0, 0, TAU); };
const poly = (...pts: number[]): Shape => (c) => { c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); };

const SHADE = 'rgba(45,35,71,.24)';
/** The one solid shadow: the part of `s` not covered by itself nudged toward the light. */
function shade(c: C, s: Shape, d = 5, col = SHADE) {
  const dx = LX * d, dy = LY * d;
  const k = s as Disc;
  if (k.r) {
    // a disc's crescent is two arcs: no clipping needed (balls are drawn the most)
    const th = Math.atan2(LY, LX), b = Math.acos(Math.min(1, d / (2 * k.r))), g = Math.PI - b;
    c.beginPath();
    c.arc(k.cx!, k.cy!, k.r, th - g, th + g);
    c.arc(k.cx! - dx, k.cy! - dy, k.r, th + b, th - b, true);
    c.closePath();
    c.fillStyle = col; c.fill();
    return;
  }
  c.save();
  c.beginPath(); s(c); c.clip();
  // inside the clip, (shape XOR shifted shape) is exactly the uncovered crescent
  c.beginPath(); s(c);
  c.translate(-dx, -dy); s(c); c.translate(dx, dy);
  c.fillStyle = col;
  c.fill('evenodd');
  c.restore();
}
function fillS(c: C, s: Shape, fill: string | CanvasGradient) { c.beginPath(); s(c); c.fillStyle = fill; c.fill(); }
function edge(c: C, s: Shape, lw = 3) { c.beginPath(); s(c); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
/** fill + solid shadow + ink outline in one go */
function solid(c: C, s: Shape, fill: string | CanvasGradient, lw = 3, d = 5) { fillS(c, s, fill); shade(c, s, d); edge(c, s, lw); }
function clipS(c: C, s: Shape) { c.beginPath(); s(c); c.clip(); }
/** The one highlight on a round thing: an oval on the lit side, along the rim. */
function glint(c: C, cx: number, cy: number, dist: number, rx: number, ry: number, a = 0.75) {
  c.save();
  c.globalAlpha = a;
  c.fillStyle = '#fff';
  c.beginPath();
  c.ellipse(cx - LX * dist, cy - LY * dist, rx, ry, Math.atan2(LY, LX) - Math.PI / 2, 0, TAU);
  c.fill();
  c.restore();
}
/** A highlight stroke (for flat faces): a short rounded white line. */
function streak(c: C, x0: number, y0: number, x1: number, y1: number, w = 2.5, a = 0.7) {
  c.save();
  c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.restore();
}
/** -1 or 1: which side faces the light along each local axis */
const litX = () => (LX > 0 ? -1 : 1);
const litY = () => (LY > 0 ? -1 : 1);
/** A metal rivet: a dot with its own tiny glint. */
function rivet(c: C, x: number, y: number, r = 2.6) {
  circle(c, x, y, r); c.fillStyle = '#5b6575'; c.fill();
  circle(c, x - LX * r * 0.35, y - LY * r * 0.35, r * 0.45); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
}
/** A screw head: a disc with a slot. */
function screw(c: C, x: number, y: number, r: number, fill = '#c0c4d8', rot = 0.6) {
  circle(c, x, y, r); fillStroke(c, fill, 2.5);
  c.save(); c.translate(x, y); c.rotate(rot);
  c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-r * 0.55, 0); c.lineTo(r * 0.55, 0); c.stroke();
  c.restore();
}

// gradients are cached per context and key: they are created once, not every frame
const gradCache = new WeakMap<C, Map<string, CanvasGradient>>();
function cached(c: C, key: string, make: () => CanvasGradient) {
  let m = gradCache.get(c);
  if (!m) { m = new Map(); gradCache.set(c, m); }
  let g = m.get(key);
  if (!g) { g = make(); m.set(key, g); }
  return g;
}
function glow(c: C, x: number, y: number, r0: number, r1: number, rgb: string, a: number) {
  return cached(c, `glow${x},${y},${r0},${r1},${rgb},${a}`, () => {
    const g = c.createRadialGradient(x, y, r0, x, y, r1);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    return g;
  });
}

// ------------------------------------------------------------------ materials
/** a wooden board: base colour, a couple of grain lines and a knot, placed by its length */
function woodGrain(c: C, x0: number, x1: number, y0: number, y1: number, seed: number, col = 'rgba(140,80,30,.4)') {
  const h = y1 - y0;
  c.strokeStyle = col; c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath();
  for (let x = x0 + 10 + (seed % 3) * 6, k = 0; x < x1 - 14; x += 34 + (k % 3) * 9, k++) {
    const y = y0 + h * (k % 2 ? 0.66 : 0.36);
    const len = 16 + ((k + seed) % 3) * 7;
    c.moveTo(x, y); c.quadraticCurveTo(x + len / 2, y - 2.5, x + len, y + 0.5);
  }
  c.stroke();
  const len = x1 - x0;
  if (len > 70) {
    // one knot in the wood
    const kx = x0 + len * (0.3 + ((seed * 37) % 40) / 100), ky = y0 + h * 0.5;
    c.beginPath(); c.ellipse(kx, ky, 4, Math.min(2.6, h * 0.2), 0, 0, TAU); c.stroke();
  }
}
/** a plank of wood (centered), used by planks and the seesaw beam */
function woodBoard(c: C, w: number, h: number, light: string, seed: number) {
  const s = box(-w / 2, -h / 2, w, h, Math.min(6, h / 2));
  fillS(c, s, light);
  c.save(); clipS(c, s);
  woodGrain(c, -w / 2, w / 2, -h / 2, h / 2, seed);
  c.restore();
  shade(c, s, 4);
  edge(c, s);
  const y = -litY() * (h / 2 - 3.5);
  streak(c, -w / 2 + 9, y, Math.min(-w / 2 + 9 + w * 0.4, w / 2 - 12), y, 2, 0.55);
}

const BALLOON_COLORS = ['#ff6fae', '#ffb703', '#8e7dff', '#33c3a0', '#ff7b54'];

export interface Pose { x: number; y: number; angle: number }

const balloonShape: Shape = (c) => {
  c.moveTo(0, -31);
  c.bezierCurveTo(16, -31, 26, -18, 25, -4);
  c.bezierCurveTo(24, 12, 11, 25, 0, 27);
  c.bezierCurveTo(-11, 25, -24, 12, -25, -4);
  c.bezierCurveTo(-26, -18, -16, -31, 0, -31);
  c.closePath();
};
function balloonString(c: C, t: number, p: Placement) {
  const wob = Math.sin(t * 3 + p.x) * 4;
  c.beginPath();
  c.moveTo(0, 30);
  c.bezierCurveTo(wob, 40, -wob, 50, wob * 0.5, 62);
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
}
function balloonKnot(c: C, col: string) {
  c.beginPath(); c.moveTo(-5, 31); c.quadraticCurveTo(0, 28, 5, 31); c.lineTo(2, 25); c.lineTo(-2, 25); c.closePath();
  fillStroke(c, col, 2);
}
/** the classic ball: solid colour with a bit of pattern clipped inside, then shadow, ink, glint */
function roundBall(c: C, r: number, fill: string, pattern?: () => void, glintA = 0.55, shadeD = 6) {
  const s = disc(0, 0, r);
  fillS(c, s, fill);
  if (pattern) { c.save(); clipS(c, s); pattern(); c.restore(); }
  shade(c, s, shadeD);
  edge(c, s);
  glint(c, 0, 0, r * 0.52, r * 0.3, r * 0.17, glintA);
}

/**
 * Draws a part. `pose` is the body pose for dynamic parts (or the placement
 * for static ones); `inst` is present during simulation for live state.
 */
export function drawPart(c: C, p: Placement, pose: Pose, t: number, inst?: PartInstance) {
  c.save();
  c.translate(pose.x, pose.y);
  c.rotate(pose.angle);
  if (p.f) c.scale(-1, 1);
  setLight(pose.angle, !!p.f);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  // a conveyor or fan with a belt has no motor of its own: it is "on" while the belt turns it
  const on = inst ? (inst.s.belted ? Math.abs(inst.s.w ?? 0) > 0.005 : inst.on) : !p.off;
  const skin = partSkins[p.t];
  if (skin && drawSkin(c, p, skin, pose, t, inst)) { c.restore(); return; }

  switch (p.t) {
    case 'ball': {
      // matte rubber: red with a yellow band that rolls with it
      roundBall(c, 22, '#f2545b', () => {
        c.fillStyle = '#ffd166';
        c.beginPath();
        c.moveTo(-24, 3); c.quadraticCurveTo(0, -11, 24, -5);
        c.lineTo(24, 4); c.quadraticCurveTo(0, -2, -24, 12);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(45,35,71,.35)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(-24, 3); c.quadraticCurveTo(0, -11, 24, -5); c.moveTo(24, 4); c.quadraticCurveTo(0, -2, -24, 12); c.stroke();
      }, 0.5);
      break;
    }
    case 'steelball': {
      // polished steel: a reflected horizon, a deep shadow and a crisp glint
      const s = disc(0, 0, 20);
      fillS(c, s, '#d5dde8');
      c.save(); clipS(c, s); c.rotate(-pose.angle * (p.f ? -1 : 1));
      c.fillStyle = '#aab6c6';
      c.beginPath(); c.ellipse(0, 12, 26, 13, 0, 0, TAU); c.fill();
      c.restore();
      shade(c, s, 7, 'rgba(45,35,71,.3)');
      edge(c, s);
      glint(c, 0, 0, 10, 6, 3.4, 0.95);
      break;
    }
    case 'balloon': {
      const col = BALLOON_COLORS[((inst?.id ?? 0) + Math.round(p.x)) % BALLOON_COLORS.length];
      c.rotate(-pose.angle); // balloons stay upright, the string wiggles
      setLight(0, !!p.f);
      balloonString(c, t, p);
      solid(c, balloonShape, col, 3, 7);
      balloonKnot(c, col);
      shineAt(c, -10, -14, 5, 9, 0.75);
      break;
    }
    case 'crate': {
      // a wooden crate: frame boards, three slats, a diagonal brace and nails
      const s = box(-28, -28, 56, 56, 5);
      fillS(c, s, '#ebb574');
      // the recessed slats behind the frame
      c.fillStyle = '#c4844a';
      c.fillRect(-20, -20, 40, 40);
      c.strokeStyle = 'rgba(45,35,71,.45)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-20, -7); c.lineTo(20, -7); c.moveTo(-20, 7); c.lineTo(20, 7); c.stroke();
      // brace
      c.beginPath(); c.moveTo(-20, 11); c.lineTo(11, -20); c.lineTo(20, -20); c.lineTo(20, -11); c.lineTo(-11, 20); c.lineTo(-20, 20); c.closePath();
      c.fillStyle = '#ebb574'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      c.strokeStyle = 'rgba(140,80,30,.45)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-12, 9); c.lineTo(2, -5); c.moveTo(6, -9); c.lineTo(12, -15); c.stroke();
      rr(c, -20, -20, 40, 40, 2); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      // grain on the frame boards
      c.strokeStyle = 'rgba(140,80,30,.45)'; c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-14, -24.5); c.quadraticCurveTo(-4, -26.5, 6, -24.5);
      c.moveTo(-6, 24.5); c.quadraticCurveTo(4, 22.5, 14, 24.5);
      c.moveTo(-24.5, -4); c.quadraticCurveTo(-22.5, 6, -24.5, 14);
      c.moveTo(24.5, -14); c.quadraticCurveTo(22.5, -4, 24.5, 6);
      c.stroke();
      for (const [x, y] of [[-24, -24], [24, -24], [-24, 24], [24, 24]]) rivet(c, x, y, 2);
      shade(c, s, 5);
      edge(c, s);
      streak(c, litX() * 24, litY() * 12, litX() * 24, litY() * 4, 2.2, 0.55);
      break;
    }
    case 'domino': {
      const s = box(-7, -35, 14, 70, 4);
      fillS(c, s, '#fff8ea');
      c.fillStyle = INK;
      c.fillRect(-5, -1, 10, 2);
      for (const y of [-24, -12, 12, 24]) { circle(c, 0, y, 2.5); c.fill(); }
      shade(c, s, 3);
      edge(c, s, 2.5);
      streak(c, litX() * 3.6, litY() * 30, litX() * 3.6, litY() * 18, 1.6, 0.9);
      break;
    }
    case 'plank': {
      const w = p.w ?? 200;
      woodBoard(c, w, 18, '#ecb878', Math.round(w / 40));
      for (const x of [-w / 2 + 9, w / 2 - 9]) rivet(c, x, 0, 2.3);
      break;
    }
    case 'wall': {
      const w = p.w ?? 120;
      const s = box(-w / 2, -20, w, 40, 4);
      c.save();
      clipS(c, s);
      c.fillStyle = '#ead7c1'; // mortar
      c.fillRect(-w / 2, -20, w, 40);
      const BR = ['#d65f42', '#c9553d', '#de6c4c'];
      for (let row = 0; row < 2; row++) {
        const off = row % 2 ? 0 : 15;
        for (let x = -w / 2 - 30 + off, k = row; x < w / 2; x += 30, k++) {
          c.fillStyle = BR[(k * 7 + row) % 3];
          rr(c, x + 1.6, -20 + row * 20 + 1.6, 26.8, 16.8, 3); c.fill();
          // each brick's darker lower lip
          c.fillStyle = 'rgba(120,40,30,.28)';
          c.fillRect(x + 3, -20 + row * 20 + 14.5, 24, 2.4);
        }
      }
      c.restore();
      shade(c, s, 5);
      edge(c, s);
      const y = -litY() * 15;
      streak(c, -w / 2 + 6, y, Math.min(-w / 2 + 22, w / 2 - 6), y, 2, 0.5);
      break;
    }
    case 'seesaw': {
      // fulcrum is drawn in local placement frame, beam uses its own angle
      break;
    }
    case 'trampoline': {
      const sq = inst?.s.squash ?? 0;
      drawTrampoline(c, sq, '#5b5f97', '#3fa9f5', '#ffd166');
      break;
    }
    case 'cactus': {
      // terracotta pot
      const pot = poly(-19, 18, 19, 18, 15, 31, -15, 31);
      solid(c, pot, '#e07a3f', 3, 4);
      solid(c, box(-22, 12, 44, 8, 3), '#f09a5f', 2.5, 2.5);
      // arms behind, then the body
      const green = '#4fb36c';
      const armL: Shape = (k) => { k.moveTo(-11, 2); k.lineTo(-17, 2); k.arcTo(-23, 2, -23, -4, 5); k.lineTo(-23, -12); k.arcTo(-23, -17, -18, -17, 5); k.arcTo(-13, -17, -13, -12, 5); k.lineTo(-13, -7); k.lineTo(-11, -7); k.closePath(); };
      const armR: Shape = (k) => { k.moveTo(11, -4); k.lineTo(17, -4); k.arcTo(23, -4, 23, -10, 5); k.lineTo(23, -18); k.arcTo(23, -23, 18, -23, 5); k.arcTo(13, -23, 13, -18, 5); k.lineTo(13, -13); k.lineTo(11, -13); k.closePath(); };
      solid(c, armL, green, 2.5, 3);
      solid(c, armR, green, 2.5, 3);
      const body = box(-12, -27, 24, 42, 12);
      fillS(c, body, green);
      c.strokeStyle = '#2f8a4c'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-5, -22); c.lineTo(-5, 12); c.moveTo(5, -22); c.lineTo(5, 12); c.stroke();
      shade(c, body, 4);
      edge(c, body);
      // soft spines: tiny light ticks
      c.strokeStyle = '#fff6d5'; c.lineWidth = 1.6;
      c.beginPath();
      for (const [x, y, dx, dy] of [[0, -27, 0, -5], [-12, -14, -5, -2], [12, -8, 5, -2], [-12, 2, -5, 2], [12, 8, 5, 2], [-23, -10, -4, -2], [23, -16, 4, -2], [-18, -17, -1, -4], [18, -23, 1, -4]]) {
        c.moveTo(x, y); c.lineTo(x + dx, y + dy);
      }
      c.stroke();
      c.fillStyle = '#fff6d5';
      for (const [x, y] of [[-5, -14], [5, -4], [-5, 6], [5, -18]]) { circle(c, x, y, 1.2); c.fill(); }
      streak(c, -8, -18, -8, -6, 2, 0.5);
      // flower
      c.fillStyle = '#ff7ab8';
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; circle(c, Math.cos(a) * 3.5, -29 + Math.sin(a) * 3.5, 2.6); c.fill(); }
      circle(c, 0, -29, 2); c.fillStyle = '#ffd166'; c.fill();
      break;
    }
    case 'fan': {
      // wind
      if (on) {
        c.save();
        c.strokeStyle = 'rgba(120,200,255,.55)';
        c.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          const ph = ((t * 1.6 + i * 0.23) % 1);
          const x0 = 40 + ph * 360;
          const y0 = -28 + i * 14;
          c.globalAlpha = (1 - ph) * 0.8;
          c.beginPath();
          c.moveTo(x0, y0);
          c.quadraticCurveTo(x0 + 18, y0 - 5, x0 + 36, y0);
          c.stroke();
        }
        c.restore();
      }
      // stand
      solid(c, poly(-9, 24, 9, 24, 15, 37, -15, 37), '#8d99ae', 3, 3);
      rr(c, -18, 35, 36, 5, 2.5); fillStroke(c, '#5b6575', 2.5);
      // motor housing
      const hs = box(-27, -26, 46, 54, 12);
      fillS(c, hs, on ? '#2ec4b6' : '#9aa5b1');
      c.strokeStyle = 'rgba(45,35,71,.45)'; c.lineWidth = 2.5;
      c.beginPath(); for (const y of [-12, -4, 4]) { c.moveTo(-20, y); c.lineTo(-8, y); } c.stroke();
      shade(c, hs, 5);
      edge(c, hs);
      streak(c, -19, -19, -4, -19, 2.5, 0.55);
      // power light
      circle(c, -14, 16, 4.5); fillStroke(c, on ? '#ffe066' : '#5c677d', 2);
      // blades, seen from the side (spinning)
      c.save();
      c.translate(17, 2);
      c.scale(0.35, 1);
      c.rotate((inst?.s.spin ?? 0) * 0.6);
      for (let i = 0; i < 3; i++) {
        c.rotate(TAU / 3);
        c.beginPath();
        c.ellipse(0, -12, 7, 12, 0, 0, TAU);
        c.fillStyle = i ? '#e8fbff' : '#c9eef5'; c.fill();
        c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
      }
      c.restore();
      screw(c, 17, 2, 4, '#ffd166');
      // the front cage
      const cage = box(22, -25, 9, 54, 4.5);
      solid(c, cage, '#dfe7ef', 2.5, 2.5);
      c.strokeStyle = 'rgba(45,35,71,.45)'; c.lineWidth = 1.5;
      c.beginPath(); for (let y = -16; y <= 20; y += 9) { c.moveTo(23.5, y); c.lineTo(29.5, y); } c.stroke();
      break;
    }
    case 'conveyor': {
      const w = p.w ?? 240;
      const s = box(-w / 2, -13, w, 26, 13);
      fillS(c, s, '#3d405b');
      const roll = (inst?.s.roll ?? 0) * 0.85;
      // the belt surface: moving tread chevrons
      c.save();
      clipS(c, box(-w / 2 + 3, -10, w - 6, 20, 10));
      c.fillStyle = on ? '#ffd166' : '#8d99ae';
      for (let x = -w / 2 - 40 + (roll % 28); x < w / 2 + 20; x += 28) {
        c.beginPath();
        c.moveTo(x, -10); c.lineTo(x + 10, -10); c.lineTo(x + 2, 10); c.lineTo(x - 8, 10); c.closePath();
        c.fill();
      }
      c.restore();
      // rollers turn with the belt
      const n = Math.max(2, Math.round((w - 26) / 50)), step = (w - 26) / n;
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + 13 + i * step;
        circle(c, x, 0, 6.5); fillStroke(c, '#d5dce6', 2);
        c.save(); c.translate(x, 0); c.rotate(roll / 7);
        c.strokeStyle = '#5b6575'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(-4, 0); c.lineTo(4, 0); c.moveTo(0, -4); c.lineTo(0, 4); c.stroke();
        c.restore();
      }
      shade(c, s, 4);
      edge(c, s);
      streak(c, -w / 2 + 14, -litY() * 11.5, -w / 2 + 14 + Math.min(80, w * 0.35), -litY() * 11.5, 1.6, 0.45);
      // direction arrow (a belted conveyor goes whichever way its belt turns it)
      const dir = inst?.s.belted ? Math.sign(inst.s.w ?? 0) * (p.f ? -1 : 1) : 1;
      if (dir !== 0 || !inst?.s.belted) {
        c.save();
        if (dir < 0) c.scale(-1, 1);
        c.beginPath();
        c.moveTo(w / 2 - 5, -21); c.lineTo(w / 2 - 18, -28); c.lineTo(w / 2 - 18, -14); c.closePath();
        c.fillStyle = on ? '#fff' : '#ccd'; c.fill();
        c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
        c.restore();
      }
      break;
    }
    case 'magnet': {
      if (on) {
        c.save();
        c.strokeStyle = 'rgba(233,75,75,.35)';
        c.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const ph = (t * 0.8 + i / 3) % 1;
          c.globalAlpha = 1 - ph;
          circle(c, 0, -4, 30 + ph * 90);
          c.stroke();
        }
        c.restore();
      }
      const horse: Shape = (k) => {
        k.moveTo(-25, 25); k.lineTo(-25, -2); k.arc(0, -2, 25, Math.PI, 0); k.lineTo(25, 25);
        k.lineTo(11, 25); k.lineTo(11, -2); k.arc(0, -2, 11, 0, Math.PI, true); k.lineTo(-11, 25); k.closePath();
      };
      fillS(c, horse, on ? (p.f ? '#3a86ff' : '#e63946') : '#9aa5b1');
      // the steel pole tips
      c.fillStyle = '#e3eaf2';
      c.fillRect(-25, 13, 14, 12); c.fillRect(11, 13, 14, 12);
      c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-25, 13); c.lineTo(-11, 13); c.moveTo(11, 13); c.lineTo(25, 13); c.stroke();
      shade(c, horse, 5);
      edge(c, horse);
      c.save(); c.translate(0, -19.5); c.rotate(-pose.angle); c.fillStyle = '#fff'; c.font = 'bold 12px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.f ? 'S' : 'N', 0, 1); c.restore();
      c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, -2, 19, Math.PI * 1.08, Math.PI * 1.38); c.stroke(); c.restore();
      break;
    }
    case 'button': {
      const pr = inst?.s.press ? 1 : 0;
      solid(c, box(-36, -1, 72, 14, 5), '#5b5f97', 3, 3);
      rivet(c, -29, 6, 2.2); rivet(c, 29, 6, 2.2);
      const dome: Shape = (k) => { k.moveTo(-24, -1); k.ellipse(0, -1, 24, pr ? 4 : 12, 0, Math.PI, 0); k.closePath(); };
      solid(c, dome, pr ? '#2ec4b6' : '#ef476f', 3, 3);
      if (!pr) streak(c, -15, -6, -6, -9.5, 2.5, 0.7);
      break;
    }
    case 'lamp': {
      if (on) {
        // battery saver: a flat halo instead of the big soft glow
        c.fillStyle = renderPrefs.lite ? 'rgba(255,230,100,.35)' : glow(c, 0, -14, 4, 80, '255,230,100', 0.85);
        circle(c, 0, -14, renderPrefs.lite ? 46 : 80);
        c.fill();
      }
      solid(c, box(-18, 34, 36, 8, 3), '#5b5f97', 3, 2.5);
      solid(c, box(-4, 14, 8, 22, 2), '#8d99ae', 2.5, 2.5);
      // screw base with threads
      const sb = box(-10, 5, 20, 13, 3);
      fillS(c, sb, '#c8cfdb');
      c.strokeStyle = 'rgba(45,35,71,.5)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-10, 9.5); c.lineTo(10, 8); c.moveTo(-10, 13.5); c.lineTo(10, 12); c.stroke();
      shade(c, sb, 2.5); edge(c, sb, 2.5);
      const glass: Shape = (k) => { k.moveTo(-8, 6); k.arc(0, -14, 19, Math.PI * 0.72, Math.PI * 2.28); k.lineTo(8, 6); k.closePath(); };
      fillS(c, glass, on ? '#ffe066' : '#f1f5f9');
      c.strokeStyle = on ? '#ff9f1c' : '#94a3b8';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-5, 4); c.lineTo(-5, -9); c.lineTo(-2.5, -15); c.lineTo(0, -10); c.lineTo(2.5, -15); c.lineTo(5, -9); c.lineTo(5, 4);
      c.stroke();
      if (!on) shade(c, glass, 4);
      edge(c, glass);
      glint(c, 0, -14, 11, 6, 3.2, 0.85);
      break;
    }
    case 'basket': {
      const bs: Shape = poly(-55, -32, -45, -32, -45, 22, 45, 22, 45, -32, 55, -32, 55, 32, -55, 32);
      // the see-through back wall
      c.save();
      c.globalAlpha = 0.22;
      c.fillStyle = '#e9a23b';
      c.fillRect(-45, -32, 90, 54);
      c.globalAlpha = 0.18; c.strokeStyle = '#b8741a'; c.lineWidth = 2;
      c.beginPath(); for (let x = -36; x <= 36; x += 12) { c.moveTo(x, -28); c.lineTo(x, 20); } c.stroke();
      c.restore();
      fillS(c, bs, '#eaa640');
      // weave: alternating slanted strands, stakes on the bottom
      c.save();
      clipS(c, bs);
      c.strokeStyle = '#b8741a'; c.lineWidth = 2;
      c.beginPath();
      for (let y = -28, k = 0; y < 30; y += 7, k++) {
        const s = k % 2 ? 1 : -1;
        c.moveTo(-54, y); c.lineTo(-46, y + 3 * s); c.moveTo(46, y + 3 * s); c.lineTo(54, y);
      }
      for (let x = -42, k = 0; x <= 46; x += 8, k++) { const s = k % 2 ? 3 : -3; c.moveTo(x, 24 + (s > 0 ? 0 : 1)); c.lineTo(x + 5, 30 - (s > 0 ? 0 : 1)); }
      c.stroke();
      c.restore();
      shade(c, bs, 4);
      edge(c, bs);
      // rim caps
      solid(c, box(-57, -36, 14, 7, 3.5), '#f6c46a', 2.5, 2);
      solid(c, box(43, -36, 14, 7, 3.5), '#f6c46a', 2.5, 2);
      // flag
      c.beginPath(); c.moveTo(52, -36); c.lineTo(52, -64); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      const fw = Math.sin(t * 4) * 2;
      const flag: Shape = (k) => { k.moveTo(52, -64); k.quadraticCurveTo(64, -62 + fw, 76, -56 + fw); k.quadraticCurveTo(64, -52 - fw, 52, -48); k.closePath(); };
      solid(c, flag, '#06d6a0', 2.5, 2.5);
      circle(c, 52, -65, 3); fillStroke(c, '#ffd166', 2);
      break;
    }
    case 'scissors': {
      // two crossed blades with round handles
      for (const sgn of [1, -1]) {
        c.save();
        c.rotate(sgn * 0.28);
        const blade = poly(-4, -3, 22, -2.5, 25, 0, 22, 2.5, -4, 3);
        solid(c, blade, '#e5ecf4', 2.5, 1.5);
        c.beginPath(); c.ellipse(-12, 0, 9, 6, 0, 0, TAU);
        fillStroke(c, sgn > 0 ? '#ef476f' : '#ff8fab', 3);
        c.fillStyle = sgn > 0 ? '#fde2e8' : '#fff0f4';
        c.beginPath(); c.ellipse(-12, 0, 4.5, 2.6, 0, 0, TAU); c.fill();
        c.restore();
      }
      screw(c, 0, 0, 3.5, '#ffd166', 0.3);
      break;
    }
    case 'rocket': {
      const lit = inst ? inst.s.lit && inst.s.fuel > 0 : false;
      if (lit) {
        const fl = 14 + Math.random() * 10;
        c.beginPath(); c.moveTo(-8, 28); c.quadraticCurveTo(0, 28 + fl * 2, 8, 28); c.closePath();
        c.fillStyle = '#ffb703'; c.fill();
        c.beginPath(); c.moveTo(-4, 28); c.quadraticCurveTo(0, 28 + fl, 4, 28); c.closePath();
        c.fillStyle = '#fff3b0'; c.fill();
      }
      // fins
      const finL: Shape = (k) => { k.moveTo(-11, 10); k.quadraticCurveTo(-21, 16, -21, 30); k.lineTo(-11, 25); k.closePath(); };
      const finR: Shape = (k) => { k.moveTo(11, 10); k.quadraticCurveTo(21, 16, 21, 30); k.lineTo(11, 25); k.closePath(); };
      solid(c, finL, '#ef476f', 2.5, 3); solid(c, finR, '#ef476f', 2.5, 3);
      // nozzle
      solid(c, poly(-7, 24, 7, 24, 9, 30, -9, 30), '#5b5f97', 2.5, 2);
      // body + nose
      const bodyS: Shape = (k) => { k.moveTo(-11, 26); k.lineTo(-11, -14); k.quadraticCurveTo(-11, -30, 0, -33); k.quadraticCurveTo(11, -30, 11, -14); k.lineTo(11, 26); k.closePath(); };
      fillS(c, bodyS, on || lit ? '#f4f7fb' : '#cbd5e1');
      c.fillStyle = '#ef476f';
      c.beginPath(); c.moveTo(-11, -14); c.quadraticCurveTo(-11, -30, 0, -33); c.quadraticCurveTo(11, -30, 11, -14); c.closePath(); c.fill();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-11, -14); c.lineTo(11, -14); c.moveTo(-11, 16); c.lineTo(11, 16); c.stroke();
      for (const y of [-8, 10, 21]) { rivet(c, -7, y, 1.4); rivet(c, 7, y, 1.4); }
      shade(c, bodyS, 4);
      edge(c, bodyS);
      // porthole
      circle(c, 0, 1, 6); fillStroke(c, '#8ecae6', 2.5);
      circle(c, -2, -1, 1.8); c.fillStyle = '#fff'; c.fill();
      streak(c, -6.5, -24, -7.5, -18, 2, 0.75);
      break;
    }
    case 'feather': {
      c.rotate(Math.sin(t * 2) * 0.05);
      const vane: Shape = (k) => { k.moveTo(-23, 0); k.quadraticCurveTo(-6, -12, 22, -2); k.quadraticCurveTo(-4, 10, -23, 0); k.closePath(); };
      fillS(c, vane, '#cbb9ff');
      c.save(); clipS(c, vane);
      c.strokeStyle = 'rgba(123,97,201,.5)'; c.lineWidth = 1.2;
      c.beginPath();
      for (let x = -16; x < 18; x += 5) { c.moveTo(x, 0); c.lineTo(x + 5, -8); c.moveTo(x, 0); c.lineTo(x + 5, 7); }
      c.stroke();
      // the little notch in the vane
      c.strokeStyle = '#fff7e8'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -7); c.lineTo(7, -1); c.stroke();
      c.restore();
      shade(c, vane, 3);
      edge(c, vane, 2.5);
      c.strokeStyle = '#7b61c9'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-27, 1.5); c.quadraticCurveTo(0, -1, 22, -2); c.stroke();
      streak(c, -12, -4, -2, -6.5, 1.6, 0.7);
      break;
    }
    case 'water': {
      const w = p.w ?? 240;
      const wave = (x: number) => -66 + Math.sin(x / 18 + t * 3) * 3;
      // the water (gradient cached per width)
      c.fillStyle = cached(c, 'water', () => {
        const g = c.createLinearGradient(0, -70, 0, 70);
        g.addColorStop(0, 'rgba(76,201,240,.6)');
        g.addColorStop(1, 'rgba(0,119,182,.75)');
        return g;
      });
      c.beginPath();
      c.moveTo(-w / 2, wave(-w / 2));
      for (let x = -w / 2 + 10; x <= w / 2; x += 10) c.lineTo(x, wave(x));
      c.lineTo(w / 2, 70); c.lineTo(-w / 2, 70); c.closePath();
      c.fill();
      // the deep part: one solid darker band at the bottom
      c.fillStyle = 'rgba(0,90,150,.22)';
      c.fillRect(-w / 2, 44, w, 26);
      // light ripples drifting under the surface
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2.5;
      c.beginPath();
      for (let i = 0; i < Math.max(2, Math.floor(w / 70)); i++) {
        const x = -w / 2 + 20 + ((i * 67 + t * 12) % (w - 50)), y = -42 + ((i * 29) % 60);
        c.moveTo(x, y); c.quadraticCurveTo(x + 8, y - 3, x + 16, y);
      }
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-w / 2, wave(-w / 2));
      for (let x = -w / 2 + 10; x <= w / 2; x += 10) c.lineTo(x, wave(x));
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,.4)';
      for (let i = 0; i < 4; i++) { const bx = -w / 2 + ((i * 73 + t * 20) % w), by = 50 - ((t * 30 + i * 37) % 110); circle(c, bx, by, 3); c.fill(); }
      // glass tank walls with a lit inner edge
      c.strokeStyle = INK; c.lineWidth = 5;
      c.beginPath(); c.moveTo(-w / 2, -76); c.lineTo(-w / 2, 70); c.lineTo(w / 2, 70); c.lineTo(w / 2, -76); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-w / 2 + 5, -70); c.lineTo(-w / 2 + 5, 20); c.stroke();
      for (const x of [-w / 2, w / 2]) { rr(c, x - 5, -80, 10, 7, 3); fillStroke(c, '#c0c4d8', 2.5); }
      break;
    }
    case 'gear':
    case 'motor': {
      const r = p.t === 'motor' ? 40 : p.w ?? 50;
      if (p.t === 'motor') {
        c.save(); c.rotate(-pose.angle); setLight(0, !!p.f);
        const hs = box(-34, -34, 68, 68, 12);
        fillS(c, hs, on ? '#5b5f97' : '#9aa5b1');
        shade(c, hs, 5); edge(c, hs);
        for (const [x, y] of [[-27, -27], [27, -27], [-27, 27], [27, 27]]) rivet(c, x, y, 2.4);
        c.restore();
        setLight(pose.angle, !!p.f);
      }
      drawGearWheel(c, r, p.t === 'motor' ? '#ffd166' : '#f2c14e');
      if (p.t === 'gear') {
        solid(c, box(r * 0.4, -6, r - r * 0.4 + 38, 12, 6), '#ef476f', 2.5, 3);
        rivet(c, r + 30, 0, 2.2);
      }
      screw(c, 0, 0, 7, '#5b5f97');
      if (p.t === 'motor') { c.rotate(-pose.angle); circle(c, 24, -24, 5); fillStroke(c, on ? '#06d6a0' : '#ef476f', 2); }
      break;
    }
    case 'wheel': {
      const r = p.w ?? 40;
      // rubber tyre, wooden disc, spokes that spin and a little crank knob
      const tyre = disc(0, 0, r + 3);
      fillS(c, tyre, '#3d405b');
      c.save(); clipS(c, tyre);
      c.strokeStyle = '#555a7a'; c.lineWidth = 3;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2)); c.lineTo(Math.cos(a) * (r + 4), Math.sin(a) * (r + 4)); c.stroke(); }
      c.restore();
      edge(c, tyre);
      const wd = disc(0, 0, r - 4);
      fillS(c, wd, '#ffd166');
      c.strokeStyle = '#d68c45'; c.lineWidth = Math.max(3, r / 9);
      c.beginPath();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * (r - 7), Math.sin(a) * (r - 7)); }
      c.stroke();
      shade(c, tyre, 5);
      edge(c, wd, 2.5);
      circle(c, r * 0.62, 0, Math.max(4, r * 0.14)); fillStroke(c, '#ef476f', 2.5);
      screw(c, 0, 0, 8, '#5b5f97');
      glint(c, 0, 0, r * 0.62, r * 0.22, r * 0.09, 0.5);
      break;
    }
    case 'barmagnet': {
      const L = box(-32, -11, 32, 22, 6), Rt = box(0, -11, 32, 22, 6);
      const all = box(-32, -11, 64, 22, 6);
      fillS(c, L, '#ef476f'); fillS(c, Rt, '#3a86ff');
      shade(c, all, 4);
      edge(c, L); edge(c, Rt);
      c.fillStyle = '#fff'; c.font = 'bold 15px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(p.f ? 'N' : 'S', -16, 1); c.fillText(p.f ? 'S' : 'N', 16, 1);
      streak(c, -25, -litY() * 6.5, -12, -litY() * 6.5, 2, 0.5);
      break;
    }
    case 'flashlight': {
      const bodyS = box(-28, -12, 40, 24, 8);
      fillS(c, bodyS, '#3d405b');
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2;
      c.beginPath(); for (const x of [-24, -20]) { c.moveTo(x, -8); c.lineTo(x, 8); } c.stroke();
      shade(c, bodyS, 4); edge(c, bodyS);
      const head = poly(12, -12, 28, -16, 28, 16, 12, 12);
      solid(c, head, '#a9b4c4', 3, 3);
      rr(c, -14, -6, 10, 12, 3); fillStroke(c, on ? '#06d6a0' : '#ef476f', 2);
      c.fillStyle = on ? '#fff3b0' : '#cbd5e1'; c.fillRect(25, -13, 4, 26);
      streak(c, -22, -7, 6, -7, 2, 0.35);
      break;
    }
    case 'mirror': {
      solid(c, box(-50, 2, 100, 7, 3), '#8d99ae', 2.5, 2);
      const gl = box(-50, -4, 100, 8, 3);
      fillS(c, gl, '#dff3fd');
      c.save(); clipS(c, gl); c.fillStyle = '#fff';
      for (const x of [-30, 10]) { c.beginPath(); c.moveTo(x, -5); c.lineTo(x + 9, -5); c.lineTo(x + 3, 5); c.lineTo(x - 6, 5); c.closePath(); c.fill(); }
      c.restore();
      edge(c, gl, 2.5);
      break;
    }
    case 'solar': {
      const lit = inst?.s.lit;
      const ps = box(-36, -10, 72, 20, 4);
      fillS(c, ps, lit ? '#4cc9f0' : '#1d3557');
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.beginPath();
      for (let x = -24; x < 36; x += 12) { c.moveTo(x, -10); c.lineTo(x, 10); }
      c.moveTo(-36, 0); c.lineTo(36, 0); c.stroke();
      shade(c, ps, 3); edge(c, ps);
      streak(c, -31, -6, -20, -6, 2, 0.55);
      if (lit) { c.fillStyle = '#ffd60a'; star(c, 0, -20, 8, 3.5, 5); fillStroke(c, '#ffd60a', 2); }
      break;
    }
    case 'generator': {
      // the box stays still while the rotor (drawn in the body's frame) turns
      const gen = !!inst?.s.gen;
      c.save(); c.rotate(-pose.angle); setLight(0, !!p.f);
      if (gen && inst && !renderPrefs.lite) {
        c.fillStyle = glow(c, 0, 30, 6, 58, '255,214,10', 0.55); circle(c, 0, 30, 58); c.fill();
      }
      rr(c, -28, 46, 12, 8, 2); fillStroke(c, '#3d405b', 2.5);
      rr(c, 16, 46, 12, 8, 2); fillStroke(c, '#3d405b', 2.5);
      const hs = box(-36, 8, 72, 42, 9);
      fillS(c, hs, gen ? '#ff9f1c' : '#5b5f97');
      c.strokeStyle = 'rgba(45,35,71,.4)'; c.lineWidth = 2.5;
      c.beginPath(); for (const y of [22, 30, 38]) { c.moveTo(4, y); c.lineTo(28, y); } c.stroke();
      shade(c, hs, 5); edge(c, hs);
      for (const x of [-30, 30]) rivet(c, x, 14, 2);
      // stand holding the axle
      solid(c, poly(-10, 10, 0, -2, 10, 10), '#8d99ae', 2.5, 2);
      bolt(c, -17, 30, 10, gen ? '#ffe066' : '#c0c4d8');
      c.restore();
      setLight(pose.angle, !!p.f);
      // rotor: tyre, disc, spokes and a crank knob
      // a toothed rim, like the gears it meshes with
      const tyre = gearShape(26);
      fillS(c, tyre, '#8d99ae');
      fillS(c, disc(0, 0, 21), '#4cc9f0');
      c.strokeStyle = '#1d6fa5'; c.lineWidth = 3.5;
      c.beginPath();
      for (let i = 0; i < 4; i++) { const a0 = (i / 4) * TAU; c.moveTo(Math.cos(a0) * 6, Math.sin(a0) * 6); c.lineTo(Math.cos(a0) * 17, Math.sin(a0) * 17); }
      c.stroke();
      shade(c, tyre, 4);
      edge(c, tyre); edge(c, disc(0, 0, 21), 2.5);
      circle(c, 15, 0, 4.5); fillStroke(c, '#ef476f', 2.5);
      screw(c, 0, 0, 6, '#5b5f97');
      glint(c, 0, 0, 15, 5, 2.2, 0.6);
      break;
    }
    case 'windmill': {
      // mast and base stay put; the blades turn with the hub
      c.save(); c.rotate(-pose.angle); setLight(0, !!p.f);
      const mast = poly(-6, 4, 6, 4, 13, 112, -13, 112);
      fillS(c, mast, '#f4f1de');
      c.strokeStyle = '#d68c45'; c.lineWidth = 2;
      c.beginPath(); for (const y of [36, 66, 96]) { c.moveTo(-5 - y * 0.06, y); c.lineTo(5 + y * 0.06, y); } c.stroke();
      shade(c, mast, 4); edge(c, mast);
      solid(c, box(-24, 110, 48, 10, 4), '#8d99ae', 2.5, 2.5);
      c.restore();
      setLight(pose.angle, !!p.f);
      for (let i = 0; i < 4; i++) {
        c.save(); c.rotate((i * Math.PI) / 2);
        const blade: Shape = (k) => { k.moveTo(-3, -10); k.lineTo(-11, -54); k.quadraticCurveTo(0, -60, 11, -54); k.lineTo(3, -10); k.closePath(); };
        fillS(c, blade, i % 2 ? '#ef476f' : '#ffd166');
        c.strokeStyle = 'rgba(45,35,71,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -52); c.moveTo(-8, -40); c.lineTo(8, -40); c.moveTo(-6, -27); c.lineTo(6, -27); c.stroke();
        edge(c, blade, 2.5);
        c.restore();
      }
      solid(c, disc(0, 0, 16), '#06d6a0', 2.5, 3);
      screw(c, 0, 0, 6, '#5b5f97');
      break;
    }
    case 'switch': {
      const closed = !!inst?.s.closed;
      const live = !!inst?.s.power;
      solid(c, box(-32, 2, 64, 12, 4), '#5b5f97', 3, 3);
      // two contacts: the lever touches the right one when the switch is closed
      solid(c, box(-26, -6, 10, 9, 2), '#ffb703', 2.5, 2);
      solid(c, box(16, -6, 10, 9, 2), '#ffb703', 2.5, 2);
      c.save();
      c.translate(-21, -4);
      c.rotate(closed ? 0.12 : -0.85);
      rr(c, 0, -4, 44, 8, 4); fillStroke(c, '#d5dce6', 2.5);
      streak(c, 6, -1.5, 34, -1.5, 1.5, 0.8);
      circle(c, 44, 0, 6.5); fillStroke(c, closed ? '#06d6a0' : '#ef476f', 2.5);
      circle(c, 42, -2, 2); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
      c.restore();
      screw(c, -21, -4, 4, '#3d405b');
      if (closed && live) { c.fillStyle = '#ffd60a'; star(c, 22, -16, 7, 3, 4); fillStroke(c, '#ffd60a', 2); }
      break;
    }
    case 'battery': {
      const all = box(-30, -15, 60, 30, 6);
      fillS(c, box(-30, -15, 44, 30, 6), '#3d405b');
      fillS(c, box(10, -15, 20, 30, 5), '#ff9f1c');
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(11, -15); c.lineTo(11, 15); c.stroke();
      shade(c, all, 4);
      edge(c, all);
      solid(c, box(29, -6, 6, 12, 2), '#c0c4d8', 2.5, 1.5);
      bolt(c, -8, 0, 9, '#ffd60a');
      c.fillStyle = '#fff'; c.font = 'bold 13px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('+', 20, 1); c.fillText('−', -23, 0);
      streak(c, -24, -10, -12, -10, 2, 0.4);
      break;
    }
    case 'bell': drawBell(c, t, inst); break;
    case 'bucket': drawBucket(c, inst); break;
    case 'tap': drawTap(c, on, t); break;
    case 'pipe': drawPipe(c, p, pose.angle); break;
    case 'plant': drawPlant(c, t, inst); break;
    case 'cannon': drawCannon(c, p, pose.angle, t, inst); break;
    case 'pin': drawPin(c); break;
    case 'zone': drawZone(c, p, t, inst); break;
    case 'spring': drawSpring(c, inst); break;
    case 'lens': drawLens(c); break;
    case 'ice': drawIce(c, p.w ?? 200); break;
    case 'mat': drawMat(c, p.w ?? 160, inst); break;
    case 'halfpipe': drawHalfpipe(c); break;
    case 'funnel': drawFunnel(c); break;
    case 'pendulum': drawPendulum(c, 0, 0, 0, p.w ?? 180); break;
    case 'puppy': drawPuppy(c, p, t, inst); break;
    case 'bone': drawBone(c); break;
    case 'hamster': drawHamster(c, p, pose.angle, t, inst); break;
    case 'bird': drawBird(c, p, t, inst); break;
    case 'spark': {
      const pulse = 1 + Math.sin(t * 5 + p.x) * 0.08;
      c.fillStyle = renderPrefs.lite ? 'rgba(255,235,120,.45)' : glow(c, 0, 0, 2, 30, '255,235,120', 0.9);
      circle(c, 0, 0, renderPrefs.lite ? 18 : 30);
      c.fill();
      c.scale(pulse, pulse);
      c.rotate(t * 0.8);
      const st: Shape = (k) => { for (let i = 0; i < 10; i++) { const rad = i % 2 ? 8 : 16, a = (i * Math.PI) / 5 - Math.PI / 2; if (i) k.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); else k.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); } k.closePath(); };
      setLight(pose.angle + t * 0.8, !!p.f);
      solid(c, st, '#ffd60a', 2.5, 3);
      glint(c, 0, 0, 6, 2.6, 1.6, 0.85);
      break;
    }
  }
  c.restore();
}

/** a highlight drawn at a fixed spot for parts that stay upright */
function shineAt(c: C, x: number, y: number, rx: number, ry: number, a: number) { shine(c, x, y, rx, ry, a); }

/** A brass gear with soft teeth, a recessed web and a hub (rotates with the frame). */
/** the outline of a toothed wheel of pitch radius r (teeth stick out to r + 6) */
function gearShape(r: number): Shape {
  const teeth = Math.max(8, Math.round(r / 6));
  return (k) => {
    const st = TAU / teeth, root = r - 1, tip = r + 6;
    for (let i = 0; i < teeth; i++) {
      const a = i * st;
      const pts = [a - st * 0.27, root, a - st * 0.13, tip, a + st * 0.13, tip, a + st * 0.27, root];
      for (let j = 0; j < 8; j += 2) {
        const x = Math.cos(pts[j]) * pts[j + 1], y = Math.sin(pts[j]) * pts[j + 1];
        if (i === 0 && j === 0) k.moveTo(x, y); else k.lineTo(x, y);
      }
    }
    k.closePath();
  };
}

function drawGearWheel(c: C, r: number, fill: string) {
  const gs = gearShape(r);
  fillS(c, gs, fill);
  // the web: an orange disc with a ring of rivets around the hub
  const web = disc(0, 0, r * 0.58);
  fillS(c, web, '#f4a261');
  c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); web(c); c.stroke();
  if (r >= 34) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; rivet(c, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, 1.9); }
  shade(c, gs, 5);
  edge(c, gs);
  glint(c, 0, 0, r * 0.85, r * 0.2, r * 0.07, 0.6);
}

/** frame, coil springs and a padded mat (`sq` squashes the springs) */
function drawTrampoline(c: C, sq: number, frame: string, mat: string, pad: string, decorate?: (top: number) => void) {
  // legs and frame
  solid(c, poly(-44, 10, -36, 10, -40, 20, -48, 20), frame, 2.5, 2);
  solid(c, poly(36, 10, 44, 10, 48, 20, 40, 20), frame, 2.5, 2);
  solid(c, box(-50, 0, 100, 13, 6), frame, 3, 3);
  const top = -10 + sq * 6;
  // springs: ink first, then steel, then a light core
  for (const sx of [-30, 0, 30]) {
    c.beginPath();
    c.moveTo(sx, 8);
    for (let i = 1; i <= 4; i++) c.lineTo(sx + (i % 2 ? 6 : -6), 8 + ((top - 8) * i) / 4);
    c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#d5dce6'; c.stroke();
  }
  const ms = box(-48, top - 7, 96, 12, 6);
  fillS(c, ms, mat);
  // padded ends
  c.save(); clipS(c, ms);
  c.fillStyle = pad; c.fillRect(-48, top - 7, 13, 12); c.fillRect(35, top - 7, 13, 12);
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-35, top - 7); c.lineTo(-35, top + 5); c.moveTo(35, top - 7); c.lineTo(35, top + 5); c.stroke();
  c.restore();
  decorate?.(top);
  shade(c, ms, 3);
  edge(c, ms);
  streak(c, -30, top - 3.5, -6, top - 3.5, 2, 0.6);
}

/** a cartoon lightning bolt centred on (x, y) */
export function bolt(c: C, x: number, y: number, s: number, fill: string, lw = 2.5) {
  c.beginPath();
  c.moveTo(x + s * 0.25, y - s); c.lineTo(x - s * 0.55, y + s * 0.12); c.lineTo(x - s * 0.02, y + s * 0.12);
  c.lineTo(x - s * 0.3, y + s); c.lineTo(x + s * 0.6, y - s * 0.2); c.lineTo(x + s * 0.05, y - s * 0.2); c.closePath();
  fillStroke(c, fill, lw);
}

export function star(c: C, x: number, y: number, R: number, r: number, n: number) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r : R;
    const a = (i * Math.PI) / n - Math.PI / 2;
    c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  c.closePath();
}


const RAINBOW = ['#ef476f', '#ff9f1c', '#ffd60a', '#06d6a0', '#4cc9f0', '#8e7dff'];
function rainbow(c: C, x0: number, y0: number, x1: number, y1: number) {
  return cached(c, `rainbow${x0},${y0},${x1},${y1}`, () => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    RAINBOW.forEach((col, i) => g.addColorStop(i / (RAINBOW.length - 1), col));
    return g;
  });
}

/** Returns false when the variant is unknown, so the classic art is drawn instead. */
function drawSkin(c: C, p: Placement, skin: string, pose: Pose, t: number, inst?: PartInstance): boolean {
  switch (`${p.t}:${skin}`) {
    case 'ball:soccer': {
      roundBall(c, 22, '#fdfdfd', () => {
        c.fillStyle = INK;
        const pent = (x: number, y: number, r: number, rot: number) => {
          c.beginPath();
          for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * TAU; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
          c.closePath(); c.fill();
        };
        pent(0, 0, 7.5, -Math.PI / 2);
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU; pent(Math.cos(a) * 20, Math.sin(a) * 20, 7, a + Math.PI / 2); }
        c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath();
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i / 5) * TAU; c.moveTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5); c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); }
        c.stroke();
      }, 0.6);
      return true;
    }
    case 'ball:basket': {
      roundBall(c, 22, '#f2811d', () => {
        c.strokeStyle = INK; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.moveTo(0, -22); c.lineTo(0, 22); c.stroke();
        c.beginPath(); c.arc(-30, 0, 22, -1, 1); c.stroke();
        c.beginPath(); c.arc(30, 0, 22, Math.PI - 1, Math.PI + 1); c.stroke();
      }, 0.45);
      return true;
    }
    case 'ball:tennis': {
      roundBall(c, 22, '#d4ec2a', () => {
        c.strokeStyle = '#fff'; c.lineWidth = 3.5;
        c.beginPath(); c.arc(-26, 0, 18, -1.2, 1.2); c.stroke();
        c.beginPath(); c.arc(26, 0, 18, Math.PI - 1.2, Math.PI + 1.2); c.stroke();
      }, 0.35);
      return true;
    }
    case 'ball:planet': {
      roundBall(c, 22, '#3a8fd9', () => {
        c.fillStyle = '#5cc46a';
        c.beginPath(); c.ellipse(-8, -6, 9, 6, 0.5, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(10, 9, 8, 5, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(9, -13, 4, 3, 0, 0, TAU); c.fill();
      }, 0.5);
      return true;
    }
    case 'steelball:gold': {
      const s = disc(0, 0, 20);
      fillS(c, s, '#ffd23f');
      c.save(); clipS(c, s); c.rotate(-pose.angle * (p.f ? -1 : 1)); c.fillStyle = '#e6a817'; c.beginPath(); c.ellipse(0, 12, 26, 13, 0, 0, TAU); c.fill(); c.restore();
      shade(c, s, 7, 'rgba(120,60,0,.3)');
      edge(c, s);
      glint(c, 0, 0, 10, 6, 3.4, 0.95);
      // a twinkle
      const tw = 0.5 + 0.5 * Math.sin(t * 4 + p.x);
      c.save(); c.rotate(-pose.angle); c.globalAlpha = tw; c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(9, -14); c.lineTo(11, -9); c.lineTo(16, -7); c.lineTo(11, -5); c.lineTo(9, 0); c.lineTo(7, -5); c.lineTo(2, -7); c.lineTo(7, -9); c.closePath(); c.fill();
      c.restore();
      return true;
    }
    case 'steelball:marble': {
      const s = disc(0, 0, 20);
      fillS(c, s, '#b6e6f3');
      c.save(); clipS(c, s);
      c.strokeStyle = '#ef476f'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-14, 8); c.bezierCurveTo(-6, -8, 4, 12, 14, -6); c.stroke();
      c.strokeStyle = '#ffd60a'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-12, -6); c.bezierCurveTo(-2, 4, 6, -10, 12, 6); c.stroke();
      c.restore();
      shade(c, s, 6, 'rgba(29,90,140,.25)');
      edge(c, s);
      glint(c, 0, 0, 10, 6, 3.4, 0.95);
      return true;
    }
    case 'balloon:dots':
    case 'balloon:rainbow': {
      c.rotate(-pose.angle);
      setLight(0, !!p.f);
      balloonString(c, t, p);
      const fill = skin === 'rainbow' ? rainbow(c, -25, -30, 25, 26) : '#4cc9f0';
      fillS(c, balloonShape, fill);
      if (skin === 'dots') {
        c.save(); clipS(c, balloonShape); c.fillStyle = '#fff';
        for (const [x, y] of [[-12, -14], [8, -18], [14, 2], [-4, 4], [-16, 10], [6, 18], [-2, -28]]) { circle(c, x, y, 4); c.fill(); }
        c.restore();
      }
      shade(c, balloonShape, 7);
      edge(c, balloonShape);
      balloonKnot(c, skin === 'rainbow' ? '#8e7dff' : '#4cc9f0');
      shine(c, -10, -14, 5, 9, 0.75);
      return true;
    }
    case 'crate:chest': {
      const all: Shape = (k) => { k.moveTo(-28, 28); k.lineTo(-28, -16); k.quadraticCurveTo(0, -36, 28, -16); k.lineTo(28, 28); k.closePath(); };
      fillS(c, all, '#a0522d');
      // lid
      c.beginPath(); c.moveTo(-28, -8); c.lineTo(-28, -16); c.quadraticCurveTo(0, -36, 28, -16); c.lineTo(28, -8); c.closePath(); fillStroke(c, '#c0703a', 2.5);
      c.save(); clipS(c, all);
      woodGrain(c, -28, 28, -4, 26, 2, 'rgba(60,25,10,.4)');
      c.fillStyle = '#ffd23f';
      for (const x of [-20, 15]) { c.fillRect(x, -30, 5, 60); }
      c.restore();
      rr(c, -28, -10, 56, 6, 2); fillStroke(c, '#ffd23f', 2);
      rr(c, -6, -8, 12, 12, 3); fillStroke(c, '#ffd23f', 2);
      circle(c, 0, -1, 2); c.fillStyle = INK; c.fill();
      shade(c, all, 5);
      edge(c, all);
      streak(c, -22, -17, -12, -22, 2.2, 0.55);
      return true;
    }
    case 'crate:gift': {
      const s = box(-28, -28, 56, 56, 5);
      fillS(c, s, '#ef476f');
      c.fillStyle = '#ffd60a';
      c.fillRect(-5, -28, 10, 56); c.fillRect(-28, -5, 56, 10);
      c.strokeStyle = 'rgba(45,35,71,.35)'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-5, -28); c.lineTo(-5, 28); c.moveTo(5, -28); c.lineTo(5, 28); c.moveTo(-28, -5); c.lineTo(28, -5); c.moveTo(-28, 5); c.lineTo(28, 5); c.stroke();
      shade(c, s, 5);
      edge(c, s);
      c.beginPath(); c.moveTo(0, -28); c.bezierCurveTo(-18, -44, -24, -26, 0, -28); c.moveTo(0, -28); c.bezierCurveTo(18, -44, 24, -26, 0, -28);
      fillStroke(c, '#ffd60a', 2.5);
      streak(c, litX() * 22, litY() * 14, litX() * 22, litY() * 21, 2.2, 0.55);
      return true;
    }
    case 'domino:candy':
    case 'domino:night': {
      const cols = ['#ff6fae', '#4cc9f0', '#06d6a0', '#ffd60a', '#8e7dff'];
      const body = skin === 'night' ? '#2d2347' : cols[((inst?.id ?? 0) + Math.round(p.x / 10)) % cols.length];
      const s = box(-7, -35, 14, 70, 4);
      fillS(c, s, body);
      c.fillStyle = skin === 'night' ? '#fdf6e3' : '#fff';
      c.fillRect(-5, -1, 10, 2);
      for (const y of [-24, -12, 12, 24]) { circle(c, 0, y, 2.4); c.fill(); }
      shade(c, s, 3, skin === 'night' ? 'rgba(0,0,0,.35)' : SHADE);
      edge(c, s, 2.5);
      streak(c, litX() * 3.6, litY() * 30, litX() * 3.6, litY() * 18, 1.6, skin === 'night' ? 0.4 : 0.6);
      return true;
    }
    case 'plank:metal':
    case 'plank:rainbow': {
      const w = p.w ?? 200;
      const s = box(-w / 2, -9, w, 18, 6);
      fillS(c, s, skin === 'rainbow' ? rainbow(c, -w / 2, 0, w / 2, 0) : '#c3ccd8');
      if (skin === 'metal') {
        c.save(); clipS(c, s);
        c.fillStyle = 'rgba(255,255,255,.35)';
        for (let x = -w / 2 + 30; x < w / 2; x += 90) { c.beginPath(); c.moveTo(x, -9); c.lineTo(x + 14, -9); c.lineTo(x + 4, 9); c.lineTo(x - 10, 9); c.closePath(); c.fill(); }
        c.restore();
        for (let x = -w / 2 + 10; x <= w / 2 - 10; x += Math.max(30, (w - 20) / Math.max(1, Math.round((w - 20) / 40)))) rivet(c, x, 0, 2.4);
      }
      shade(c, s, 4);
      edge(c, s);
      const y = -litY() * 5.5;
      streak(c, -w / 2 + 9, y, -w / 2 + 9 + w * 0.35, y, 2, 0.55);
      return true;
    }
    case 'trampoline:pink':
    case 'trampoline:jungle': {
      const [base, top, pad] = skin === 'pink' ? ['#c9184a', '#ff8fab', '#ffe5ec'] : ['#386641', '#a7c957', '#f2e8cf'];
      const sq = inst?.s.squash ?? 0;
      drawTrampoline(c, sq, base, top, pad, skin === 'jungle' ? (y0) => {
        c.fillStyle = '#386641';
        for (const x of [-22, -6, 10, 24]) { c.beginPath(); c.ellipse(x, y0 - 1, 5, 2.5, 0.4, 0, TAU); c.fill(); }
      } : undefined);
      return true;
    }
  }
  return false;
}

/** The seesaw has two pieces with different frames: fulcrum (fixed) + beam (rotating). */
export function drawSeesaw(c: C, p: Placement, beamAngle: number, beamPos?: { x: number; y: number }) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.translate(p.x, p.y);
  setLight(0);
  // a rounded A-frame with a foot
  const ful: Shape = (k) => { k.moveTo(-5, 2); k.lineTo(5, 2); k.lineTo(29, 50); k.lineTo(-29, 50); k.closePath(); };
  solid(c, ful, '#8e7dff', 3, 5);
  solid(c, box(-36, 48, 72, 8, 4), '#5b5f97', 2.5, 2.5);
  streak(c, -5, 12, -17, 38, 2.2, 0.5);
  c.restore();
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.translate(beamPos?.x ?? p.x, beamPos?.y ?? p.y);
  c.rotate(beamAngle);
  setLight(beamAngle);
  woodBoard(c, 240, 16, '#ecb878', 3);
  for (const x of [-116, 116]) { solid(c, box(x - 4.5, -22, 9, 16, 3), '#ef476f', 2.5, 2); }
  screw(c, 0, 0, 6.5, '#ffd166');
  c.restore();
}

export const deg = (d: number | undefined) => (d ?? 0) * DEG;

/** Rope or pulley, drawn from their anchors to whatever hangs from them. */
export function drawTie(c: C, p: Placement, ends: { x: number; y: number }[], t: number, cut = false) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  setLight(0);
  const line = (ax: number, ay: number, bx: number, by: number) => {
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
    ropeStroke(c);
  };
  const hook = (x: number, y: number) => {
    c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x, y + 4); c.arc(x + 4, y + 4, 4, Math.PI, 0.2, true);
    c.strokeStyle = INK; c.lineWidth = 5.5; c.stroke();
    c.strokeStyle = '#c0c8d4'; c.lineWidth = 2.5; c.stroke();
  };
  if (p.t === 'rope') {
    if (!cut) line(p.x, p.y, ends[0].x, ends[0].y);
    // nail
    circle(c, p.x, p.y, 6.5); fillStroke(c, '#c0c8d4', 2.5);
    shade(c, disc(p.x, p.y, 6.5), 2.5);
    circle(c, p.x - 2, p.y - 2, 1.8); c.fillStyle = '#fff'; c.fill();
    if (!cut) hook(ends[0].x, ends[0].y);
  } else {
    ends.forEach((e, i) => { line(p.x + (i ? 26 : -26), p.y, e.x, e.y); hook(e.x, e.y); });
    c.beginPath(); c.moveTo(p.x - 26, p.y); c.arc(p.x, p.y, 26, Math.PI, 0); ropeStroke(c);
    // ceiling bracket and arm (behind the wheel)
    c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - 34);
    c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#a9b4c4'; c.lineWidth = 3; c.stroke();
    solid(c, box(p.x - 17, p.y - 41, 34, 9, 3.5), '#8d99ae', 2.5, 2.5);
    rivet(c, p.x - 11, p.y - 36.5, 1.8); rivet(c, p.x + 11, p.y - 36.5, 1.8);
    // grooved wheel
    const wh = disc(p.x, p.y, 24);
    fillS(c, wh, '#ffd166');
    circle(c, p.x, p.y, 17); c.lineWidth = 2; c.strokeStyle = 'rgba(184,116,26,.8)'; c.stroke();
    c.save(); c.translate(p.x, p.y); c.strokeStyle = '#c98a2b'; c.lineWidth = 3.5;
    c.beginPath();
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + Math.PI / 6; c.moveTo(-Math.cos(a) * 15, -Math.sin(a) * 15); c.lineTo(Math.cos(a) * 15, Math.sin(a) * 15); }
    c.stroke();
    c.restore();
    shade(c, wh, 4);
    edge(c, wh);
    glint(c, p.x, p.y, 20, 5, 2, 0.65);
    screw(c, p.x, p.y, 6, '#5b5f97');
  }
  void t;
  c.restore();
}

/** a twisted rope along the current path: ink edge, hemp core, twist marks */
function ropeStroke(c: C) {
  c.strokeStyle = INK; c.lineWidth = 6; c.stroke();
  c.strokeStyle = '#ddb07a'; c.lineWidth = 3.2; c.stroke();
  c.strokeStyle = '#a8743c'; c.lineWidth = 3.2; c.setLineDash([2, 4]); c.stroke();
  c.setLineDash([]);
}

type Wheel = { x: number; y: number; r: number };
type Pt = { x: number; y: number };

/** A belt: a rubber band wrapped around two pulleys, with dashes that travel as it runs. */
export function drawBelt(c: C, a: Wheel, b: Wheel, travel: number, hubs: [boolean, boolean] = [false, false], loose = false) {
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  setLight(0);
  const A = { ...a, r: a.r + 4 }, B = { ...b, r: b.r + 4 };
  // little pulleys on parts that don't show one (conveyor roller, fan hub)
  [A, B].forEach((w, i) => {
    if (!hubs[i]) return;
    const s = disc(w.x, w.y, w.r - 3);
    fillS(c, s, '#d5dce6');
    c.save(); c.translate(w.x, w.y); c.rotate(travel / Math.max(4, w.r)); c.strokeStyle = '#5b5f97'; c.lineWidth = 2.5;
    c.beginPath();
    for (let k = 0; k < 3; k++) { const ang = (k * Math.PI) / 3; c.moveTo(-Math.cos(ang) * (w.r - 6), -Math.sin(ang) * (w.r - 6)); c.lineTo(Math.cos(ang) * (w.r - 6), Math.sin(ang) * (w.r - 6)); }
    c.stroke();
    c.restore();
    shade(c, s, 3);
    edge(c, s, 2.5);
  });
  const { th, phi } = beltPath(A, B);
  const path = () => {
    c.beginPath();
    c.arc(A.x, A.y, A.r, th + phi, th - phi + Math.PI * 2);
    c.arc(B.x, B.y, B.r, th - phi, th + phi);
    c.closePath();
  };
  if (loose) c.globalAlpha = 0.45;
  path(); c.strokeStyle = INK; c.lineWidth = 10; c.stroke();
  c.strokeStyle = '#7a4e2d'; c.lineWidth = 5.5; c.stroke();
  // the dashes follow the belt the way the first wheel turns it
  c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.setLineDash([9, 11]); c.lineDashOffset = -travel; c.stroke();
  c.setLineDash([]);
  c.restore();
}

function ropeLine(c: C, pts: Pt[]) {
  if (pts.length < 2) return;
  c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
  ropeStroke(c);
}
function knot(c: C, q: Pt) {
  circle(c, q.x, q.y, 5.5); fillStroke(c, '#ddb07a', 2.5);
  c.strokeStyle = '#a8743c'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(q.x - 3, q.y - 2.5); c.lineTo(q.x + 2.5, q.y + 3); c.stroke();
}

/**
 * A tied cord: straight spans between its ends, or over the top of a wheel
 * (`over`: wheel centre and the rim points where each side leaves it).
 */
export function drawCord(c: C, a: Pt, b: Pt, over?: { x: number; y: number; r: number; rim: Pt[] }, loose = false) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (loose) c.globalAlpha = 0.45;
  if (over) {
    const [r0, r1] = over.rim;
    const pts: Pt[] = [a, r0];
    // over the top of the wheel, from one rim point to the other
    const a0 = Math.atan2(r0.y - over.y, r0.x - over.x), a1 = Math.atan2(r1.y - over.y, r1.x - over.x);
    const ccw = r0.x > r1.x;
    let span = ccw ? a0 - a1 : a1 - a0;
    while (span < 0) span += Math.PI * 2;
    const R = over.r + 2;
    for (let i = 1; i < 16; i++) { const t = a0 + (ccw ? -1 : 1) * span * (i / 16); pts.push({ x: over.x + Math.cos(t) * R, y: over.y + Math.sin(t) * R }); }
    pts.push(r1, b);
    ropeLine(c, pts);
  } else ropeLine(c, [a, b]);
  knot(c, a); knot(c, b);
  c.restore();
}

function plug(c: C, q: Pt, toward: Pt, live: boolean) {
  const ang = Math.atan2(toward.y - q.y, toward.x - q.x);
  c.save();
  c.translate(q.x, q.y); c.rotate(ang);
  // plugged in: a round socket on the part and the plug pushed into it, prongs out of sight
  // (visible prongs read as "unplugged" to players)
  circle(c, 0, 0, 9); c.fillStyle = '#f4efe6'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  circle(c, 0, 0, 5.5); c.fillStyle = '#3b3352'; c.fill();
  rr(c, -1, -6, 15, 12, 4); fillStroke(c, live ? '#ffd60a' : '#ef476f', 2.5);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(3, -3.5, 8, 2);
  c.restore();
}

/**
 * An electric cable: a thick rounded wire with a plug at each end. While current flows,
 * it glows and little sparks travel along it (from the source side, `flow` 1 = a → b).
 */
export function drawCable(c: C, a: Pt, b: Pt, t: number, live = false, flow = 1, loose = false) {
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (loose) c.globalAlpha = 0.45;
  const pts = cableCurve(a, b);
  c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
  if (live) { c.strokeStyle = 'rgba(255,214,10,.45)'; c.lineWidth = 16; c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = 9; c.stroke();
  c.strokeStyle = live ? '#ff9f1c' : '#e63946'; c.lineWidth = 4.5; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.setLineDash([2, 10]); c.stroke(); c.setLineDash([]);
  plug(c, pts[0], pts[2], live);
  plug(c, pts[pts.length - 1], pts[pts.length - 3], live);
  if (live) {
    // sparks run along the wire in the direction the current flows
    c.fillStyle = glow(c, 0, 0, 1, 12, '255,224,102', 0.95);
    for (let s = 0; s < 3; s++) {
      let k = ((t * 0.9 + s / 3) % 1);
      if (flow < 0) k = 1 - k;
      const f = k * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), r = f - i;
      const qx = pts[i].x + (pts[i + 1].x - pts[i].x) * r, qy = pts[i].y + (pts[i + 1].y - pts[i].y) * r;
      c.save(); c.translate(qx, qy);
      circle(c, 0, 0, 12); c.fill();
      circle(c, 0, 0, 3); c.fillStyle = '#fff'; c.fill();
      c.restore();
      c.fillStyle = glow(c, 0, 0, 1, 12, '255,224,102', 0.95);
    }
  }
  c.restore();
}

/** Toolbox icons for the links. */
export function drawLinkIcon(c: C, t: 'belt' | 'cord' | 'cable') {
  c.save();
  c.lineJoin = 'round';
  setLight(0);
  if (t === 'cable') {
    drawCable(c, { x: -28, y: -14 }, { x: 28, y: -2 }, 0.15, true);
  } else if (t === 'belt') {
    for (const [x, r] of [[-24, 18], [26, 12]] as const) {
      solid(c, disc(x, 4, r), '#ffd166', 2.5, 3);
      screw(c, x, 4, 4.5, '#5b5f97');
    }
    drawBelt(c, { x: -24, y: 4, r: 18 }, { x: 26, y: 4, r: 12 }, 0);
  } else {
    solid(c, box(-30, -26, 22, 18, 3), '#e3a868', 2.5, 3);
    solid(c, box(10, 8, 22, 18, 3), '#e3a868', 2.5, 3);
    c.lineCap = 'round';
    const pts: Pt[] = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push({ x: -19 + k * 40, y: -17 + k * 34 + Math.sin(k * Math.PI) * 10 }); }
    ropeLine(c, pts);
    knot(c, pts[0]); knot(c, pts[pts.length - 1]);
  }
  c.restore();
}

// ------------------------------------------------------------------ party & garden parts
const WATER_FULL = WATER_DROPS.bucketFull, PLANT_NEED = WATER_DROPS.plantNeed;

const bellShape: Shape = (k) => {
  k.moveTo(-8, -30);
  k.bezierCurveTo(-22, -28, -20, 4, -24, 22);
  k.quadraticCurveTo(-30, 30, -26, 34);
  k.lineTo(26, 34);
  k.quadraticCurveTo(30, 30, 24, 22);
  k.bezierCurveTo(20, 4, 22, -28, 8, -30);
  k.closePath();
};
function drawBell(c: C, t: number, inst?: PartInstance) {
  // the wooden bracket it hangs from
  const br = box(-24, -44, 48, 9, 4);
  fillS(c, br, '#b5653a');
  c.strokeStyle = 'rgba(70,30,10,.4)'; c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(-16, -40); c.quadraticCurveTo(-6, -42, 4, -40); c.moveTo(8, -38); c.lineTo(18, -38.5); c.stroke();
  shade(c, br, 2.5); edge(c, br, 2.5);
  const ring = inst?.s.ring ?? 0;
  const sw = Math.sin((inst?.s.ph ?? 0)) * ring * 0.32;
  c.save();
  c.translate(0, -35);
  c.rotate(sw);
  circle(c, 0, 0, 5); c.lineWidth = 5.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#c0c8d4'; c.stroke();
  c.translate(0, 35);
  setLight(sw);
  // clapper
  c.beginPath(); c.moveTo(0, 20); c.lineTo(Math.sin(sw * 3) * 6, 34); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  solid(c, disc(Math.sin(sw * 3) * 6, 37, 6), '#c99a00', 2.5, 2.5);
  // the bell itself: brass with a lip
  fillS(c, bellShape, '#ffc93c');
  c.save(); clipS(c, bellShape);
  c.fillStyle = '#f0ad1c'; c.fillRect(-32, 24, 64, 12);
  c.strokeStyle = '#b07a00'; c.lineWidth = 2.5;
  c.beginPath(); c.moveTo(-23, 22); c.quadraticCurveTo(0, 27, 23, 22); c.moveTo(-19, -4); c.quadraticCurveTo(0, -1, 19, -4); c.stroke();
  c.restore();
  shade(c, bellShape, 6);
  edge(c, bellShape);
  streak(c, -11, -18, -14, 6, 4, 0.6);
  c.restore();
  // sound lines while it rings
  if (ring > 0.08) {
    c.save();
    c.globalAlpha = Math.min(1, ring * 2);
    c.strokeStyle = '#ff9f1c'; c.lineWidth = 3.5;
    for (const k of [1, 2]) {
      const r = 30 + k * 9 + ((t * 30) % 9);
      for (const sgn of [-1, 1]) { c.beginPath(); c.arc(0, 4, r, sgn > 0 ? -0.5 : Math.PI - 0.5, sgn > 0 ? 0.5 : Math.PI + 0.5); c.stroke(); }
    }
    c.restore();
  }
}

function drawBucket(c: C, inst?: PartInstance) {
  const fill = Math.min(1, (inst?.s.water ?? 0) / WATER_FULL);
  // handle
  c.beginPath(); c.arc(0, -26, 34, Math.PI * 1.08, Math.PI * 1.92); c.lineWidth = 5.5; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 2.5; c.strokeStyle = '#c0c8d4'; c.stroke();
  const pail = poly(-37, -32, 37, -32, 31, 33, -31, 33);
  fillS(c, pail, '#ff9fb8');
  // the water level rising inside (a see-through plastic pail)
  if (fill > 0) {
    c.save(); clipS(c, pail);
    const top = 31 - fill * 60;
    c.fillStyle = 'rgba(76,201,240,.92)'; c.fillRect(-40, top, 80, 70);
    c.strokeStyle = '#e0fbfc'; c.lineWidth = 3; c.beginPath();
    for (let x = -38; x <= 38; x += 4) c.lineTo(x, top + Math.sin(x * 0.35) * 1.5);
    c.stroke();
    c.restore();
  }
  c.strokeStyle = 'rgba(45,35,71,.4)'; c.lineWidth = 3;
  c.beginPath(); for (const y of [-18, 20]) { c.moveTo(-36 + (y + 32) * 0.09, y); c.lineTo(36 - (y + 32) * 0.09, y); } c.stroke();
  shade(c, pail, 6);
  edge(c, pail);
  solid(c, box(-40, -36, 80, 8, 4), '#ffd166', 2.5, 2.5);
  rivet(c, -34, -26, 3); rivet(c, 34, -26, 3);
  streak(c, -25, -12, -21, 14, 4, 0.5);
  if (fill >= 1) { star(c, 0, -2, 11, 5, 5); fillStroke(c, '#ffd60a', 2); }
}

function drawTap(c: C, on: boolean, t: number) {
  const CHROME = '#c8d0dc';
  solid(c, box(-33, -28, 10, 36, 3), '#8d99ae', 2.5, 2.5);
  const spout: Shape = (k) => {
    k.moveTo(-26, -12); k.lineTo(-26, -6); k.arcTo(-26, -2, -20, -2, 4); k.lineTo(12, -2); k.quadraticCurveTo(17, -2, 17, 6);
    k.lineTo(17, 16); k.lineTo(31, 16); k.lineTo(31, 4); k.quadraticCurveTo(32, -18, 12, -18); k.lineTo(-20, -18); k.arcTo(-26, -18, -26, -12, 6); k.closePath();
  };
  solid(c, spout, CHROME, 3, 4);
  solid(c, box(15, 14, 18, 6, 2), '#8d99ae', 2, 2);
  streak(c, -18, -13, 8, -13, 2.6, 0.8);
  // the valve: a little wheel on a stem
  solid(c, box(-4, -27, 8, 10, 2), '#8d99ae', 2, 2);
  c.save(); c.translate(0, -30); c.rotate(on ? t * 0.6 : 0);
  for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 2); rr(c, -3, -13, 6, 11, 3); fillStroke(c, on ? '#4cc9f0' : '#ef476f', 2); c.restore(); }
  circle(c, 0, 0, 5); fillStroke(c, '#fff', 2);
  c.restore();
  if (on) { // a drop forming at the spout
    const k = (t * 3) % 1;
    c.beginPath(); c.ellipse(24, 21 + k * 3, 3 + k, 3 + k * 1.5, 0, 0, 7); c.fillStyle = '#4cc9f0'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke();
  }
}

function drawPipe(c: C, p: Placement, angle: number) {
  const w = p.w ?? 160;
  // a clear tube (you can see the water travel inside) with rings at the joints
  const tube = box(-w / 2, -11, w, 22, 9);
  fillS(c, tube, 'rgba(202,240,248,.75)');
  shade(c, tube, 4, 'rgba(33,158,188,.25)');
  edge(c, tube);
  streak(c, -w / 2 + 10, -5, w / 2 - 12, -5, 3, 0.85);
  for (let x = -w / 2 + 40; x < w / 2 - 20; x += 60) solid(c, box(x - 4, -13, 8, 26, 3), '#8ecae6', 2.5, 2);
  solid(c, box(w / 2 - 6, -14, 10, 28, 3), '#219ebc', 2.5, 2.5);
  // the funnel at the inlet always opens upward
  c.save();
  c.translate(-w / 2 + 2, 0);
  c.rotate(-angle);
  setLight(0);
  const fun = poly(-22, -38, 22, -38, 9, -10, -9, -10);
  solid(c, fun, '#ffc233', 3, 5);
  streak(c, -14, -32, -6, -15, 2.5, 0.6);
  solid(c, box(-24, -42, 48, 7, 3), '#fb8500', 2.5, 2);
  solid(c, box(-9, -12, 18, 14, 3), '#ffb703', 2.5, 2.5);
  c.restore();
}

function drawPlant(c: C, t: number, inst?: PartInstance) {
  // (an icon or a hint, with no simulation behind it, shows the plant in bloom)
  const w = inst ? inst.s.water ?? 0 : PLANT_NEED;
  const g = Math.min(1, w / PLANT_NEED);
  const bloom = g >= 1;
  const sway = Math.sin(t * 2) * 0.04;
  // stem and leaves grow with the water (droopy while thirsty)
  const h = 16 + g * 30;
  c.save();
  c.translate(0, 12); c.rotate(sway);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-4, -h / 2, 0, -h);
  c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#43aa8b'; c.stroke();
  const droop = (1 - g) * 0.7;
  for (const [side, y, sz] of [[-1, -h * 0.35, 1], [1, -h * 0.6, 0.85]] as const) {
    c.save(); c.translate(0, y); c.rotate(side * (0.5 + droop)); c.scale(side, 1);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10 * sz, -12 * sz, 22 * sz, -2 * sz); c.quadraticCurveTo(10 * sz, 6 * sz, 0, 0);
    fillStroke(c, '#90be6d', 2.5);
    c.beginPath(); c.moveTo(2, 0); c.quadraticCurveTo(10 * sz, -4 * sz, 18 * sz, -2 * sz); c.strokeStyle = '#5f9a45'; c.lineWidth = 1.5; c.stroke();
    c.restore();
  }
  c.translate(0, -h);
  if (bloom) {
    for (let i = 0; i < 6; i++) { c.save(); c.rotate((i / 6) * Math.PI * 2 + t * 0.3); c.beginPath(); c.ellipse(0, -10, 6, 9, 0, 0, 7); fillStroke(c, i % 2 ? '#ff6fae' : '#ff8fab', 2); c.restore(); }
    circle(c, 0, 0, 7); fillStroke(c, '#ffd166', 2);
    circle(c, -2, -2, 2); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  } else {
    c.beginPath(); c.ellipse(0, -4, 5 + g * 3, 7 + g * 3, 0, 0, 7); fillStroke(c, '#06d6a0', 2.5); // a bud
  }
  c.restore();
  // pot with a little face
  const pot = poly(-26, 12, 26, 12, 20, 44, -20, 44);
  solid(c, pot, '#e07a5f', 3, 5);
  solid(c, box(-29, 8, 58, 10, 4), '#c8553d', 2.5, 2.5);
  c.fillStyle = '#6b4226'; c.fillRect(-24, 9, 48, 3);
  streak(c, -21, 21, -18, 38, 2.5, 0.4);
  c.fillStyle = INK;
  if (bloom) {
    c.lineWidth = 2.5; c.strokeStyle = INK;
    for (const x of [-8, 8]) { c.beginPath(); c.arc(x, 26, 3, Math.PI, 0); c.stroke(); }
    c.beginPath(); c.arc(0, 30, 6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.fillStyle = 'rgba(255,111,174,.5)'; circle(c, -14, 32, 3); c.fill(); circle(c, 14, 32, 3); c.fill();
  } else {
    circle(c, -8, 26, 2.4); c.fill(); circle(c, 8, 26, 2.4); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = INK; c.beginPath(); c.arc(0, 37, 5, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke();
    if (w === 0) { c.fillStyle = '#4cc9f0'; c.beginPath(); c.moveTo(20, 16); c.quadraticCurveTo(25, 24, 20, 27); c.quadraticCurveTo(15, 24, 20, 16); c.fill(); }
  }
}

const CONFETTI = ['#ff6fae', '#ffd166', '#06d6a0', '#3fa9f5', '#8e7dff'];
function drawCannon(c: C, p: Placement, angle: number, t: number, inst?: PartInstance) {
  // the cart never turns (only the barrel aims): undo the part's rotation
  c.rotate(p.f ? angle : -angle);
  setLight(0, !!p.f);
  const fired = !!inst?.s.fired;
  const kick = inst?.s.kick ?? 0;
  // lever at the back
  c.save(); c.translate(-30, 18); c.rotate(fired ? -0.2 : -0.9);
  rr(c, -3, -26, 6, 26, 3); fillStroke(c, '#a9b4c4', 2.5);
  circle(c, 0, -27, 6); fillStroke(c, fired ? '#06d6a0' : '#ef476f', 2.5);
  circle(c, -2, -29, 1.8); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill();
  c.restore();
  // barrel: a striped party tube
  const a = (-45 + (p.a ?? 0)) * DEG;
  c.save();
  c.rotate(a);
  c.translate(-kick * 8, 0);
  const tube = poly(-10, -11, 46, -15, 46, 15, -10, 11);
  c.save(); clipS(c, tube);
  for (let i = -2; i < 8; i++) { c.fillStyle = CONFETTI[(i + 10) % 5]; c.beginPath(); c.moveTo(i * 9, -20); c.lineTo(i * 9 + 9, -20); c.lineTo(i * 9 - 3, 20); c.lineTo(i * 9 - 12, 20); c.closePath(); c.fill(); }
  c.restore();
  setLight(a * (p.f ? -1 : 1), !!p.f);
  shade(c, tube, 5);
  edge(c, tube);
  solid(c, box(42, -18, 9, 36, 4), '#fff', 2.5, 2.5);
  if (!fired) {
    // the pompom ball, ready to go
    circle(c, 50, 0, 10); fillStroke(c, '#ffd166', 2.5);
    c.fillStyle = '#ff6fae'; for (const [x, y] of [[47, -4], [53, 3], [49, 5]]) { circle(c, x, y, 2); c.fill(); }
  } else {
    // streamers left hanging out of the barrel
    c.lineWidth = 3;
    for (let i = 0; i < 3; i++) { c.strokeStyle = CONFETTI[i + 1]; c.beginPath(); c.moveTo(49, -8 + i * 8); c.bezierCurveTo(58, -10 + i * 8 + Math.sin(t * 5 + i) * 4, 62, 2 + i * 8, 66, -4 + i * 10); c.stroke(); }
  }
  c.restore();
  setLight(0, !!p.f);
  // the cart
  solid(c, box(-34, 16, 68, 20, 7), '#8e7dff', 3, 4);
  streak(c, -26, 20.5, -12, 20.5, 2, 0.5);
  star(c, 0, 26, 6, 2.6, 5); fillStroke(c, '#ffd166', 1.5);
  solid(c, disc(-6, 0, 9), '#5b5f97', 2.5, 3);
  for (const x of [-22, 22]) { solid(c, disc(x, 38, 8), '#3d405b', 2.5, 2.5); screw(c, x, 38, 3, '#c0c4d8'); }
}

function drawPin(c: C) {
  const pin: Shape = (k) => {
    k.moveTo(-6, 31);
    k.bezierCurveTo(-13, 18, -12, 6, -8, -4);
    k.bezierCurveTo(-4, -12, -4, -16, -5, -20);
    k.bezierCurveTo(-9, -26, -6, -33, 0, -33);
    k.bezierCurveTo(6, -33, 9, -26, 5, -20);
    k.bezierCurveTo(4, -16, 4, -12, 8, -4);
    k.bezierCurveTo(12, 6, 13, 18, 6, 31);
    k.closePath();
  };
  fillS(c, pin, '#fdfdfd');
  c.fillStyle = '#ef233c';
  c.fillRect(-6, -15, 12, 3); c.fillRect(-6, -10, 12, 3);
  shade(c, pin, 4);
  edge(c, pin);
  streak(c, -6, 0, -6, 16, 3, 0.9);
}

function drawZone(c: C, p: Placement, t: number, inst?: PartInstance) {
  const w = p.w ?? 160, h = Math.round(w * 0.7);
  const inside = !!inst?.s.in;
  rr(c, -w / 2, -h / 2, w, h, 18);
  c.fillStyle = inside ? 'rgba(6,214,160,.22)' : 'rgba(255,214,10,.14)'; c.fill();
  c.setLineDash([12, 9]); c.lineDashOffset = -t * 20;
  c.lineWidth = 5; c.strokeStyle = 'rgba(45,35,71,.55)'; c.stroke();
  c.lineWidth = 3; c.strokeStyle = inside ? '#06d6a0' : '#ffd60a'; c.stroke();
  c.setLineDash([]);
  // a big faint star in the middle and little ones in the corners
  c.save(); c.globalAlpha = 0.35; c.fillStyle = inside ? '#06d6a0' : '#ffd60a';
  star(c, 0, 0, Math.min(w, h) * 0.32, Math.min(w, h) * 0.14, 5); c.fill(); c.restore();
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { star(c, x * (w / 2 - 14), y * (h / 2 - 14), 7, 3, 5); fillStroke(c, '#ffd60a', 2); }
}

function drawSpring(c: C, inst?: PartInstance) {
  const sq = inst?.s.c ?? 0;
  const plateY = -18 + sq;
  solid(c, box(-48, 16, 96, 12, 4), '#5b5f97', 3, 3);
  rivet(c, -40, 22, 2); rivet(c, 40, 22, 2);
  // the coil: loops seen from the side, tighter the more it is squashed
  const top = plateY + 6, bot = 15, n = 5;
  const hot = sq > 18;
  for (let i = 0; i < n; i++) {
    const y = bot - ((bot - top) * (i + 0.5)) / n;
    c.beginPath(); c.ellipse(0, y, 29, 4, -0.06, 0, TAU);
    c.lineWidth = 7.5; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 3.8; c.strokeStyle = hot ? '#ff9f1c' : '#c8d0dc'; c.stroke();
    // the near half of each loop catches the light
    c.beginPath(); c.ellipse(0, y, 29, 4, -0.06, 0.2 * Math.PI, 0.55 * Math.PI);
    c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke();
  }
  // plate with a rubber top
  solid(c, box(-42, plateY - 6, 84, 12, 5), '#ef476f', 3, 3);
  streak(c, -34, plateY - 2, 0, plateY - 2, 2, 0.55);
}

function drawLens(c: C) {
  // handle below, then the round glass seen from the side (thick in the middle: it bends light)
  const hd = box(-5, 36, 10, 24, 4);
  fillS(c, hd, '#a0522d');
  c.strokeStyle = 'rgba(60,25,10,.45)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-1.5, 42); c.lineTo(-1.5, 56); c.stroke();
  shade(c, hd, 2.5); edge(c, hd, 2.5);
  solid(c, box(-7, 32, 14, 8, 3), '#5b5f97', 2.5, 2);
  solid(c, oval(0, 0, 11, 40), '#5b5f97', 3, 3);
  c.beginPath(); c.ellipse(0, 0, 7, 36, 0, 0, Math.PI * 2);
  const g = cached(c, 'lens', () => {
    const gr = c.createLinearGradient(-7, 0, 7, 0);
    gr.addColorStop(0, 'rgba(173,232,244,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(144,224,239,.9)');
    return gr;
  });
  fillStroke(c, g, 2);
  shine(c, -2, -16, 1.5, 9, 0.9);
}
/** Ice: a pale-blue slab, glassy, with a couple of cracks and a long shine. */
function drawIce(c: C, w: number) {
  const s = box(-w / 2, -9, w, 18, 6);
  const g = cached(c, `ice${w}`, () => {
    const gr = c.createLinearGradient(0, -9, 0, 9);
    gr.addColorStop(0, '#e8f8ff'); gr.addColorStop(0.55, '#a8dcf5'); gr.addColorStop(1, '#7cc4e8');
    return gr;
  });
  fillS(c, s, g);
  c.save(); clipS(c, s);
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.4;
  c.beginPath();
  for (let x = -w / 2 + 26, k = 0; x < w / 2 - 20; x += 58 + (k % 2) * 17, k++) {
    c.moveTo(x, -9); c.lineTo(x + 5, -2); c.lineTo(x + 1, 4); c.lineTo(x + 7, 9);
  }
  c.stroke();
  c.restore();
  shade(c, s, 3, 'rgba(45,90,140,.25)');
  edge(c, s);
  streak(c, -w / 2 + 8, -4, Math.min(-w / 2 + 8 + w * 0.55, w / 2 - 10), -4, 2.6, 0.95);
}

/** The rough rug: a woven strip with a zigzag pattern and fringes at both ends (they wiggle while something rubs it). */
function drawMat(c: C, w: number, inst?: PartInstance) {
  const rub = (inst?.s.rub ?? 0) > 0 ? 1 : 0;
  c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath();
  for (const sx of [-1, 1]) for (let y = -6; y <= 6; y += 4) { const x = sx * (w / 2 - 6); c.moveTo(x, y); c.lineTo(x + sx * 7, y + (rub ? Math.sin(y + x) * 1.5 : 1)); }
  c.stroke();
  const s = box(-w / 2 + 6, -9, w - 12, 18, 3);
  fillS(c, s, '#b5446e');
  c.save(); clipS(c, s);
  c.fillStyle = '#ffd166';
  c.beginPath();
  for (let x = -w / 2 + 6; x < w / 2; x += 16) { c.moveTo(x, 2); c.lineTo(x + 8, -4); c.lineTo(x + 16, 2); c.lineTo(x + 16, 5); c.lineTo(x + 8, -1); c.lineTo(x, 5); c.closePath(); }
  c.fill();
  // the rough weave: tiny dots all over
  c.fillStyle = 'rgba(45,35,71,.28)';
  for (let x = -w / 2 + 9; x < w / 2 - 6; x += 5) for (const y of [-6, 7]) c.fillRect(x + (y > 0 ? 2 : 0), y, 1.6, 1.6);
  c.restore();
  shade(c, s, 3);
  edge(c, s, 2.5);
}

/** The curved half-pipe: a wooden U on two legs (the inner face is the curve balls roll on). */
function drawHalfpipe(c: C) {
  const { r, t: th, span, cy, h } = HALFPIPE;
  const a0 = (90 - span) * DEG, a1 = (90 + span) * DEG;
  for (const sx of [-1, 1]) {
    const lx = sx * (r + th) * Math.sin(48 * DEG);
    const ly = cy + (r + th) * Math.cos(48 * DEG) - 4;
    solid(c, box(lx - 5, ly, 10, h / 2 - ly, 3), '#8e7dff', 2.5, 2);
  }
  solid(c, box(-r * 0.55, h / 2 - 7, r * 1.1, 7, 3), '#5b5f97', 2.5, 2);
  const band: Shape = (k) => { k.arc(0, cy, r + th, a0, a1); k.arc(0, cy, r, a1, a0, true); k.closePath(); };
  fillS(c, band, '#ecb878');
  c.save(); clipS(c, band);
  c.strokeStyle = 'rgba(140,80,30,.4)'; c.lineWidth = 1.5;
  for (let d = -span + 12; d < span; d += 22) {
    const q0 = { x: (r + 3) * Math.sin(d * DEG), y: cy + (r + 3) * Math.cos(d * DEG) };
    const q1 = { x: (r + th - 3) * Math.sin(d * DEG), y: cy + (r + th - 3) * Math.cos(d * DEG) };
    c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke();
  }
  c.restore();
  shade(c, band, 4);
  edge(c, band);
  // the shiny riding surface
  c.beginPath(); c.arc(0, cy, r + 2.5, (90 - span + 8) * DEG, (90 + span - 40) * DEG);
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.2; c.stroke();
  // rims
  for (const sx of [-1, 1]) {
    const q = { x: (r + th / 2) * Math.sin(sx * span * DEG), y: cy + (r + th / 2) * Math.cos(span * DEG) };
    solid(c, disc(q.x, q.y, 8), '#ef476f', 2.5, 2);
  }
}

/** The funnel: a teal cone seen from the front, with its back face in shadow and a short spout. */
function drawFunnel(c: C) {
  const { topX, holeX, h, t: th, spout } = FUNNEL;
  const y0 = -h / 2, y1 = h / 2 - spout, y2 = h / 2;
  // the inside (back) of the cone
  c.beginPath(); c.moveTo(-topX, y0 + 4); c.lineTo(topX, y0 + 4); c.lineTo(holeX, y1); c.lineTo(-holeX, y1); c.closePath();
  c.fillStyle = 'rgba(45,35,71,.16)'; c.fill();
  for (const sx of [-1, 1]) {
    const wall = poly(sx * (topX + th / 2), y0, sx * (topX - th / 2), y0, sx * holeX, y1, sx * holeX, y2, sx * (holeX + th), y2, sx * (holeX + th), y1 + 2);
    solid(c, wall, '#2ec4b6', 3, 3);
    streak(c, sx * (topX - 6), y0 + 8, sx * (holeX + 10), y1 - 8, 2, 0.55);
  }
  // the rolled rim on top
  solid(c, box(-topX - th / 2 - 2, y0 - 5, 2 * topX + th + 4, 9, 4.5), '#ffd166', 2.5, 2);
  rivet(c, -topX + 2, y0 - 0.5, 2); rivet(c, topX - 2, y0 - 0.5, 2);
}

/** The pendulum: a brass nail plate, a rod and the steel weight at (bx, by). Coordinates in the current frame. */
export function drawPendulum(c: C, ax: number, ay: number, bx: number, by: number) {
  c.save();
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by);
  c.lineWidth = 8; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 4.5; c.strokeStyle = '#c9a227'; c.stroke();
  c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,.6)';
  const ux = (bx - ax) / (Math.hypot(bx - ax, by - ay) || 1), uy = (by - ay) / (Math.hypot(bx - ax, by - ay) || 1);
  c.beginPath(); c.moveTo(ax + ux * 14 - uy * 1.2, ay + uy * 14 + ux * 1.2); c.lineTo(bx - ux * 30 - uy * 1.2, by - uy * 30 + ux * 1.2); c.stroke();
  // the nail plate
  solid(c, box(ax - 14, ay - 10, 28, 20, 6), '#5b5f97', 2.5, 2);
  screw(c, ax, ay, 5.5, '#ffd166');
  // the weight
  const r = PENDULUM.r;
  const s = disc(bx, by, r);
  fillS(c, s, '#d5dde8');
  c.save(); clipS(c, s);
  c.fillStyle = '#aab6c6'; c.beginPath(); c.ellipse(bx, by + 13, r + 6, 13, 0, 0, TAU); c.fill();
  c.restore();
  shade(c, s, 7, 'rgba(45,35,71,.3)');
  edge(c, s);
  solid(c, disc(bx, by, 6), '#c9a227', 2, 1.5);
  shine(c, bx - 8, by - 9, 5, 3.4, 0.9);
  c.restore();
}
export { partSkins } from './prefs';
