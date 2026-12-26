import { describe, expect, it } from 'vitest';
import { NOUN } from '../src/i18n';
import { ALL_TEXTS } from '../src/lang/all';
import { LEVELS, WORLDS } from '../src/levels';
import { BRIEFS } from '../src/levels/briefs';
import { CLUES } from '../src/levels/clues';
import { FORMULAS } from '../src/levels/formulas';
import { PLAYGROUNDS } from '../src/levels/playgrounds';
import { TUTORIAL, TUTORIAL_STEPS } from '../src/levels/tutorial';
import { LEVEL_META } from '../src/levels/meta';
import { SCENES } from '../src/story';
import { PIECES, CLOCK_PIECES } from '../src/storyMeta';
import { ACHIEVEMENTS } from '../src/achievements';
import { CATALOG } from '../src/core/catalog';
import { SHOP } from '../src/shop';
import { LINES } from '../src/chispa';
import { X_TEXTS } from '../src/ui/extraText';

/** every { es, en } text inside a value, with where it is */
function texts(v: unknown, at: string, out: [string, Record<string, unknown>][] = [], seen = new Set<unknown>()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return out;
  seen.add(v);
  const o = v as Record<string, unknown>;
  if (typeof o.es === 'string' && typeof o.en === 'string') { out.push([at, o]); return out; }
  for (const [k, x] of Object.entries(o)) texts(x, `${at}.${k}`, out, seen);
  return out;
}
const placeholders = (s: string) => (s.match(/\{\w+,?\}/g) ?? []).sort().join(' ');

const TABLES: Record<string, unknown> = { ALL_TEXTS, NOUN, LEVELS, WORLDS, BRIEFS, CLUES, FORMULAS, PLAYGROUNDS, TUTORIAL, TUTORIAL_STEPS, LEVEL_META, SCENES, PIECES, CLOCK_PIECES, ACHIEVEMENTS, CATALOG, SHOP, X_TEXTS };

describe('Portuguese (Brazil)', () => {
  for (const [name, table] of Object.entries(TABLES)) {
    it(`${name}: every text has pt, with the same placeholders`, () => {
      const list = texts(table, name);
      expect(list.length).toBeGreaterThan(0);
      for (const [at, t] of list) {
        expect(typeof t.pt, `${at} has no pt`).toBe('string');
        if (t.es) expect(placeholders(t.pt as string), `${at} placeholders`).toBe(placeholders(t.es as string));
        expect(t.pt as string, `${at} uses Spanish punctuation`).not.toMatch(/[¡¿]/);
      }
    });
  }
  it('Faísca has lines in Portuguese', () => {
    for (const [k, v] of Object.entries(LINES)) expect((v as { pt?: string[] }).pt?.length, k).toBeGreaterThan(0);
  });
});
