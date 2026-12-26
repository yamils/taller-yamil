import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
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

// French and Italian, like Portuguese (tests/portuguese.test.ts): every text of the game in both,
// with the same placeholders, and no Spanish punctuation. Run one table while translating:
//   npx vitest run tests/languages.test.ts -t "fr CATALOG"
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

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.(ts|json)$/.test(f) ? [p] : [];
});

for (const lang of ['fr', 'it'] as const) {
  describe(lang, () => {
    for (const [name, table] of Object.entries(TABLES)) {
      it(`${lang} ${name}: every text, with the same placeholders`, () => {
        for (const [at, t] of texts(table, name)) {
          expect(typeof t[lang], `${at} has no ${lang}`).toBe('string');
          if (t.es) expect(placeholders(t[lang] as string), `${at} placeholders`).toBe(placeholders(t.es as string));
          expect(t[lang] as string, `${at} uses Spanish punctuation`).not.toMatch(/[¡¿]/);
        }
      });
    }
    it(`${lang} LINES: Chispa has lines`, () => {
      for (const [k, v] of Object.entries(LINES)) expect((v as Record<string, string[] | undefined>)[lang]?.length, k).toBeGreaterThan(0);
    });
    // texts outside the tables above (settings, backups, family panel...): wherever there is a
    // Portuguese text there is a French and an Italian one too
    it(`${lang} every source file: as many ${lang} texts as pt texts`, () => {
      const bad: string[] = [];
      for (const f of files('src')) {
        const s = readFileSync(f, 'utf8');
        const n = (k: string) => (s.match(new RegExp(`(^|[\\s{,"])${k}"?\\s*:\\s*[\\[\`'"({]`, 'gm')) ?? []).length;
        if (n('pt') !== n(lang)) bad.push(`${f}: pt ${n('pt')}, ${lang} ${n(lang)}`);
      }
      expect(bad).toEqual([]);
    });
  });
}
