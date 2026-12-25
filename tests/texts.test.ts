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
