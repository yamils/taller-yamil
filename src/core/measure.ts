import { CATALOG } from './catalog';
import { winTime } from './challenge';
import { Simulation, STEPS_PER_SEC } from './simulation';
import type { LevelData } from './types';

/**
 * Measuring inventions: the numbers of "Tu invento y el de Chispa" (win screen) and the measuring
 * tools of the free workshop (ruler, stopwatch, speedometer).
 */

/**
 * Board units → meters. At gravity 1 things fall at 1000 board px/s² (Matter's gravity 0.001 px/ms²,
 * see Simulation), and on Earth they fall at 9.81 m/s²: so about 102 board px are one meter. With this
 * scale the times the stopwatch shows and the distances the ruler shows fit real physics
 * (d = ½·g·t²), which is what a class can check.
 */
export const PX_PER_M = 1000 / 9.81;
export const toMeters = (px: number) => px / PX_PER_M;

/** effects that mean "this part just did its thing": they join the chain reaction too */
export const CHAIN_FX = new Set(['press', 'switch', 'pop', 'launch', 'ding', 'fill', 'bloom', 'confetti', 'splash', 'snip', 'flame']);

/** a moving part joins the chain reaction once it has really moved (not a settling wobble) */
export const CHAIN_MOVE_PX = 18, CHAIN_TURN_RAD = 0.35;

/**
 * Counts the chain reaction of a run, the same way the game screen does (src/game.ts): parts that
 * really started moving, and effects (a button pressed, a balloon popped…), each place once.
 */
export class ChainCounter {
  readonly chain = new Set<number | string>();
  private travel: number[] = [];
  private last: ({ x: number; y: number } | null)[] = [];
  private angle0: number[] = [];

  sample(sim: Simulation) {
    sim.parts.forEach((inst, i) => {
      if (!CATALOG[inst.type].dynamic || !inst.alive || !inst.main) return;
      const q = inst.main.position, last = this.last[i];
      if (last) this.travel[i] = (this.travel[i] ?? 0) + Math.hypot(q.x - last.x, q.y - last.y);
      this.last[i] = { x: q.x, y: q.y };
      if (!this.chain.has(i)) {
        const turned = Math.abs(inst.main.angle - (this.angle0[i] ??= inst.main.angle)) > CHAIN_TURN_RAD;
        if ((this.travel[i] ?? 0) > CHAIN_MOVE_PX || turned) this.chain.add(i);
      }
    });
    for (const e of sim.fx) if (CHAIN_FX.has(e.kind)) this.chain.add(fxKey(e));
  }

  get size() { return this.chain.size; }
}

/** an effect's place in the chain: one per kind and spot (40 board px) */
export const fxKey = (e: { kind: string; x: number; y: number }) => `${e.kind}:${Math.round(e.x / 40)}:${Math.round(e.y / 40)}`;

export interface RunMeasures {
  /** parts placed */
  parts: number;
  /** seconds until the mission was done */
  time: number;
  /** links in the chain reaction */
  chain: number;
}

/** Chispa's own numbers on a level: its reference solution, run once without a screen. Null if it doesn't win. */
export function measureSolution(lv: Pick<LevelData, 'parts' | 'goals' | 'gravity' | 'air' | 'solution'>, seconds = 20): RunMeasures | null {
  const sol = lv.solution ?? [];
  const sim = new Simulation({ parts: [...lv.parts, ...sol], goals: lv.goals, gravity: lv.gravity, air: lv.air });
  const count = new ChainCounter();
  const max = seconds * STEPS_PER_SEC;
  while (!sim.won && sim.steps < max) {
    sim.step();
    count.sample(sim);
    sim.fx.length = 0;
  }
  if (!sim.won) return null;
  return { parts: sol.length, time: Math.round(winTime(sim) * 10) / 10, chain: count.size };
}

// ---------------------------------------------------------------- "Dibujá tu predicción"
type P2 = { x: number; y: number };

/** a line, with a point every `step` board units (so a slow, dense drawing and a quick one weigh the same) */
export function resample(pts: P2[], step = 20): P2[] {
  if (pts.length < 2) return pts.slice();
  const out: P2[] = [{ ...pts[0] }];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let t = step - carry;
    while (t <= d) { out.push({ x: a.x + ((b.x - a.x) * t) / d, y: a.y + ((b.y - a.y) * t) / d }); t += step; }
    carry = d - (t - step);
  }
  return out;
}

const segDist = (p: P2, a: P2, b: P2) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const toLine = (p: P2, line: P2[]) => {
  if (line.length === 1) return Math.hypot(p.x - line[0].x, p.y - line[0].y);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, segDist(p, line[i - 1], line[i]));
  return best;
};

/**
 * How far the drawn prediction was from what really moved: the average distance (board units) from
 * the drawing to the path that fits it best, both ways (so a short guess of a long trip doesn't
 * count as exact). Null with nothing to compare.
 */
export function predictionGap(pred: P2[], paths: { pts: P2[] }[]): number | null {
  const a = resample(pred);
  if (a.length < 2) return null;
  let best: number | null = null;
  for (const p of paths) {
    if (p.pts.length < 2) continue;
    const b = resample(p.pts);
    const there = a.reduce((s, q) => s + toLine(q, p.pts), 0) / a.length;
    const back = b.reduce((s, q) => s + toLine(q, pred), 0) / b.length;
    const gap = (there + back) / 2;
    if (best === null || gap < best) best = gap;
  }
  return best;
}

/** the verdict on a prediction: right on, close, or another way */
export const predictionVerdict = (gap: number) => (gap < 45 ? 'exact' : gap < 110 ? 'close' : 'other');
