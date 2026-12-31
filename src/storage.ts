import type { CustomLevel, Lang } from './core/types';

/**
 * All data stays on the device (localStorage). No accounts, no analytics,
 * no network: important for a children's product (COPPA / GDPR-K).
 */
/**
 * Bump this whenever a release changes EXISTING levels in a big way (new mechanics in old
 * levels, reordering, rebalancing). Players with progress are then offered a fresh start
 * (keeping their name, settings and shop items) so they can enjoy everything from the beginning.
 */
export const CONTENT_VERSION = 1;

export interface SaveData {
  v: 1;
  lang: Lang;
  sound: boolean;
  music: boolean;
  /** levelId -> best stars (1..3) */
  stars: Record<string, number>;
  custom: CustomLevel[];
  /** in-progress player placements per level */
  drafts: Record<string, unknown>;
  /** the player (stays on this device) */
  profile: Profile;
  /** the newest "what's new" this player has seen (src/news.json release id); unset = never seen one */
  newsSeen?: string;
  /** "¿Te gustó este mundo?" after finishing a world: world number -> 1 (☹️), 2 (😐) or 3 (😀); only on this device */
  ratings?: Record<string, number>;
  /** classroom mode (one screen on a projector, groups take turns): how many groups and whose turn it is (0-based) */
  classroom?: { groups: number; turn: number };
  /** playing in pairs on one device (src/ui/duo.ts): whose turn it is to build (0 blue, 1 orange) and the points */
  duo?: { turn: 0 | 1; score: [number, number] };
  /** the level left half-built when the app closed (the cover offers to go back to it); `at` = when */
  resume?: { id: string; at: number };
  /** levelId -> number of attempts (runs) until first win; used to adapt help */
  tries: Record<string, number>;
  /** levels solved with no more parts than the reference solution */
  elegant: Record<string, boolean>;
  /** fewest parts the player placed in a winning run, per level (for the optional sibling comparison) */
  parts: Record<string, number>;
  /** levels solved in a way clearly different from the reference solution ("¡Otra forma!") */
  otherWay: Record<string, boolean>;
  /** longest chain reaction of a winning run, per level (a personal record, never compared with anyone) */
  chains: Record<string, number>;
  /** fastest winning run, per level: seconds until the mission was done (a personal record, never compared with anyone) */
  times?: Record<string, number>;
  /** "Desafíos extra" won, keyed `${level}/${challenge}` (see core/challenge.ts) */
  challenges: Record<string, boolean>;
  /** achievement id -> unlock time */
  achievements: Record<string, number>;
  /** notebook items already opened (to show "new!" badges): 'x:<level>' or 'a:<achievement>' */
  seen: Record<string, boolean>;
  /** home experiments the family marked as done */
  tried: Record<string, boolean>;
  /** counters for achievements (max per run or totals) */
  stats: Record<string, number>;
  /** Chispa's look, unlocked as rewards */
  look: { color: string; hat: string };
  /** star shop: items bought, stars spent, chosen object variants (part type -> skin id) */
  owned: Record<string, boolean>;
  spent: number;
  skins: Record<string, string>;
  /** content version this player has seen (see CONTENT_VERSION) */
  contentV?: number;
  /** version of the default preferences (3 = sound and music on, Chispa's voice off) */
  prefsV?: number;
  /** how parts are manipulated on the board */
  controls: 'menu' | 'gestures';
  /** the guided tutorial has been completed (required before world 1) */
  tutorialDone: boolean;
  /** the tutorial was skipped, not played: the worlds map shows it as still to play (not ✅) */
  tutorialSkipped?: boolean;
  /** Chispa reads texts out loud */
  voice: boolean;
  /** short vibrations when building (Android) */
  vibrate: boolean;
  /** story scenes already shown */
  scenes: Record<string, boolean>;
  /** accessibility: colour-blind friendly cues, larger buttons, calmer motion */
  /** text: text size, 1 (normal), 1.15 (big) or 1.3 (very big) */
  a11y: { colorblind: boolean; big: boolean; calm: boolean; text: number };
  /** battery saver (lighter drawing on slow devices; the physics never change): 'auto' detects slow devices */
  battery: BatteryMode;
  /** active play time per local day ('YYYY-MM-DD' -> seconds), only the last ~8 weeks (see wellbeing.ts) */
  play: Record<string, number>;
  /** all active play time ever counted on this device, in seconds */
  playAll: number;
  /** healthy breaks, set by a grown-up: minutes of continuous play before Chispa suggests a break (0 = off),
   * optional daily limit in minutes (0 = off) and the day a grown-up lifted today's limit */
  wellbeing: Wellbeing;
}

export interface Wellbeing { breakMin: number; dailyMin: number; unlockedDay: string }
export const BREAK_CHOICES = [0, 20, 30, 45, 60];
export const DAILY_CHOICES = [0, 30, 45, 60, 90];

export type BatteryMode = 'auto' | 'on' | 'off';

export type PlayMode = 'explorer' | 'expert';
export type AgeGroup = 'kid' | 'adult';
export interface Profile {
  name: string; mode: PlayMode; onboarded: boolean; /** 'o' = inventor, 'a' = inventora */ g: 'o' | 'a';
  /** who plays: a kid (default, also for every save made before this existed) or an adult.
   *  Adults get a calmer, denser interface, hints only on request, formulas in the notebook and
   *  no healthy-break reminders. Switching a kid profile to adult asks for the adult gate. */
  age?: AgeGroup;
  /** adults only: the player chose to skip the easy first worlds (every world opens, "Continue" starts at
   *  world SKIP_FROM). Chosen at the start (onboarding) or later from the worlds map. */
  skip?: boolean;
}

/** legacy single-player save (migrated to player "p1") */
const LEGACY_KEY = 'chispa.save.v1';
const PLAYERS_KEY = 'chispa.players.v1';
const keyOf = (id: string) => `chispa.save.v1:${id}`;

function defaults(): SaveData {
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'es';
  return { v: 1, lang: nav.startsWith('en') ? 'en' : nav.startsWith('pt') ? 'pt' : nav.startsWith('fr') ? 'fr' : nav.startsWith('it') ? 'it' : 'es', sound: true, music: true, prefsV: 3, contentV: CONTENT_VERSION, stars: {}, custom: [], drafts: {}, tries: {}, elegant: {}, parts: {}, otherWay: {}, chains: {}, challenges: {}, achievements: {}, seen: {}, tried: {}, stats: {}, look: { color: 'orange', hat: 'none' }, owned: {}, spent: 0, skins: {}, controls: 'menu', tutorialDone: false, voice: false, vibrate: true, scenes: {}, a11y: { colorblind: false, big: false, calm: false, text: 1 }, battery: 'auto', play: {}, playAll: 0, wellbeing: { breakMin: 30, dailyMin: 0, unlockedDay: '' }, profile: { name: '', mode: 'explorer', onboarded: false, g: 'o' } };
}

let data: SaveData = defaults();
let index: { current: string; ids: string[] } = { current: 'p1', ids: ['p1'] };

function parse(raw: string | null): SaveData {
  const d = defaults();
  if (!raw) return d;
  // the same repairs as a backup import: a half-broken save must never leave a white screen
  const parsed = JSON.parse(raw);
  if (!isObj(parsed)) return d;
  const loaded = sanitize(parsed);
  const out: SaveData = { ...d, ...loaded, profile: { ...d.profile, ...(loaded.profile ?? {}) }, look: { ...d.look, ...(loaded.look ?? {}) }, a11y: { ...d.a11y, ...(loaded.a11y ?? {}) } };
  // text size came later: only the three sizes the setting offers
  if (!TEXT_SIZES.includes(out.a11y.text)) out.a11y.text = 1;
  // the fast-track mode is paused while it gets calibrated: everyone plays the guided path
  out.profile.mode = 'explorer';
  // players from before the tutorial existed who already won levels don't have to redo it
  if (!loaded.tutorialDone && Object.keys(out.stars).length) out.tutorialDone = true;
  // saves from before content versions existed were made with version 1
  if (loaded.contentV === undefined) out.contentV = 1;
  // vibration came later: on unless the player turned it off
  if (typeof out.vibrate !== 'boolean') out.vibrate = true;
  // battery saver came later: automatic unless the player chose
  if (out.battery !== 'on' && out.battery !== 'off') out.battery = 'auto';
  if (!out.otherWay || typeof out.otherWay !== 'object') out.otherWay = {};
  // chain records came later (whole, sensible counts only)
  out.chains = isObj(loaded.chains) ? Object.fromEntries(Object.entries(loaded.chains).filter(([, v]) => validCount(v))) as Record<string, number> : {};
  // best times came later (seconds, sensible values only)
  out.times = isObj(loaded.times) ? Object.fromEntries(Object.entries(loaded.times).filter(([, v]) => validTime(v))) as Record<string, number> : {};
  // parts per winning run came later (and only whole, sensible counts are kept)
  out.parts = isObj(loaded.parts) ? Object.fromEntries(Object.entries(loaded.parts).filter(([, v]) => validCount(v))) as Record<string, number> : {};
  // the extra challenges came later
  if (!out.challenges || typeof out.challenges !== 'object') out.challenges = {};
  // play time and healthy breaks came later: start counting from now, breaks suggested every 30 min, no daily limit
  out.play = isObj(loaded.play) ? Object.fromEntries(Object.entries(loaded.play).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && isFinite(v) && v > 0)) as Record<string, number> : {};
  if (typeof out.playAll !== 'number' || !isFinite(out.playAll) || out.playAll < 0) out.playAll = 0;
  const wb = isObj(loaded.wellbeing) ? loaded.wellbeing : {};
  out.wellbeing = {
    breakMin: BREAK_CHOICES.includes(wb.breakMin) ? wb.breakMin : d.wellbeing.breakMin,
    dailyMin: DAILY_CHOICES.includes(wb.dailyMin) ? wb.dailyMin : d.wellbeing.dailyMin,
    unlockedDay: typeof wb.unlockedDay === 'string' ? wb.unlockedDay : '',
  };
  // sound and music start on; Chispa's voice starts off and is opt-in (checkbox on the game screen)
  if ((loaded.prefsV ?? 0) < 3) { out.sound = true; out.music = true; out.voice = false; out.prefsV = 3; }
  // before the star shop, looks were free rewards: whatever the player wears stays theirs
  if (!loaded.owned) out.owned = { [`color:${out.look.color}`]: true, [`hat:${out.look.hat}`]: true };
  return out;
}

/** the list of players; if it is damaged, it is rebuilt from the saves on this device (so no one's
 *  progress is taken for player 1's and overwritten) */
function readIndex(raw: string): { current: string; ids: string[] } {
  try {
    const o = JSON.parse(raw);
    if (isObj(o) && Array.isArray(o.ids) && o.ids.length && o.ids.every((x: unknown) => typeof x === 'string') && typeof o.current === 'string' && o.ids.includes(o.current)) return { current: o.current, ids: o.ids };
  } catch { /* rebuilt below */ }
  const prefix = keyOf('');
  const ids: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(prefix) && !k.slice(prefix.length).includes('.')) ids.push(k.slice(prefix.length));
  }
  ids.sort();
  const fixed = ids.length ? { current: ids[0], ids } : { current: 'p1', ids: ['p1'] };
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(fixed)); } catch { /* full */ }
  return fixed;
}

export function load(): SaveData {
  try {
    const rawIndex = localStorage.getItem(PLAYERS_KEY);
    if (rawIndex) index = readIndex(rawIndex);
    else {
      // first run with profiles: the existing save (if any) becomes player 1
      index = { current: 'p1', ids: ['p1'] };
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) localStorage.setItem(keyOf('p1'), legacy);
      localStorage.setItem(PLAYERS_KEY, JSON.stringify(index));
    }
    const key = keyOf(index.current);
    const raw = localStorage.getItem(key);
    try {
      data = parse(raw);
      // a good save: kept aside once per launch, to come back to if the next one gets damaged
      if (raw) try { localStorage.setItem(`${key}.bak`, raw); } catch { /* full: never mind */ }
    } catch {
      // unreadable save (cut in half?): keep a copy aside before the next save replaces it, and
      // come back to the last good one (from the previous launch) instead of starting from zero
      try { if (raw) localStorage.setItem(`${key}.corrupt`, raw); } catch { /* full */ }
      try { data = parse(localStorage.getItem(`${key}.bak`)); } catch { data = defaults(); }
    }
  } catch { /* private mode or blocked storage: play without saving */ }
  return data;
}

/** called once if saving fails (storage full or blocked); set by main.ts to show a notice */
export const saveFailure: { notify?: () => void; told?: boolean } = {};
/** set by main.ts: runs after every successful save (the optional Play Games cloud save, src/cloud.ts) */
export const saveHooks: { after?: () => void } = {};
export function save() {
  try { localStorage.setItem(keyOf(index.current), JSON.stringify(data)); saveHooks.after?.(); } catch {
    if (!saveFailure.told) { saveFailure.told = true; saveFailure.notify?.(); }
  }
}

// ------------------------------------------------------------------ players
export interface PlayerCard { id: string; name: string; stars: number; look: SaveData['look']; current: boolean }

export function listPlayers(): PlayerCard[] {
  return index.ids.map((id) => {
    let d: SaveData;
    try { d = id === index.current ? data : parse(localStorage.getItem(keyOf(id))); } catch { d = defaults(); }
    return { id, name: d.profile.name || '', stars: Object.values(d.stars).reduce((a, b) => a + b, 0), look: d.look, current: id === index.current };
  });
}

export function switchPlayer(id: string) {
  save();
  index.current = id;
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(index)); data = parse(localStorage.getItem(keyOf(id))); } catch { data = defaults(); }
}

/** New player: keeps this device's language, sound and controls preferences. */
export function createPlayer() {
  save();
  const prefs = { lang: data.lang, sound: data.sound, music: data.music, controls: data.controls, voice: data.voice, vibrate: data.vibrate, a11y: { ...data.a11y }, battery: data.battery, wellbeing: { ...data.wellbeing, unlockedDay: '' } };
  let n = index.ids.length + 1;
  while (index.ids.includes(`p${n}`)) n++;
  const id = `p${n}`;
  index.ids.push(id);
  index.current = id;
  data = { ...defaults(), ...prefs };
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(index)); } catch { /* ignore */ }
  save();
  return id;
}

export function deletePlayer(id: string) {
  if (index.ids.length <= 1) return;
  index.ids = index.ids.filter((x) => x !== id);
  try { for (const k of [keyOf(id), `${keyOf(id)}.bak`, `${keyOf(id)}.corrupt`]) localStorage.removeItem(k); } catch { /* ignore */ }
  if (index.current === id) switchPlayer(index.ids[0]);
  try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(index)); } catch { /* ignore */ }
}

export const store = () => data;

/** Another player's save on this device (read only; used by the families panel). */
export function readPlayer(id: string): SaveData {
  if (id === index.current) return data;
  try { return parse(localStorage.getItem(keyOf(id))); } catch { return defaults(); }
}

export function setStars(id: string, stars: number) {
  if ((data.stars[id] ?? 0) < stars) { data.stars[id] = stars; save(); }
}

/** A level was won using `n` placed parts: keeps the fewest (used by the sibling comparison). */
const validTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 3600;

/** A winning run's time (seconds until the mission was done): kept when it beats the best one.
 *  Returns the best time before this run (undefined the first time). */
export function noteWinTime(id: string, sec: number): number | undefined {
  if (!validTime(sec)) return undefined;
  const t = (data.times ??= {});
  const before = t[id];
  if (before === undefined || sec < before) { t[id] = Math.round(sec * 10) / 10; save(); }
  return before;
}

export function notePartsUsed(id: string, n: number) {
  if (!validCount(n)) return;
  if (data.parts[id] === undefined || n < data.parts[id]) { data.parts[id] = n; save(); }
}

// ------------------------------------------------------------------ device settings
/**
 * Settings of this device rather than of one player (a grown-up sets them in Para familias).
 * siblings: "Comparar entre hermanos en este dispositivo" (off unless a grown-up turns it on).
 */
export interface DeviceSettings {
  siblings: boolean;
  /** when a backup was last saved on this device (ms), and when a grown-up was last reminded to save one */
  backupAt?: number;
  backupAskAt?: number;
}
const DEVICE_KEY = 'chispa.device.v1';
export function deviceSettings(): DeviceSettings {
  try {
    const d = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? 'null');
    const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : undefined);
    return { siblings: isObj(d) && d.siblings === true, backupAt: isObj(d) ? num(d.backupAt) : undefined, backupAskAt: isObj(d) ? num(d.backupAskAt) : undefined };
  } catch { return { siblings: false }; }
}
export function setDeviceSetting<K extends keyof DeviceSettings>(k: K, v: DeviceSettings[K]) {
  const d = { ...deviceSettings(), [k]: v };
  try { localStorage.setItem(DEVICE_KEY, JSON.stringify(d)); } catch { /* ignore */ }
}

/** after this many runs without solving it, a kid may leave a level for later (src/ui/screens.ts) */
export const SKIP_TRIES = 6;

/** fast track is paused for now (kept in code for when it is calibrated) */
export const isExpert = () => false;
/** classroom mode is on for this profile (see SaveData.classroom) */
export const inClassroom = () => !!data.classroom;
/** classroom mode: the group whose turn it is (1-based), or 0 when it's off */
export const classGroup = () => (data.classroom ? data.classroom.turn + 1 : 0);
/** classroom mode: a level was solved, the next group plays */
export function nextClassTurn() {
  const c = data.classroom;
  if (!c) return;
  c.turn = (c.turn + 1) % c.groups;
  save();
}
/** playing in pairs on this device (see SaveData.duo) */
export const inDuo = () => !!data.duo;
/** turn pair mode on (from zero) or off */
export function setDuo(on: boolean) {
  if (on) data.duo = { turn: 0, score: [0, 0] }; else delete data.duo;
  save();
}
/** how long a half-built machine is offered on the cover */
export const RESUME_MS = 7 * 24 * 3600 * 1000;
/** a level is being played: if the app closes now, the cover offers to go back to it (null: left on purpose or won) */
export function setResume(id: string | null) {
  if (id) data.resume = { id, at: Date.now() }; else if (!data.resume) return; else delete data.resume;
  save();
}
/** the level to go back to: still recent and with something built on it */
export function resumable(now = Date.now()): string | null {
  const r = data.resume;
  if (!r || now - r.at > RESUME_MS || now < r.at - 60000) return null;
  const d = data.drafts[r.id];
  return Array.isArray(d) && d.length > 0 ? r.id : null;
}
/** an adult plays this profile (see Profile.age) */
export const isAdult = () => data.profile.age === 'adult';
/** an adult who skipped the easy first worlds (see Profile.skip); never in classroom mode, never for a kid profile */
export const skippedAhead = () => isAdult() && !data.classroom && !!data.profile.skip;
/** where "Continue" starts for an adult who skipped ahead: La Fábrica, where the levels get interesting */
export const SKIP_FROM = 4;
/** an adult skips the easy first worlds: every world opens (the tutorial too, if it wasn't played) */
export function skipAhead() {
  data.profile.skip = true;
  if (!data.tutorialDone) { data.tutorialDone = true; data.tutorialSkipped = true; }
  save();
}
/** the tutorial is left for later: the worlds open, and the map still offers it (not as done) */
export function skipTutorial() {
  if (!data.tutorialDone) data.tutorialSkipped = true;
  data.tutorialDone = true;
  save();
}
export const playerName = () => data.profile.name.trim();

/** The game changed in a big way since this player last chose: offer a fresh start (only if they have progress). */
export function needsFreshStartOffer() {
  return (data.contentV ?? 1) < CONTENT_VERSION && Object.keys(data.stars).length > 0;
}
/** The player saw the offer and chose to keep going: don't ask again until the next big change. */
export function keepProgress() { data.contentV = CONTENT_VERSION; save(); }
/**
 * Start the adventure again with everything new: levels, badges, story and stars restart, but the
 * player keeps their name, settings and everything they bought in the shop (stars spent are forgiven).
 */
/** the text sizes offered in Settings › Accessibility */
export const TEXT_SIZES = [1, 1.15, 1.3];

export function freshStart() {
  const keep = { look: data.look, owned: data.owned, skins: data.skins };
  resetProgress();
  Object.assign(data, keep, { scenes: {}, tutorialDone: false, tutorialSkipped: false, contentV: CONTENT_VERSION });
  save();
}

export function resetProgress() {
  data.stars = {};
  data.drafts = {};
  data.tries = {};
  data.elegant = {};
  data.parts = {};
  data.otherWay = {};
  data.chains = {};
  data.times = {};
  data.challenges = {};
  data.achievements = {};
  data.seen = {};
  data.tried = {};
  data.stats = {};
  data.look = { color: 'orange', hat: 'none' };
  data.owned = {};
  data.spent = 0;
  data.skins = {};
  save();
}

// ------------------------------------------------------------------ backup
/*
 * Offline, account-free backup of player progress. A backup is a plain JSON file (or the same
 * JSON packed into a text code) that the family keeps wherever they like: nothing is ever sent
 * anywhere by the game. Saves are stored as they are on disk and run through parse() on import,
 * so backups made by older versions migrate exactly like an old save on this device would.
 */
/** internal id of backups (kept from the game's first name so older copies still load) */
export const BACKUP_APP = 'el-taller-de-chispa';
export const BACKUP_FORMAT = 1;
/** larger than any real save set by far; protects against pasting/opening something huge */
export const BACKUP_MAX_BYTES = 2 * 1024 * 1024;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  contentV: number;
  created: string;
  current?: string;
  players: { id: string; save: unknown }[];
}
export interface BackupPlayer { id: string; name: string; stars: number; badges: number; data: SaveData }
export interface ParsedBackup { created: string; contentV: number; current?: string; players: BackupPlayer[] }
export type BackupError = 'empty' | 'tooBig' | 'notJson' | 'foreign' | 'newer' | 'noPlayers';
export type BackupCheck = { ok: true; backup: ParsedBackup } | { ok: false; error: BackupError };

const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === 'object' && !Array.isArray(x);
const validCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 999;
const validId = (id: unknown): id is string => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);
const sumStars = (d: SaveData) => Object.values(d.stars).reduce((a, b) => a + (typeof b === 'number' && isFinite(b) ? b : 0), 0);

/** Builds a backup of every player (or only `ids`). Saves the current player first. */
export function exportBackup(ids?: string[]): BackupFile {
  save();
  const players: BackupFile['players'] = [];
  for (const id of index.ids) {
    if (ids && !ids.includes(id)) continue;
    let raw: unknown = null;
    try { raw = id === index.current ? JSON.parse(JSON.stringify(data)) : JSON.parse(localStorage.getItem(keyOf(id)) ?? 'null'); } catch { raw = null; }
    if (id === index.current && !raw) raw = JSON.parse(JSON.stringify(data));
    if (isObj(raw)) players.push({ id, save: raw });
  }
  const current = players.some((p) => p.id === index.current) ? index.current : undefined;
  return { app: BACKUP_APP, format: BACKUP_FORMAT, contentV: CONTENT_VERSION, created: new Date().toISOString(), current, players };
}

export const backupFileName = (d = new Date()) =>
  `taller-de-yamil-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;

/** Fields that must be plain objects: anything else (a hand-edited file) falls back to the default. */
const RECORDS = ['stars', 'drafts', 'tries', 'elegant', 'parts', 'otherWay', 'chains', 'times', 'challenges', 'achievements', 'seen', 'tried', 'stats', 'owned', 'skins', 'scenes', 'play', 'ratings'] as const;
function sanitize(raw: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = { ...raw };
  for (const k of RECORDS) if (k in out && !isObj(out[k])) delete out[k];
  if (isObj(out.stars)) out.stars = Object.fromEntries(Object.entries(out.stars).filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 3));
  if (isObj(out.parts)) out.parts = Object.fromEntries(Object.entries(out.parts).filter(([, v]) => validCount(v)));
  if (isObj(out.chains)) out.chains = Object.fromEntries(Object.entries(out.chains).filter(([, v]) => validCount(v)));
  if (isObj(out.times)) out.times = Object.fromEntries(Object.entries(out.times).filter(([, v]) => validTime(v)));
  for (const k of ['profile', 'look', 'a11y', 'wellbeing']) if (k in out && !isObj(out[k])) delete out[k];
  if (isObj(out.profile) && typeof out.profile.name !== 'string') out.profile = { ...out.profile, name: '' };
  if (isObj(out.profile) && out.profile.age !== undefined && out.profile.age !== 'kid' && out.profile.age !== 'adult') { const { age: _drop, ...rest } = out.profile; out.profile = rest; }
  if (isObj(out.profile) && 'skip' in out.profile && typeof out.profile.skip !== 'boolean') { const { skip: _drop, ...rest } = out.profile; out.profile = rest; }
  if ('tutorialSkipped' in out && typeof out.tutorialSkipped !== 'boolean') delete out.tutorialSkipped;
  if (!Array.isArray(out.custom)) delete out.custom;
  else out.custom = out.custom.filter((c: any) => isObj(c) && typeof c.id === 'string' && Array.isArray(c.parts) && Array.isArray(c.goals));
  if (typeof out.spent !== 'number' || !isFinite(out.spent)) delete out.spent;
  if (!['es', 'en', 'pt', 'fr', 'it'].includes(out.lang as string)) delete out.lang;
  if ('newsSeen' in out && typeof out.newsSeen !== 'string') delete out.newsSeen;
  if (isObj(out.ratings)) out.ratings = Object.fromEntries(Object.entries(out.ratings).filter(([, v]) => v === 1 || v === 2 || v === 3));
  if ('duo' in out) {
    const d = out.duo;
    const pts = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 100000;
    if (!isObj(d) || (d.turn !== 0 && d.turn !== 1) || !Array.isArray(d.score) || d.score.length !== 2 || !d.score.every(pts)) delete out.duo;
  }
  if ('resume' in out) {
    const r = out.resume;
    if (!isObj(r) || typeof r.id !== 'string' || r.id.length > 80 || typeof r.at !== 'number' || !isFinite(r.at)) delete out.resume;
  }
  if ('classroom' in out) {
    const c = out.classroom;
    if (!isObj(c) || !Number.isInteger(c.groups) || c.groups < 2 || c.groups > 6 || !Number.isInteger(c.turn) || c.turn < 0 || c.turn >= c.groups) delete out.classroom;
  }
  return out;
}

/** Validates a backup (file text or decoded code) and migrates each save. Never throws. */
export function readBackup(text: string): BackupCheck {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'empty' };
  if (text.length > BACKUP_MAX_BYTES) return { ok: false, error: 'tooBig' };
  let j: any;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'notJson' }; }
  if (!isObj(j) || j.app !== BACKUP_APP || typeof j.format !== 'number') return { ok: false, error: 'foreign' };
  if (j.format > BACKUP_FORMAT) return { ok: false, error: 'newer' };
  if (!Array.isArray(j.players)) return { ok: false, error: 'foreign' };
  const players: BackupPlayer[] = [];
  const seen = new Set<string>();
  for (const p of j.players) {
    if (!isObj(p) || !isObj(p.save)) continue;
    let d: SaveData;
    try { d = parse(JSON.stringify(sanitize(p.save))); } catch { continue; }
    let id = validId(p.id) && !seen.has(p.id) ? p.id : '';
    if (!id) { let n = 1; while (seen.has(`p${n}`)) n++; id = `p${n}`; }
    seen.add(id);
    players.push({ id, name: (d.profile.name || '').trim().slice(0, 40), stars: sumStars(d), badges: Object.keys(d.achievements).length, data: d });
  }
  if (!players.length) return { ok: false, error: 'noPlayers' };
  const current = validId(j.current) && players.some((p) => p.id === j.current) ? j.current : undefined;
  return { ok: true, backup: { created: typeof j.created === 'string' ? j.created : '', contentV: typeof j.contentV === 'number' ? j.contentV : 1, current, players } };
}

/**
 * Writes a checked backup into this device's storage.
 * 'replace': the players on this device are removed and the backup's players take their place.
 * 'merge': the backup's players are added next to the current ones (new id if it is taken,
 * and a number after the name if a player here already has that name).
 * Returns the ids the imported players got. The in-memory save is reloaded afterwards.
 */
export function applyBackup(b: ParsedBackup, mode: 'replace' | 'merge'): string[] {
  save();
  const ids: string[] = [];
  try {
    if (mode === 'replace') {
      for (const id of index.ids) localStorage.removeItem(keyOf(id));
      const next = { current: '', ids: [] as string[] };
      for (const p of b.players) { localStorage.setItem(keyOf(p.id), JSON.stringify(p.data)); next.ids.push(p.id); ids.push(p.id); }
      next.current = b.current ?? next.ids[0];
      index = next;
    } else {
      const names = new Set(listPlayers().map((p) => p.name.trim().toLowerCase()).filter(Boolean));
      for (const p of b.players) {
        let id = p.id;
        if (index.ids.includes(id)) { let n = index.ids.length + 1; while (index.ids.includes(`p${n}`)) n++; id = `p${n}`; }
        const d: SaveData = { ...p.data, profile: { ...p.data.profile } };
        const base = d.profile.name.trim();
        if (base && names.has(base.toLowerCase())) {
          let n = 2;
          while (names.has(`${base} ${n}`.toLowerCase())) n++;
          d.profile.name = `${base} ${n}`;
        }
        if (d.profile.name) names.add(d.profile.name.toLowerCase());
        localStorage.setItem(keyOf(id), JSON.stringify(d));
        index.ids.push(id);
        ids.push(id);
      }
    }
    localStorage.setItem(PLAYERS_KEY, JSON.stringify(index));
  } catch { /* storage full or blocked: keep whatever could be written */ }
  load();
  return ids;
}

// text code: "CHISPA1z." + base64url(deflate-raw(JSON)) or "CHISPA1j." + base64url(JSON) when the
// browser can't compress. Letters, digits, '-' and '_' only, so it survives notes and chat apps.
const CODE_RE = /^CHISPA1([zj])\.([A-Za-z0-9_-]+)$/;
const toB64u = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
async function pipe(bytes: Uint8Array, stream: TransformStream<Uint8Array, Uint8Array>, max = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let len = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    len += value.length;
    if (len > max) { reader.cancel().catch(() => {}); throw new Error('tooBig'); }
    chunks.push(value);
  }
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined' && typeof (Blob.prototype as any).stream === 'function';

/** Packs a backup into a copy-and-paste text code. `compress: false` forces the plain fallback. */
export async function encodeBackupCode(b: BackupFile | string, opts: { compress?: boolean } = {}): Promise<string> {
  const bytes = new TextEncoder().encode(typeof b === 'string' ? b : JSON.stringify(b));
  if (opts.compress !== false && canCompress()) {
    try { return `CHISPA1z.${toB64u(await pipe(bytes, new CompressionStream('deflate-raw' as CompressionFormat)))}`; } catch { /* fall back below */ }
  }
  return `CHISPA1j.${toB64u(bytes)}`;
}

/** Unpacks a text code into backup JSON text (to pass to readBackup). Never throws. */
export async function decodeBackupCode(code: string): Promise<{ ok: true; text: string } | { ok: false; error: BackupError }> {
  const c = (code ?? '').replace(/\s+/g, '');
  if (!c) return { ok: false, error: 'empty' };
  if (c.length > BACKUP_MAX_BYTES) return { ok: false, error: 'tooBig' };
  // a pasted backup file (JSON) works too
  if (c.startsWith('{')) return { ok: true, text: code.trim() };
  const m = CODE_RE.exec(c);
  if (!m) return { ok: false, error: 'foreign' };
  try {
    let bytes = fromB64u(m[2]);
    if (m[1] === 'z') {
      if (!canCompress()) return { ok: false, error: 'foreign' };
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw' as CompressionFormat), BACKUP_MAX_BYTES);
    }
    if (bytes.length > BACKUP_MAX_BYTES) return { ok: false, error: 'tooBig' };
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch (e) {
    return { ok: false, error: (e as Error)?.message === 'tooBig' ? 'tooBig' : 'notJson' };
  }
}
