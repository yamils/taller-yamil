import { afterEach, describe, expect, it } from 'vitest';
import { load, skipAhead, skippedAhead, skipTutorial, SKIP_FROM, store } from '../src/storage';
import { ADULT_LINES, LINES, chispa } from '../src/chispa';
import { ALL_TEXTS } from '../src/lang/all';
import { WORLDS } from '../src/levels';

// The grown-ups' way in: they can skip the easy first worlds, and Chispa talks to them in a calmer voice.

const mem = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const saveWith = (extra: object) => mem({ 'chispa.players.v1': JSON.stringify({ current: 'p1', ids: ['p1'] }), 'chispa.save.v1:p1': JSON.stringify({ lang: 'es', ...extra }) });
const adult = { profile: { name: 'Ana', mode: 'explorer', onboarded: true, age: 'adult' } };
const kid = { profile: { name: 'Clara', mode: 'explorer', onboarded: true } };

describe('skipping the easy worlds', () => {
  afterEach(() => { delete (globalThis as any).localStorage; });

  it('starts where the levels get interesting, a world that exists', () => {
    expect(WORLDS.some((w) => w.n === SKIP_FROM)).toBe(true);
    expect(SKIP_FROM).toBeGreaterThan(1);
  });

  it('a grown-up who skips gets every world, and the tutorial counts as skipped, not played', () => {
    (globalThis as any).localStorage = saveWith(adult);
    load();
    expect(skippedAhead()).toBe(false);
    skipAhead();
    expect(skippedAhead()).toBe(true);
    expect(store().tutorialDone).toBe(true);
    expect(store().tutorialSkipped).toBe(true);
    // and it is kept
    expect(load().profile.skip).toBe(true);
  });

  it('a grown-up who already played the tutorial keeps it as played', () => {
    (globalThis as any).localStorage = saveWith({ ...adult, tutorialDone: true });
    load();
    skipAhead();
    expect(store().tutorialSkipped).toBeFalsy();
  });

  it('never applies to a kid profile, nor in classroom mode', () => {
    (globalThis as any).localStorage = saveWith({ ...kid, profile: { ...kid.profile, skip: true } });
    load();
    expect(skippedAhead()).toBe(false);
    (globalThis as any).localStorage = saveWith({ ...adult, profile: { ...adult.profile, skip: true }, classroom: { groups: 3, turn: 0 } });
    load();
    expect(skippedAhead()).toBe(false);
  });

  it('skipping the tutorial leaves it as still to play', () => {
    (globalThis as any).localStorage = saveWith(kid);
    load();
    skipTutorial();
    expect(store().tutorialDone).toBe(true);
    expect(store().tutorialSkipped).toBe(true);
  });

  it('repairs broken values', () => {
    (globalThis as any).localStorage = saveWith({ ...adult, profile: { ...adult.profile, skip: 'yes' }, tutorialSkipped: 1 });
    const d = load();
    expect('skip' in d.profile).toBe(false);
    expect('tutorialSkipped' in d).toBe(false);
  });
});

describe('Chispa, for grown-ups', () => {
  afterEach(() => { delete (globalThis as any).localStorage; });
  const placeholders = (s: string) => (s.match(/\{\w+,?\}/g) ?? []).sort().join(' ');

  it('every calmer line exists in the five languages, with as many variants and the same placeholders', () => {
    for (const [line, key] of Object.entries(ADULT_LINES)) {
      const es = ALL_TEXTS[key!].es.split('|');
      // the calmer version uses the same values the game fills in for that line
      const kidPh = new Set((LINES[line as keyof typeof LINES].es.join(' ').match(/\{\w+,?\}/g) ?? []).filter((p) => p !== '{n}' && p !== '{n,}' && p !== '{inv}'));
      for (const p of kidPh) expect(es.join(' '), `${key} keeps ${p}`).toContain(p);
      for (const lang of ['en', 'pt', 'fr', 'it'] as const) {
        const t = ALL_TEXTS[key!][lang];
        expect(typeof t, `${key} has no ${lang}`).toBe('string');
        const v = t!.split('|');
        expect(v.length, `${key} variants in ${lang}`).toBe(es.length);
        v.forEach((x, i) => expect(placeholders(x), `${key} #${i} in ${lang}`).toBe(placeholders(es[i])));
      }
    }
  });

  it('a grown-up hears them; a kid keeps the usual lines', () => {
    (globalThis as any).localStorage = saveWith(adult);
    load();
    const calm = ALL_TEXTS.adL_win.es.split('|').map((s) => s.replace('{n}', 'Ana'));
    expect(calm).toContain(chispa('win'));
    (globalThis as any).localStorage = saveWith(kid);
    load();
    expect(calm).not.toContain(chispa('win'));
  });
});
