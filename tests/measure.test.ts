import { afterEach, describe, expect, it } from 'vitest';
import { PX_PER_M, ChainCounter, measureSolution, toMeters } from '../src/core/measure';
import { Simulation } from '../src/core/simulation';
import { LEVELS } from '../src/levels';
import { load, noteWinTime, store } from '../src/storage';

// The free workshop's ruler and stopwatch are for class: their numbers must fit real physics.
describe('meters and seconds on the board', () => {
  it('a ball dropped in a vacuum falls about ½·g·t² (g = 9.81 m/s²)', () => {
    const sim = new Simulation({ goals: [], parts: [{ t: 'steelball', x: 640, y: 60 }], air: 0 });
    const ball = sim.parts.find((p) => p.type === 'steelball')!.main;
    const y0 = ball.position.y;
    // 1.5 m down
    while (toMeters(ball.position.y - y0) < 1.5 && sim.time < 5) sim.step();
    const expected = Math.sqrt((2 * 1.5) / 9.81);
    expect(sim.time).toBeGreaterThan(expected * 0.9);
    expect(sim.time).toBeLessThan(expected * 1.1);
  });
  it('one meter is about 100 board units', () => {
    expect(PX_PER_M).toBeGreaterThan(95);
    expect(PX_PER_M).toBeLessThan(110);
    expect(toMeters(PX_PER_M)).toBeCloseTo(1);
  });
});

describe('"Tu invento y el de Chispa": Chispa\'s numbers', () => {
  it('every level\'s reference solution gives parts, time and chain', () => {
    for (const lv of LEVELS.slice(0, 12)) {
      const m = measureSolution(lv);
      expect(m, lv.id).not.toBeNull();
      expect(m!.parts).toBe(lv.solution!.length);
      expect(m!.time, lv.id).toBeGreaterThan(0);
      expect(m!.time, lv.id).toBeLessThan(20);
      expect(m!.chain, lv.id).toBeGreaterThanOrEqual(1);
    }
  });
  it('counts a part once, however long it moves', () => {
    const sim = new Simulation({ goals: [], parts: [{ t: 'ball', x: 300, y: 60 }, { t: 'ball', x: 800, y: 60 }] });
    const c = new ChainCounter();
    for (let i = 0; i < 240; i++) { sim.step(); c.sample(sim); sim.fx.length = 0; }
    expect(c.size).toBe(2);
  });
});

describe('best time per level', () => {
  afterEach(() => { delete (globalThis as any).localStorage; });
  it('keeps the fastest winning run and says what the best was before', () => {
    const m = new Map<string, string>();
    (globalThis as any).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    load();
    expect(noteWinTime('w1-1', 4.24)).toBeUndefined();
    expect(store().times!['w1-1']).toBe(4.2);
    expect(noteWinTime('w1-1', 5)).toBe(4.2);
    expect(store().times!['w1-1']).toBe(4.2);
    expect(noteWinTime('w1-1', 3.06)).toBe(4.2);
    expect(store().times!['w1-1']).toBe(3.1);
    expect(noteWinTime('w1-1', NaN)).toBeUndefined();
    expect(store().times!['w1-1']).toBe(3.1);
  });
});
