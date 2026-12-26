import { describe, expect, it } from 'vitest';
import { canShare, decodeLevel, encodeLevel, markWon } from '../src/share';
import { isNameCode, levelName } from '../src/levelNames';
import type { CustomLevel } from '../src/core/types';

const lv: CustomLevel = {
  id: 'x', name: 'n:3-7', goals: [{ type: 'inBasket', target: 'ball' }, { type: 'lampOn' }],
  parts: [{ t: 'ball', x: 100, y: 100, lock: true }, { t: 'plank', x: 300, y: 400, a: 30, w: 240, lock: true }, { t: 'fan', x: 50, y: 700, f: true, off: true, lock: true },
    { t: 'motor', x: 300, y: 600, lock: true }, { t: 'wheel', x: 600, y: 600, w: 40, lock: true }, { t: 'belt', x: 300, y: 600, x2: 600, y2: 600, lock: true },
    { t: 'crate', x: 500, y: 300, lock: true }, { t: 'cord', x: 500, y: 300, px: 600, py: 600, x2: 300, y2: 400, lock: true },
    { t: 'battery', x: 100, y: 740, lock: true }, { t: 'switch', x: 300, y: 758, f: true, lock: true }, { t: 'generator', x: 800, y: 400, lock: true },
    { t: 'windmill', x: 1000, y: 300, lock: true }, { t: 'cable', x: 100, y: 740, x2: 300, y2: 764, lock: true }],
  inventory: { plank: 2, trampoline: 1 }, gravity: 0.17, updated: 0,
};

describe('share codes', () => {
  // names are made of the game's own words: what a child types never travels
  it('never shares a typed name, only one made of the game words', () => {
    const typed = decodeLevel(encodeLevel({ ...lv, name: 'Mi casa es Calle Falsa 123' }))!;
    expect(isNameCode(typed.name)).toBe(true);
    expect(typed.name).not.toContain('Falsa');
    // a code made elsewhere with a typed name: replaced too
    const raw = JSON.parse(atob(encodeLevel(lv).slice('CHISPA1:'.length).replace(/-/g, '+').replace(/_/g, '/')));
    raw.n = 'hola, soy un desconocido';
    const forged = 'CHISPA1:' + btoa(unescape(encodeURIComponent(JSON.stringify(raw)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(isNameCode(decodeLevel(forged)!.name)).toBe(true);
  });
  it('shows a name in each language', () => {
    expect(levelName('n:3-7', 'es')).toBe('🎢 Montaña rusa del trueno');
    expect(levelName('n:3-7', 'en')).toBe('🎢 Thunder Roller Coaster');
    expect(levelName('n:0-0', 'fr')).toBe('🚀 Fusée des sauts');
  });
  it('round-trips a level', () => {
    const back = decodeLevel(encodeLevel(lv))!;
    expect(back.name).toBe(lv.name);
    expect(back.goals).toEqual(lv.goals);
    expect(back.parts).toEqual(lv.parts);
    expect(back.inventory).toEqual(lv.inventory);
    expect(back.gravity).toBeCloseTo(0.17);
  });
  it('rejects garbage and hostile input', () => {
    expect(decodeLevel('hola')).toBeNull();
    expect(decodeLevel('CHISPA1:!!!')).toBeNull();
    const evil = 'CHISPA1:' + btoa(JSON.stringify({ n: 'x', g: [], p: [{ t: '__proto__', x: 1, y: 1 }] }));
    expect(decodeLevel(evil)).toBeNull();
    const halfBelt = 'CHISPA1:' + btoa(JSON.stringify({ n: 'x', g: [], p: [{ t: 'belt', x: 1, y: 1 }] }));
    expect(decodeLevel(halfBelt)).toBeNull();
    const halfCable = 'CHISPA1:' + btoa(JSON.stringify({ n: 'x', g: [], p: [{ t: 'cable', x: 1, y: 1, x2: 'a' }] }));
    expect(decodeLevel(halfCable)).toBeNull();
  });
});

describe('win your own level before sharing it', () => {
  const mine = (): CustomLevel => ({ id: 'w', name: 'n:1-2', goals: [{ type: 'inBasket', target: 'ball' }], parts: [{ t: 'ball', x: 200, y: 100, lock: true }, { t: 'basket', x: 600, y: 700, lock: true }], inventory: { plank: 2 }, updated: 0 });
  const win = [{ t: 'plank' as const, x: 400, y: 400, a: 20, w: 300 }];

  it('a new level cannot be shared until someone wins it', () => {
    const c = mine();
    expect(canShare(c)).toBe(false);
    markWon(c, win);
    expect(canShare(c)).toBe(true);
    expect(c.sol).toEqual(win);
  });
  it('any change to the level asks for a new win', () => {
    for (const change of [
      (c: CustomLevel) => { c.parts[0].x += 10; },
      (c: CustomLevel) => { c.goals.push({ type: 'lampOn' }); },
      (c: CustomLevel) => { c.inventory.plank = 3; },
      (c: CustomLevel) => { c.gravity = 0.17; },
      (c: CustomLevel) => { c.air = 0; },
    ]) {
      const c = mine();
      markWon(c, win);
      change(c);
      expect(canShare(c)).toBe(false);
    }
    // its name and when it was saved are not the level itself
    const c = mine();
    markWon(c, win);
    c.name = 'n:4-4'; c.updated = 99;
    expect(canShare(c)).toBe(true);
  });
  it('the winning parts travel in the code, and arrive as a level that was won', () => {
    const c = mine();
    markWon(c, win);
    const back = decodeLevel(encodeLevel(c))!;
    expect(back.sol).toEqual(win);
    expect(canShare(back)).toBe(true);
    expect(back.parts.every((p) => p.lock)).toBe(true);
    expect(back.sol!.some((p) => p.lock)).toBe(false);
  });
  it('a level that was not won travels without a solution (and older codes still open)', () => {
    const c = mine();
    const code = encodeLevel(c);
    expect(JSON.parse(atob(code.slice('CHISPA1:'.length).replace(/-/g, '+').replace(/_/g, '/'))).s).toBeUndefined();
    const back = decodeLevel(code)!;
    expect(back).not.toBeNull();
    expect(canShare(back)).toBe(false);
    // won, then changed: the old solution doesn't travel
    markWon(c, win);
    c.parts[0].y += 20;
    expect(decodeLevel(encodeLevel(c))!.sol).toBeUndefined();
  });
  it('a broken solution is dropped, the level still opens', () => {
    const raw = { n: 'n:1-2', g: [{ type: 'lampOn' }], p: [{ t: 'lamp', x: 100, y: 100 }], i: { plank: 1 }, s: [{ t: '__proto__', x: 1, y: 1 }] };
    const back = decodeLevel('CHISPA1:' + btoa(JSON.stringify(raw)))!;
    expect(back).not.toBeNull();
    expect(back.sol).toBeUndefined();
    expect(canShare(back)).toBe(false);
  });
});
