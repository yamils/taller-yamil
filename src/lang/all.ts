import type { LStr } from '../core/types';
import { ES, type Key } from './es';
import EN from './en';
import PT from './pt';
import FR from './fr';
import IT from './it';

/**
 * Every interface text in the five languages at once, as one table (for the tests and the
 * dev scripts). The game itself never imports this: it loads only the language being played.
 */
export const ALL_TEXTS: Record<string, LStr> = Object.fromEntries((Object.keys(ES) as Key[]).map((k) => {
  const e: LStr = { es: ES[k], en: EN[k] ?? '' };
  if (PT[k] !== undefined) e.pt = PT[k];
  if (FR[k] !== undefined) e.fr = FR[k];
  if (IT[k] !== undefined) e.it = IT[k];
  return [k, e];
}));
