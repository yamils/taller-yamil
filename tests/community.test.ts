import { describe, expect, it } from 'vitest';
import { placementValid } from '../src/core/geometry';
import { runHeadless } from '../src/core/simulation';
import type { CustomLevel, LStr } from '../src/core/types';
import { COMMUNITY, communityLevelId, type CommunityLevel } from '../src/levels/community';
import { LEVELS } from '../src/levels';
import { canShare, decodeLevel, encodeLevel, markWon } from '../src/share';

// "Inventos de la comunidad" (src/levels/community.ts): levels that families sent and Yamil chose.
// Before one ships, the same checks as the game's own levels: it opens, it can be won with the
// author's parts, and it forgives small placement errors. And nothing in it names anybody.
const LANGS = ['es', 'en', 'pt', 'fr', 'it'] as const;
const wins = (c: CustomLevel, sol: CustomLevel['parts']) => runHeadless({ parts: [...c.parts, ...sol], goals: c.goals, gravity: c.gravity, air: c.air }, 20).won;

/** Why a community level can't ship, or null when it can. */
export function communityProblem(cl: CommunityLevel): string | null {
  const c = decodeLevel(cl.code);
  if (!c) return 'the code does not open';
  if (!c.goals.length) return 'it has no goal';
  if (!c.sol || !canShare(c)) return 'the code has no solution: ask for the code again after winning the level';
  // the solution only uses the parts of the level's toolbox
  const used: Record<string, number> = {};
  for (const p of c.sol) used[p.t] = (used[p.t] ?? 0) + 1;
  for (const [t, n] of Object.entries(used)) if (n > ((c.inventory as Record<string, number>)[t] ?? 0)) return `the solution uses more ${t} than the toolbox has`;
  if (wins(c, [])) return 'it wins without placing anything';
  if (!wins(c, c.sol)) return 'the author\'s parts do not win it';
  // kids drag imprecisely: moving one part 10 px still wins at least half the time
  let ok = 0, total = 0;
  for (const [dx, dy] of [[-10, 0], [10, 0], [0, -10], [0, 10]]) {
    c.sol.forEach((_, i) => {
      const sol = c.sol!.map((p, j) => (j === i ? { ...p, x: p.x + dx, y: p.y + dy } : p));
      const all = [...c.parts, ...sol];
      if (!all.every((p) => placementValid(p, all))) return;
      total++;
      if (wins(c, sol)) ok++;
    });
  }
  if (ok / Math.max(1, total) < 0.5) return 'it does not forgive small placement errors';
  if (cl.from) for (const l of LANGS) {
    const s = (cl.from as LStr)[l];
    if (typeof s !== 'string' || !s.trim()) return `"from" has no ${l}`;
    if (s.length > 50 || /[0-9@]|https?:/.test(s)) return '"from" says too much (only a place, like "una familia de Rosario")';
  }
  return null;
}

describe('community chapters', () => {
  it('have stable ids, a title in the five languages, and 1 to 8 levels', () => {
    expect(new Set(COMMUNITY.map((c) => c.id)).size).toBe(COMMUNITY.length);
    for (const ch of COMMUNITY) {
      expect(ch.id).toMatch(/^[a-z0-9-]+$/);
      expect(ch.added).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const l of LANGS) expect(ch.title[l]?.trim(), `${ch.id} title ${l}`).toBeTruthy();
      expect(ch.levels.length).toBeGreaterThanOrEqual(1);
      expect(ch.levels.length).toBeLessThanOrEqual(8);
    }
  });
  for (const ch of COMMUNITY) ch.levels.forEach((cl, i) => {
    it(`${communityLevelId(ch, i)} can ship`, () => expect(communityProblem(cl)).toBeNull());
  });
});

describe('the community check itself', () => {
  // one of the game's own levels, sent the way a family would send theirs
  const lv = LEVELS.find((l) => l.id === 'w1-4')!;
  const asCustom = (): CustomLevel => ({ id: 'x', name: 'n:1-1', goals: lv.goals, parts: lv.parts.map((p) => ({ ...p })), inventory: { ...lv.inventory }, gravity: lv.gravity, air: lv.air, updated: 0 });

  it('takes a level that was won', () => {
    const c = asCustom();
    markWon(c, lv.solution!);
    expect(communityProblem({ code: encodeLevel(c), from: { es: 'una familia de Rosario', en: 'a family from Rosario', pt: 'uma família de Rosário', fr: 'une famille de Rosario', it: 'una famiglia di Rosario' } })).toBeNull();
  });
  it('turns down a level that was never won, a wrong solution, and a "from" with names or numbers', () => {
    expect(communityProblem({ code: encodeLevel(asCustom()) })).toMatch(/no solution/);
    const c = asCustom();
    markWon(c, []);
    expect(communityProblem({ code: encodeLevel(c) })).toMatch(/do not win/);
    const ok = asCustom();
    markWon(ok, lv.solution!);
    const from = { es: 'Juan, 9 años', en: 'x', pt: 'x', fr: 'x', it: 'x' };
    expect(communityProblem({ code: encodeLevel(ok), from })).toMatch(/too much/);
    expect(communityProblem({ code: 'hola' })).toMatch(/does not open/);
  });
});
