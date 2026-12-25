import { BALL_LAB, CATALOG } from './core/catalog';
import type { CustomLevel, Placement } from './core/types';
import { isNameCode, randomNameCode } from './levelNames';
import { LEVEL_HASH, PUBLIC_URL } from './publicUrl';

const PREFIX = 'CHISPA1:';

const b64 = {
  enc: (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
};

const compact = (ps: Placement[]) => ps.map(({ t, x, y, a, w, f, off, x2, y2, px, py, wt, bo }) => ({ t, x, y, a, w, f, off, x2, y2, px, py, wt, bo }));

/**
 * A fingerprint of what makes the level what it is (goals, parts, toolbox, gravity, air). A level
 * can be shared only once someone has won it exactly like this: any change asks for a new win.
 */
export function levelSig(c: Pick<CustomLevel, 'goals' | 'parts' | 'inventory' | 'gravity' | 'air'>) {
  const inv = Object.entries(c.inventory ?? {}).filter(([, n]) => n).sort(([a], [b]) => a.localeCompare(b));
  const s = JSON.stringify([c.goals, compact(c.parts), inv, c.gravity ?? 1, c.air ?? 1]);
  let h1 = 5381, h2 = 52711;
  for (let i = 0; i < s.length; i++) { const k = s.charCodeAt(i); h1 = (h1 * 33) ^ k; h2 = (h2 * 31) ^ k; }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

/** Was this level won as it is now? (only then it can be shared) */
export const canShare = (c: CustomLevel) => !!c.ok && c.ok === levelSig(c);

/** Someone won the level: it can be shared now, and the winning parts travel with it as its solution. */
export function markWon(c: CustomLevel, mine: Placement[]) {
  c.ok = levelSig(c);
  c.sol = compact(mine).map((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as unknown as Placement);
}

/** Turns a custom level into a short text code that can be pasted anywhere. */
export function encodeLevel(c: CustomLevel) {
  // only a name made of the game's own words travels (src/levelNames.ts): never anything typed
  const body: Record<string, unknown> = { n: isNameCode(c.name) ? c.name : randomNameCode(), g: c.goals, p: compact(c.parts), i: c.inventory, gr: c.gravity, ai: c.air };
  // the winning parts, when the level was won as it is (older codes have none: they still open)
  if (canShare(c) && c.sol) body.s = compact(c.sol);
  return PREFIX + b64.enc(JSON.stringify(body));
}

/** One part of a code, checked; null if anything looks wrong. */
function readPart(p: any): Placement | null {
  if (!p || !Object.prototype.hasOwnProperty.call(CATALOG, p.t) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const q: Placement = { t: p.t, x: +p.x, y: +p.y };
  if (Number.isFinite(p.a)) q.a = +p.a;
  if (Number.isFinite(p.w)) q.w = Math.max(40, Math.min(480, +p.w));
  if (p.f) q.f = true;
  if (p.off) q.off = true;
  // ball lab steps (only known, non-normal values on parts that have them)
  if (BALL_LAB.parts.has(q.t)) {
    if (p.wt && BALL_LAB.weight.some((s) => s.v === p.wt)) q.wt = p.wt;
    if (p.bo && BALL_LAB.bounce.some((s) => s.v === p.bo)) q.bo = p.bo;
  }
  // links (belt, cord): the second end and the wheel a cord runs over
  if (CATALOG[q.t].link) {
    if (!Number.isFinite(p.x2) || !Number.isFinite(p.y2)) return null;
    q.x2 = +p.x2; q.y2 = +p.y2;
    if (q.t === 'cord' && Number.isFinite(p.px) && Number.isFinite(p.py)) { q.px = +p.px; q.py = +p.py; }
  }
  return q;
}

/** Parses and validates a shared code. Returns null if anything looks wrong. */
export function decodeLevel(code: string): CustomLevel | null {
  try {
    const raw = code.trim();
    if (!raw.startsWith(PREFIX)) return null;
    const o = JSON.parse(b64.dec(raw.slice(PREFIX.length)));
    if (!o || !Array.isArray(o.p) || !Array.isArray(o.g) || o.p.length > 200) return null;
    const parts: Placement[] = [];
    for (const p of o.p) {
      const q = readPart(p);
      if (!q) return null;
      parts.push({ ...q, lock: true });
    }
    const WHO = ['puppy', 'hamster', 'bird'];
    const SIMPLE = ['inBasket', 'popBalloons', 'lampOn', 'dominoes', 'ringBell', 'fillBucket', 'waterPlant', 'fireConfetti', 'reachZone', 'knockPins'];
    const targeted = (g: any) => (g.type === 'inBasket' || g.type === 'reachZone') && Object.prototype.hasOwnProperty.call(CATALOG, g.target) && CATALOG[g.target as keyof typeof CATALOG].dynamic;
    const goals = o.g.filter((g: any) => g && (SIMPLE.includes(g.type) || (g.type === 'happy' && WHO.includes(g.who))))
      .map((g: any) => (targeted(g) ? { type: g.type, target: g.target } : g.type === 'happy' ? { type: 'happy', who: g.who } : { type: g.type }));
    const inventory: CustomLevel['inventory'] = {};
    for (const [k, v] of Object.entries(o.i ?? {})) if (Object.prototype.hasOwnProperty.call(CATALOG, k) && Number.isFinite(v)) inventory[k as keyof typeof CATALOG] = Math.max(0, Math.min(9, Number(v)));
    const out: CustomLevel = {
      id: `c${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`,
      name: isNameCode(o.n) ? o.n : randomNameCode(), goals, parts, inventory,
      gravity: Number.isFinite(o.gr) ? Math.max(0, Math.min(3, o.gr)) : undefined,
      air: Number.isFinite(o.ai) ? Math.max(0, Math.min(3, o.ai)) : undefined,
      updated: Date.now(),
    };
    // the author's winning parts (newer codes): the level was won, and Chispa's ghost part can use them.
    // A broken solution is just dropped (the level still opens, and can be shared again once won here).
    if (Array.isArray(o.s) && o.s.length <= 60) {
      const sol = o.s.map(readPart);
      if (sol.every(Boolean)) { out.sol = sol as Placement[]; out.ok = levelSig(out); }
    }
    return out;
  } catch {
    return null;
  }
}

export { PUBLIC_URL, QR_URL } from './publicUrl';
const HASH = LEVEL_HASH;

/** A link that opens the level straight in the game, e.g. https://…/#nivel=eyJu… */
export const levelLink = (c: CustomLevel) => PUBLIC_URL + HASH + encodeLevel(c).slice(PREFIX.length);

/** The level inside a link's hash (location.hash), or null if there is none or it is broken. */
export function levelFromHash(hash: string): CustomLevel | null | undefined {
  if (!hash.startsWith(HASH)) return undefined;
  try { return decodeLevel(PREFIX + decodeURIComponent(hash.slice(HASH.length))); } catch { return null; }
}

