import { describe, expect, it } from 'vitest';
import type { LStr } from '../src/core/types';
import { FT } from '../src/ui/featureText';
import { MT } from '../src/ui/moreText';

// The newer feature texts (src/ui/featureText.ts, src/ui/moreText.ts): five languages, the same
// {x} placeholders, and no Spanish punctuation outside Spanish.
const placeholders = (s: string) => (s.match(/\{\w+,?\}/g) ?? []).sort().join(' ');

for (const [name, table] of Object.entries({ FT, MT } as Record<string, Record<string, LStr>>)) {
  describe(name, () => {
    it('every text in the five languages, with the same placeholders', () => {
      for (const [k, t] of Object.entries(table)) {
        for (const l of ['es', 'en', 'pt', 'fr', 'it'] as const) {
          expect(typeof t[l], `${k} has no ${l}`).toBe('string');
          expect(t[l]!.trim(), `${k} ${l} is empty`).not.toBe('');
          expect(placeholders(t[l]!), `${k} ${l} placeholders`).toBe(placeholders(t.es));
          if (l !== 'es') expect(t[l]!, `${k} ${l} uses Spanish punctuation`).not.toMatch(/[¡¿]/);
        }
      }
    });
  });
}

describe('interface texts, one language at a time (src/i18n.ts, src/lang)', () => {
  it('Spanish is there from the start; another language loads when chosen', async () => {
    const { T, getLang, setLang } = await import('../src/i18n');
    expect(T('play')).toBe('Jugar');
    await setLang('fr');
    expect(getLang()).toBe('fr');
    expect(T('play')).toBe('Jouer');
    await setLang('it');
    expect(T('start')).toBe('Via!');
    // back to Spanish at once (no loading)
    void setLang('es');
    expect(T('play')).toBe('Jugar');
  });
  it('every language file has the same keys as Spanish', async () => {
    const { ES } = await import('../src/lang/es');
    for (const l of ['en', 'pt', 'fr', 'it']) {
      const d = (await import(`../src/lang/${l}.ts`)).default as Record<string, string>;
      expect(Object.keys(d).filter((k) => !(k in ES)), `${l} has keys Spanish doesn't`).toEqual([]);
      expect(Object.keys(ES).filter((k) => !(k in d)), `${l} misses keys`).toEqual([]);
    }
  });
});
