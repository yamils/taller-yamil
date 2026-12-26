import type { Lang, LStr } from './core/types';

import { ES, type Key } from './lang/es';

let lang: Lang = 'es';
/**
 * The interface texts of the language being played. Spanish ships in the first download (it is also
 * what shows when a text is missing); each other language is its own small file, loaded the first
 * time it is chosen (offline too: the service worker precaches them all).
 */
const LOADERS: Record<Exclude<Lang, 'es'>, () => Promise<{ default: Partial<Record<Key, string>> }>> = {
  en: () => import('./lang/en'), pt: () => import('./lang/pt'), fr: () => import('./lang/fr'), it: () => import('./lang/it'),
};
const dicts: Partial<Record<Lang, Partial<Record<Key, string>>>> = { es: ES };
let dict: Partial<Record<Key, string>> = ES;

/** Loads the language's texts (if they aren't here yet) and switches to it. Wait for it before drawing a screen. */
export async function setLang(l: Lang) {
  if (!dicts[l]) {
    try { dicts[l] = (await LOADERS[l as Exclude<Lang, 'es'>]()).default; } catch { /* offline and never loaded: Spanish texts until it can load */ }
  }
  lang = l;
  dict = dicts[l] ?? ES;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}
export const getLang = () => lang;
export const L = (s: LStr | undefined) => (s ? s[lang] ?? s.es : '');
/** date/number locale of each language */
export const LOCALE: Record<Lang, string> = { es: 'es-AR', en: 'en-GB', pt: 'pt-BR', fr: 'fr-FR', it: 'it-IT' };
/** the languages the player can pick, in their own words */
export const LANGS: [Lang, string][] = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français'], ['it', 'Italiano']];
/** languages with inventor / inventora */
export const gendered = (l: Lang = lang) => l !== 'en';

export type { Key };
export const T = (k: Key, vars?: Record<string, string>) => {
  let s: string = dict[k] ?? ES[k];
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b);
  return s;
};

/** Article + noun for goal sentences ("la pelota de goma") */
export const NOUN: Record<string, LStr> = {
  ball: { es: 'la pelota', en: 'the ball', pt: 'a bola', fr: 'la balle', it: 'la palla' },
  steelball: { es: 'la bola de acero', en: 'the steel ball', pt: 'a bola de aço', fr: 'la bille d’acier', it: 'la biglia d’acciaio' },
  balloon: { es: 'el globo', en: 'the balloon', pt: 'o balão', fr: 'le ballon', it: 'il palloncino' },
  crate: { es: 'la caja', en: 'the crate', pt: 'a caixa', fr: 'la caisse', it: 'la cassa' },
  domino: { es: 'un dominó', en: 'a domino', pt: 'um dominó', fr: 'un domino', it: 'un domino' },
  puppy: { es: 'a Tornillo', en: 'Tornillo the puppy', pt: 'o Tornillo', fr: 'Tornillo le chiot', it: 'Tornillo il cagnolino' },
  bird: { es: 'a Pipa', en: 'Pipa the bird', pt: 'a Pipa', fr: 'Pipa l’oiselle', it: 'Pipa l’uccellina' },
  bone: { es: 'el hueso', en: 'the bone', pt: 'o osso', fr: 'l’os', it: 'l’osso' },
  pin: { es: 'un bolo', en: 'a pin', pt: 'um pino', fr: 'une quille', it: 'un birillo' },
  feather: { es: 'la pluma', en: 'the feather', pt: 'a pena', fr: 'la plume', it: 'la piuma' },
  rocket: { es: 'el cohete', en: 'the rocket', pt: 'o foguete', fr: 'la fusée', it: 'il razzo' },
};
