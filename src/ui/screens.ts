import './winextras.css';
import './winlayout.css';
import { uic } from './uiIcons';
import { logoImg } from './brand';
import type { UiIcon } from './uiIcons';
import { audio } from '../audio';
import { renderPrefs } from '../render/prefs';
import { ft } from './featureText';
import { inkOn } from './contrast';
import { holidaySeason } from '../season';
import type { CustomLevel, LevelData } from '../core/types';
import type { GameView } from '../game';
import { L, LANGS, NOUN, T, gendered, getLang, setLang } from '../i18n';
import { WORLDS } from '../levels/worlds';
import { COMMUNITY, communityDoneKey, communityLevelId } from '../levels/community';
import { FLASH, LEVEL_META, metaOfWorld, type LevelMeta } from '../levels/meta';
import { loadLevels, levelsNow } from '../levels/load';
import { TUTORIAL, TUTORIAL_STEPS } from '../levels/tutorial';
import { chispaSVG, type ChispaMood } from '../render/mascot';
import { canFullscreen, canInstall, install, isFullscreen, toggleFullscreen } from './device';
import { adultGate, openExternal } from './gate';
import type { TitleDemo } from './titleDemo';
import { chispa, personalize } from '../chispa';
import { noteWinTime, SKIP_TRIES, classGroup, inClassroom, nextClassTurn, createPlayer, deletePlayer, freshStart, isAdult, isExpert, keepProgress, skipAhead, skippedAhead, skipTutorial, SKIP_FROM, listPlayers, needsFreshStartOffer, notePartsUsed, playerName, save, setStars, store, switchPlayer, type AgeGroup, inDuo, setDuo, resumable, setResume } from '../storage';
import { siblingLineFor } from '../siblings';
import type { Playground } from '../levels/playgrounds';
import { CLOCK_PIECES, PIECES, STORY_ORDER } from '../storyMeta';
import { WEEKLY_STARS, currentWeekly, weekKey, type WeeklyState } from '../weekly';
import { tx } from './extraText';
import { markNewsSeen, newsDue, newsModal, type NewsTry } from './whatsNew';
import { backupDue, backupNudge } from './backupNudge';
import { PUBLIC_URL } from '../publicUrl';
import type { VideoFormat } from '../render/videoBrand';
import { isNative } from '../native';
import { canRecordVideo } from '../videoSupport';
import { shareOut } from './shareOut';
import { speak, stopSpeaking } from '../voice';
import { checkAchievements, rank, track, unseenCount, type Achievement } from '../achievements';
import { applyLook } from './look';
import { COLORS, SHOP, earned, isAvailable, isOwned, wallet } from '../shop';
import { confirmBox, focusForKeys, h, icon, modal, toast } from './dom';
import { fitPanel, pager } from './fit';
import { isOtherWay } from '../core/creative';
import { buildChallenge, challengeCheck, challengeDraftKey, challengeKey, challengeLevel, winTime, type Challenge, type ChallengeFail } from '../core/challenge';
import { editorModule, gameModule, loading, notebookModule, settingsModule, shopModule, storyModule } from './lazy';
import type { NotebookTab } from './notebook';
import type { WinMeasures } from './measuresSheet';

const app = () => document.getElementById('app')!;
let current: GameView | null = null;
let demo: TitleDemo | null = null;

export function mount(el: HTMLElement) {
  stopSpeaking();
  current?.destroy();
  current = null;
  demo?.destroy();
  demo = null;
  const root = app();
  root.innerHTML = '';
  root.append(el);
  irisOpen();
}

// ------------------------------------------------------------ iris into a level
/**
 * Going into a level, the picture closes in a circle on the card that was tapped (as the opening
 * animation ends) while the level loads, and opens again on the board: the whole game feels like
 * one cartoon. Not with "less motion". The overlay never takes taps.
 */
let lastTap = { x: innerWidth / 2, y: innerHeight / 2, t: 0 };
addEventListener('pointerdown', (e) => { lastTap = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
let irisEl: HTMLElement | null = null;
const IRIS_CLOSE_MS = 280, IRIS_OPEN_MS = 450;

function irisCircle(x: number, y: number) {
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 8;
  const wipe = h('div', { class: 'iris-wipe', 'aria-hidden': 'true' }, h('i', {}));
  wipe.style.setProperty('--x', `${x}px`); wipe.style.setProperty('--y', `${y}px`); wipe.style.setProperty('--r', `${r}px`);
  return wipe;
}

/** closes on the tap that opened the level and resolves when the screen is covered */
function irisClose(): Promise<void> {
  // only after a tap (a level opened from a link or by the app itself just appears)
  if (renderPrefs.calm || irisEl || performance.now() - lastTap.t > 1500) return Promise.resolve();
  irisEl = irisCircle(lastTap.x, lastTap.y);
  irisEl.classList.add('closing');
  document.body.append(irisEl);
  // never left closed: if no screen comes (a question first, a slow phone), it opens anyway
  const mine = irisEl;
  setTimeout(() => { if (irisEl === mine) irisOpen(); }, 1400);
  return new Promise((r) => setTimeout(r, IRIS_CLOSE_MS));
}

/** a screen was just mounted under a closed iris: open it from the middle */
function irisOpen() {
  const old = irisEl;
  if (!old) return;
  irisEl = null;
  const wipe = irisCircle(innerWidth / 2, innerHeight / 2);
  wipe.classList.add('opening');
  document.body.append(wipe);
  old.remove();
  setTimeout(() => wipe.remove(), IRIS_OPEN_MS + 50);
}

/** the screen currently shows a level (puzzle, sandbox or editor) */
export const inGame = () => !!current;
export const setCurrent = (g: GameView) => { current = g; if (import.meta.env.DEV) (window as any).__game = g; };

/** a story scene is in the game's script (the texts themselves load when one plays) */
const hasScene = (id: string) => STORY_ORDER.includes(id);
const showScene = (id: string, onDone: () => void) => { void loading(storyModule()).then((m) => m.showScene(id, onDone)); };
const showScenes = (ids: string[], onDone: () => void) => { void loading(storyModule()).then((m) => m.showScenes(ids, onDone)); };
/** where a reward or a tile leads: a notebook tab (experiments, badges), the shop or the story (their own screens) */
type NotebookDest = NotebookTab | 'shop' | 'story';
const openNotebookModule = (dest: NotebookDest | undefined, mountHere: (el: HTMLElement) => void, back: () => void) =>
  dest === 'shop'
    ? void loading(shopModule()).then((m) => m.shopScreen(mountHere, back))
    : void loading(Promise.all([notebookModule(), loadLevels()])).then(([m]) =>
      dest === 'story' ? m.storyScreen(mountHere, back) : m.notebookScreen(mountHere, back, dest));
const notebookScreen = (back: () => void, tab?: NotebookDest) => openNotebookModule(tab, mount, back);
export const settingsModal = (tab = 0) => { void loading(settingsModule()).then((m) => m.settingsModal(tab)); };
const familiesModal = () => { void loading(settingsModule()).then((m) => m.familiesModal()); };
const myLevelsScreen = () => { void loading(editorModule()).then((m) => m.myLevelsScreen()); };
/** the full data of a level of the adventure (loads the levels if they haven't arrived yet) */
const fullLevel = async (id: string) => (await loading(loadLevels())).levelById(id)!;

const starsRow = (n: number, of = 3) =>
  h('span', { class: 'stars', 'aria-label': `${n}/${of}` }, ...Array.from({ length: of }, (_, i) => h('span', { class: `st ${i < n ? 'on' : ''}`, html: icon('star') })));

const gearsRow = (n: number) =>
  h('span', { class: 'gears', title: T('difficulty'), 'aria-label': `${T('difficulty')}: ${n}/5` }, ...Array.from({ length: 5 }, (_, i) => h('span', { class: i < n ? 'on' : '' }, '⚙')));

export function worldStars(w: number) {
  return metaOfWorld(w).reduce((a, l) => a + (store().stars[l.id] ?? 0), 0);
}
const done = (lv: { id: string }) => (store().stars[lv.id] ?? 0) > 0;
function worldUnlocked(w: number) {
  if (!store().tutorialDone) return false;
  if (w === 1 || isExpert()) return true;
  // an adult who skipped the easy worlds has every world open
  if (skippedAhead()) return true;
  // a world stays open once the player has been there (new extra levels never lock progress)
  if (metaOfWorld(w).some(done) || store().scenes[`w${w}-in`]) return true;
  const prev = metaOfWorld(w - 1);
  // adults start with the first three worlds open and move on after two levels of the previous
  // one (the early worlds are easy for them); kids finish each world first
  if (isAdult()) return w <= 3 || prev.filter(done).length >= 2;
  return prev.every(done);
}
function levelUnlocked(lv: { id: string; world: number }) {
  if (isExpert()) return true;
  // adults pick any level of an open world
  if (isAdult()) return worldUnlocked(lv.world);
  const list = metaOfWorld(lv.world);
  const i = list.findIndex((m) => m.id === lv.id);
  return worldUnlocked(lv.world) && (i === 0 || done(list[i - 1]) || skippedTo(list, i));
}
/** A kid stuck on a level (SKIP_TRIES runs) may play the next one and come back later; only one
 *  level can wait at a time, and the world still needs all of them to open the next one. */
function skippedTo(list: LevelMeta[], i: number) {
  const stuck = list[i - 1];
  return i >= 1 && !done(stuck) && (store().tries[stuck.id] ?? 0) >= SKIP_TRIES && (i === 1 || done(list[i - 2]));
}
export const levelLabel = (lv: { id: string; world: number }) => `${lv.world}-${metaOfWorld(lv.world).findIndex((m) => m.id === lv.id) + 1}`;
/** the first unfinished level, for the "Continue" button */
function nextToPlay(): LevelMeta | typeof TUTORIAL | null {
  if (!store().tutorialDone) return TUTORIAL;
  // adults skim: two levels of each world in story order, then the furthest open world
  // (instead of every easy level of the first worlds)
  // (after skipping the easy worlds, from La Fábrica on)
  if (isAdult()) {
    const from = skippedAhead() ? SKIP_FROM : 1;
    const open = WORLDS.filter((w) => w.n >= from && worldUnlocked(w.n) && metaOfWorld(w.n).some((l) => !done(l))).map((w) => w.n);
    const skim = open.find((n) => metaOfWorld(n).filter(done).length < 2) ?? open[open.length - 1];
    if (skim) return metaOfWorld(skim).find((l) => !done(l)) ?? null;
  }
  return LEVEL_META.find((l) => !done(l) && levelUnlocked(l)) ?? null;
}
/** plays a level of the adventure by id, loading the levels first if needed */
async function playId(id: string) { playLevel(await fullLevel(id)); }

export function playTutorial() {
  playLevel(TUTORIAL, { tutorial: true });
}

// ------------------------------------------------------------------ extra challenges
/** the "Desafíos extra" of a level (they open once it is won); [] before the level data arrives */
const challengesOf = (id: string): Challenge[] => levelsNow()?.CHALLENGES[id] ?? [];
const challengeDone = (id: string, ch: Challenge) => !!store().challenges?.[challengeKey(id, ch)];
// the parts catalogue comes with the level data (both load on demand, see levels/load.ts)
const partShort = (t: Challenge['rule'] & { kind: 'without' }) => L(levelsNow()?.CATALOG[t.part].short).toLowerCase();
export function challengeIcon(ch: Challenge) {
  const r = ch.rule;
  return r.kind === 'without' ? '🚫' : r.kind === 'budget' ? '🧩' : r.kind === 'sparks' ? '⭐' : r.kind === 'fast' ? '⏱️' : r.kind === 'build' ? '🛠️' : r.g < 0.5 ? '🌙' : r.g > 1.5 ? '🪐' : '🌍';
}
export function challengeName(ch: Challenge) {
  const r = ch.rule;
  switch (r.kind) {
    case 'without': return T('chNameWithout', { x: partShort(r) });
    case 'budget': return r.max === 1 ? T('chNameBudget1') : T('chNameBudgetN', { n: String(r.max) });
    case 'sparks': return T('chNameSparks');
    case 'gravity': return r.g < 0.5 ? T('chNameMoon') : r.g > 1.5 ? T('chNameJupiter') : T('chNameEarth');
    case 'fast': return T('chNameFast', { n: String(r.sec) });
    case 'build': return T('chNameBuild');
  }
}
export function challengeDesc(ch: Challenge) {
  const r = ch.rule;
  switch (r.kind) {
    case 'without': return T('chDescWithout', { x: partShort(r) });
    case 'budget': return r.max === 1 ? T('chDescBudget1') : T('chDescBudget', { n: String(r.max) });
    case 'sparks': return T('chDescSparks');
    case 'gravity': return r.g < 0.5 ? T('chDescMoon') : r.g > 1.5 ? T('chDescJupiter') : T('chDescEarth');
    case 'fast': return T('chDescFast', { n: String(r.sec) });
    case 'build': return r.take.length === 1 ? T('chDescBuild1') : T('chDescBuildN', { n: String(r.take.length) });
  }
}
/** the badges on a solved level's card: one 🎯 per challenge, lit when beaten */
function challengeBadges(lv: LevelData) {
  const list = challengesOf(lv.id);
  if (!list.length || !done(lv)) return null;
  const n = list.filter((c) => challengeDone(lv.id, c)).length;
  const label = T('chBadge', { a: String(n), b: String(list.length) });
  return h('span', { class: `ch-badges ${n === list.length ? 'all' : ''}`, title: label, 'aria-label': label },
    ...list.map((c) => h('span', { class: `chb ${challengeDone(lv.id, c) ? 'on' : ''}`, 'aria-hidden': 'true' }, '🎯')));
}

/** Tapping a level already won: replay it (keeping the saved machine or from scratch) or take on one of its extra challenges. */
function openLevel(lv: LevelData, special?: Special) {
  const hasDraft = ((store().drafts[lv.id] as unknown[] | undefined) ?? []).length > 0;
  const chs = done(lv) ? challengesOf(lv.id) : [];
  if (!done(lv) || (!hasDraft && !chs.length)) return playLevel(lv, { special });
  let close = () => {};
  const go = (fn: () => void) => () => { close(); fn(); };
  const playRow = hasDraft
    ? [h('button', { class: 'btn', onclick: go(() => playLevel(lv, { special })) }, uic('toolbox'), T('replayKeep')),
      h('button', { class: `btn ${chs.length ? '' : 'primary'}`, onclick: go(() => { store().drafts[lv.id] = []; save(); playLevel(lv, { special }); }) }, uic('restore'), T('replayFresh'))]
    : [h('button', { class: 'btn', onclick: go(() => playLevel(lv, { special })) }, `▶ ${T('play')}`)];
  const box = h('div', { class: `panel replay ${chs.length ? 'with-ch' : ''}` },
    h('h3', {}, `${levelLabel(lv)} · ${L(lv.title)}`),
    chs.length
      ? h('div', { class: 'replay-top' }, h('p', { class: 'replay-stars with-uic' }, uic('trophy'), T('replayTitle'), ' ', starsRow(store().stars[lv.id] ?? 0), chainBest(lv.id)), h('div', { class: 'row end' }, ...playRow))
      : h('p', { class: 'replay-stars with-uic' }, uic('trophy'), T('replayTitle'), ' ', starsRow(store().stars[lv.id] ?? 0), chainBest(lv.id)),
    chs.length ? null : h('div', { class: 'row end' }, ...playRow),
    chs.length ? h('div', { class: 'ch-box' },
      h('h4', { class: 'with-uic' }, uic('rocket'), T('extraCh'), h('small', {}, ` · ${T('chChooserSub')}`)),
      h('div', { class: 'ch-list' }, ...chs.map((c) => {
        const ok = challengeDone(lv.id, c);
        return h('button', { class: `btn ch-item ${ok ? 'done' : ''}`, 'data-ch': c.id, onclick: go(() => playChallenge(lv, c)) },
          h('span', { class: 'ch-ic', 'aria-hidden': 'true' }, challengeIcon(c)),
          h('span', { class: 'ch-txt' }, h('strong', {}, challengeName(c)), h('small', {}, challengeDesc(c))),
          h('span', { class: 'ch-state' }, ok ? `✅ ${T('chDone')}` : '▶'));
      }))) : null);
  close = modal(box);
}

/** A "Desafío extra" run: the same level and GameView, with the rule applied (see core/challenge.ts). */
export async function playChallenge(lv: LevelData, ch: Challenge, opts: { back?: () => void } = {}) {
  const { GameView } = await loading(gameModule());
  const key = challengeDraftKey(lv.id, ch);
  const variant = challengeLevel(lv, ch);
  const hint = T('chHint', { d: challengeDesc(ch) });
  variant.hint = { es: hint, en: hint };
  // Chispa opens the run with the rule instead of the level's usual intro
  const intro = `${challengeIcon(ch)} ${challengeName(ch)}: ${challengeDesc(ch)}`;
  variant.intro = { es: intro, en: intro };
  const back = opts.back ?? (() => { levelsScreen(lv.world); openLevel(lv); });
  const g: GameView = new GameView({
    mode: 'puzzle', level: variant, theme: WORLDS.find((w) => w.n === lv.world)?.theme ?? 0,
    draft: store().drafts[key] as any[] | undefined,
    title: `${levelLabel(lv)} · ${challengeIcon(ch)} ${challengeName(ch)}`,
    levelLabel: levelLabel(lv),
    expert: isExpert(),
    challenge: ch,
    onExit: back,
    onChange: (mine) => { store().drafts[key] = mine; save(); },
    onWin: (_stars, sim) => {
      const fail = challengeCheck(ch, g.mine, sim);
      if (fail) return challengeFailModal(ch, fail, g, sim, back);
      const first = !challengeDone(lv.id, ch);
      const walletBefore = earned();
      const rBefore = rank().i;
      store().challenges[challengeKey(lv.id, ch)] = true; save();
      weeklyWon(lv.id, ch.id);
      if (inClassroom()) { toast(`👥 ${tx('classWin', { n: classGroup() })}`, 3000); nextClassTurn(); }
      // the engineer version is the same level with more to build: beating it also solves the level
      const solvedNow = ch.rule.kind === 'build' && !done(lv);
      if (ch.rule.kind === 'build') { setStars(lv.id, _stars); store().elegant[lv.id] ||= g.partsUsed <= ch.solution.length; save(); }
      const badges = checkAchievements(true);
      const rAfter = rank();
      const lm = levelsNow();
      const next = solvedNow && lm ? lm.LEVELS[lm.LEVELS.indexOf(lv) + 1] ?? null : null;
      challengeWinModal(lv, ch, g, first, { badges, gained: earned() - walletBefore, rankUp: rAfter.i > rBefore ? `${rAfter.icon} ${L(rAfter.name)}` : '' }, back, next);
    },
  });
  mount(g.el);
  setCurrent(g);
  if (classGroup()) toast(`👥 ${tx('classTurn', { n: classGroup() })}`, 3000);
}

function challengeFailModal(ch: Challenge, fail: ChallengeFail, g: GameView, sim: { sparksGot: number; sparksTotal: number; wonAt: number; steps: number }, back: () => void) {
  let close = () => {};
  const r = ch.rule;
  const why = fail === 'tooMany' && r.kind === 'budget' ? T('chFailTooMany', { a: String(g.partsUsed), n: String(r.max) })
    : fail === 'missedSparks' ? T('chFailSparks', { a: String(sim.sparksGot), b: String(sim.sparksTotal) })
      : fail === 'tooSlow' && r.kind === 'fast' ? T('chFailSlow', { a: winTime(sim).toFixed(1).replace('.', T('decimal')), n: String(r.sec) })
        : fail === 'usedPart' && r.kind === 'without' ? T('chFailUsedPart', { x: partShort(r) }) : challengeDesc(ch);
  const box = h('div', { class: 'panel ch-fail' },
    h('div', { class: 'exp-head' }, h('div', { class: 'mascot', html: chispaSVG(70, 'think') }),
      h('div', {}, h('div', { class: 'tag' }, `${challengeIcon(ch)} ${challengeName(ch)}`), h('h3', {}, T('chFailTitle')))),
    h('p', { class: 'ch-why' }, why),
    h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onclick: () => { close(); back(); } }, T('chSeeAll')),
      h('button', { class: 'btn primary', onclick: () => { close(); g.stop(); } }, `🔧 ${T('chRetry')}`)));
  close = modal(box, { dismissable: false });
  speak(`${T('chFailTitle')} ${why}`);
}

/** A medal of a win screen: icon, one or two words and, when the words alone don't say it, a small line of what it is.
 *  Every medal answers a tap (players tap them all): it opens what it unlocked (raised look),
 *  or, when it only tells something (flat look), it explains itself in a bubble. */
function rewardChip(ic: HTMLElement | string, title: string, cls: string, act: (() => void) | string, sub = '') {
  return h('button', { class: `reward chip ${cls} ${typeof act === 'string' ? 'info' : 'opens'}`, onclick: typeof act === 'string' ? () => toast(act) : act },
    h('span', { class: 'r-icon' }, ic), h('span', { class: 'chip-t' }, h('strong', {}, title), sub ? h('small', {}, sub) : null));
}

function challengeWinModal(lv: LevelData, ch: Challenge, g: GameView, first: boolean, unlocks: { badges: Achievement[]; gained: number; rankUp: string }, back: () => void, next: LevelData | null = null) {
  let close = () => {};
  const goNotebook = (tab: NotebookDest) => () => { close(); notebookScreen(() => levelsScreen(lv.world), tab); };
  const list = challengesOf(lv.id);
  const nDone = list.filter((c) => challengeDone(lv.id, c)).length;
  const chip = rewardChip;
  const chips = ([
    chip(challengeIcon(ch), challengeName(ch), 'ch-r', `${challengeIcon(ch)} ${challengeDesc(ch)}`, tx('chipChallengeDoneSub')),
    unlocks.rankUp ? chip(uic('trophy'), unlocks.rankUp.replace(/^\S+\s/, ''), 'rank-r', goNotebook('badges'), tx('chipRankSub')) : null,
    ...unlocks.badges.map((a) => chip(a.icon, L(a.name), `badge-r ${a.tier}`, goNotebook('badges'), tx('chipBadgeSub'))),
  ] as (HTMLElement | null)[]).filter((x): x is HTMLElement => !!x).slice(0, 3);
  const iconBtn = (ic: UiIcon, label: string, onclick: () => void) =>
    h('button', { class: 'btn icon round win-ic', 'aria-label': label, title: label, onclick }, uic(ic), h('span', { class: 'win-ic-l' }, label));
  const box = h('div', { class: 'win ch-win' },
    h('div', { class: 'win-head' },
      h('div', { class: 'mascot', html: chispaSVG(110, 'wow') }),
      h('div', { class: 'win-title' },
        h('div', { class: 'win-stars' }, h('h2', {}, T('chWon')),
          unlocks.gained ? h('button', { class: 'win-gain', title: T('shop'), 'aria-label': `${T('starsEarned', { n: String(unlocks.gained) })} · ${T('shop')}`, onclick: goNotebook('shop') }, `+${unlocks.gained}`, h('span', { html: icon('star') })) : null),
        h('p', { class: 'win-sub' }, `${levelLabel(lv)} · ${L(lv.title)} · ${nDone}/${list.length}`))),
    h('div', { class: 'win-chips' }, ...chips),
    first ? h('p', { class: 'win-hint' }, challengeDesc(ch)) : null,
    h('div', { class: 'win-actions' },
      h('div', { class: 'win-icons' },
        iconBtn('levels', T('levels'), () => { close(); levelsScreen(lv.world); }),
        iconBtn('clapper', T('watchAgain'), () => { close(); g.replay(); })),
      next
        ? h('button', { class: 'btn primary win-next', onclick: () => { close(); levelUnlockedOrWorlds(next); } }, uic('rocket'), T('next'))
        : h('button', { class: 'btn primary win-next', onclick: () => { close(); back(); } }, uic('trophy'), T('chSeeAll'))));
  close = modal(box, { dismissable: false });
  speak(`${T('chWon')} ${challengeName(ch)}`);
  setTimeout(() => focusForKeys(box.querySelector<HTMLElement>('.btn.primary')), 80);
}

// ------------------------------------------------------------------ thumbnails
const thumbCache = new Map<string, string>();
/** Renders a small picture of a level (what the kid will see) for menus. */
export function levelThumb(level: LevelData | string, w = 240): HTMLImageElement {
  const id = typeof level === 'string' ? level : level.id;
  const key = `${id}:${w}`;
  const img = h('img', { class: 'thumb', alt: '', width: w, height: Math.round(w / 1.6) }) as HTMLImageElement;
  const cached = thumbCache.get(key);
  if (cached) { img.src = cached; return img; }
  // the board renderer and (for an id) the level data load on demand: the picture fills in when ready
  void Promise.all([import('../render/renderer'), import('../core/simulation'), typeof level === 'string' ? loadLevels() : null]).then(([{ Renderer, gravityTheme }, { Simulation }, lm]) => requestAnimationFrame(() => {
    const lv = typeof level === 'string' ? lm!.levelById(level) : level;
    if (!lv) return;
    const cv = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = w * dpr; cv.height = Math.round((w / 1.6) * dpr);
    const r = new Renderer(cv, gravityTheme(lv.gravity) ?? WORLDS.find((x) => x.n === lv.world)?.theme ?? 0);
    r.dpr = dpr; r.scale = w / 1280; r.ox = 0; r.oy = 0;
    const sim = new Simulation({ parts: lv.parts, goals: lv.goals, gravity: lv.gravity, air: lv.air });
    r.draw(sim, 0, { thumb: true }, false);
    const url = cv.toDataURL('image/png');
    thumbCache.set(key, url);
    img.src = url;
  }));
  return img;
}

// ------------------------------------------------------------------ onboarding
/** First run: Chispa introduces itself, asks the name and how the player wants to play. */
export function onboardingScreen(step = 1) {
  const s = store();
  if (step === 1) {
    const input = h('input', { class: 'nameinput', maxlength: 18, value: s.profile.name, placeholder: T('namePlaceholder'), 'aria-label': T('yourName'), autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next' }) as HTMLInputElement;
    const go = () => { s.profile.name = input.value.trim().slice(0, 18); save(); onboardingScreen(2); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const el = h('main', { class: 'screen onboard with-langs' },
      h('div', { class: 'lang-switch' },
        ...LANGS.map(([l, name]) => h('button', { class: `btn small ${getLang() === l ? 'primary' : 'ghost'}`, onclick: () => { s.lang = l; save(); void setLang(l).then(() => onboardingScreen(1)); } }, name))),
      h('div', { class: 'ob-card ob-name' },
        h('div', { class: 'ob-intro' },
          h('div', { class: 'mascot big', html: chispaSVG(140) }),
          h('div', { class: 'speech' }, h('p', {}, T('obHello')), h('p', { class: 'big' }, T('obAskName')))),
        h('div', { class: 'ob-form' },
        input,
        gendered() ? h('div', { class: 'seg gender', role: 'radiogroup', 'aria-label': T('howCallYou') },
          ...(['o', 'a'] as const).map((g) => h('button', { class: `btn ob-g ${s.profile.g === g ? 'primary' : ''}`, role: 'radio', 'aria-checked': String(s.profile.g === g), onclick: () => { s.profile.name = input.value.trim().slice(0, 18); s.profile.g = g; save(); onboardingScreen(1); } }, uic('toolbox'), g === 'o' ? T('iAmO') : T('iAmA')))) : null,
        h('p', { class: 'privacy with-uic' }, uic('lock'), T('namePrivacy')),
        h('div', { class: 'row center' },
          h('button', { class: 'btn ghost', onclick: () => { s.profile.name = ''; save(); onboardingScreen(2); } }, T('skipName')),
          h('button', { class: 'btn big primary', onclick: go }, uic('rocket'), T('next'))))));
    mount(el);
    fitPanel(el.querySelector('.ob-card') as HTMLElement);
    setTimeout(() => input.focus(), 100);
    return;
  }
  // Who plays? A neutral question: both answers look the same and neither is suggested. The
  // answer is taken at face value (no check): it only tunes the interface and the reminders.
  const pick = (age: AgeGroup) => {
    s.profile.age = age;
    save();
    applyLook();
    audio.ui('pick');
    // grown-ups choose where to start: from the beginning or straight to the challenges
    if (age === 'adult') onboardingScreen(3); else finishOnboarding();
  };
  if (step === 3) {
    const from = L(WORLDS.find((w) => w.n === SKIP_FROM)?.name);
    const el = h('main', { class: 'screen onboard ob-start' },
      h('div', { class: 'ob-card wide' },
        h('div', { class: 'speech-row' },
          h('div', { class: 'mascot', html: chispaSVG(100) }),
          h('div', { class: 'speech' }, h('p', { class: 'big' }, T('obStartAsk')), h('p', {}, T('obStartSay')))),
        h('div', { class: 'modes' },
          h('button', { class: 'mode-card', 'data-start': 'top', onclick: () => { audio.ui('pick'); finishOnboarding(); } },
            h('div', { class: 'mode-emoji' }, uic('notebook')),
            h('h3', {}, T('startTop')),
            h('p', {}, T('startTopDesc'))),
          h('button', { class: 'mode-card', 'data-start': 'skip', onclick: () => { audio.ui('pick'); finishOnboarding(true); } },
            h('div', { class: 'mode-emoji' }, uic('rocket')),
            h('h3', {}, T('startSkip')),
            h('p', {}, T('startSkipDesc', { k: String(SKIP_FROM), world: from })))),
        h('p', { class: 'privacy' }, T('modeChangeLater')),
        h('button', { class: 'btn ghost', onclick: () => onboardingScreen(2) }, `◀ ${T('back')}`)));
    mount(el);
    fitPanel(el.querySelector('.ob-card') as HTMLElement);
    return;
  }
  const el = h('main', { class: 'screen onboard' },
    h('div', { class: 'ob-card wide' },
      h('div', { class: 'speech-row' },
        h('div', { class: 'mascot', html: chispaSVG(100) }),
        h('div', { class: 'speech' }, h('p', { class: 'big' }, personalize(T('obNice'))), h('p', {}, T('obWhoPlays')))),
      h('div', { class: 'modes' },
        h('button', { class: 'mode-card', onclick: () => void pick('kid') },
          h('div', { class: 'mode-emoji' }, uic('players')),
          h('h3', {}, T('ageKid')),
          h('p', {}, T('ageKidDesc'))),
        h('button', { class: 'mode-card', onclick: () => void pick('adult') },
          h('div', { class: 'mode-emoji' }, uic('notebook')),
          h('h3', {}, T('ageAdult')),
          h('p', {}, T('ageAdultDesc')))),
      h('p', { class: 'privacy' }, T('modeChangeLater')),
      h('button', { class: 'btn ghost', onclick: () => onboardingScreen(1) }, `◀ ${T('back')}`)));
  mount(el);
  fitPanel(el.querySelector('.ob-card') as HTMLElement);
}

// ------------------------------------------------------------------ weekly challenge + level creator
type WithWeekly = ReturnType<typeof store> & { weekly?: WeeklyState };
const ws = () => store() as WithWeekly;
/** this week's challenge, or null before the first win (needs the level data, see levelsNow) */
function weeklyNow(): WeeklyState | null {
  const lv = levelsNow();
  if (!lv) return ws().weekly?.week === weekKey() ? ws().weekly! : null;
  const won = LEVEL_META.filter(done).map((l) => l.id);
  const w = currentWeekly(ws().weekly, lv.CHALLENGES, won, (l, c) => !!store().challenges?.[challengeKey(l, c)]);
  if (w && (ws().weekly?.week !== w.week || ws().weekly?.level !== w.level || ws().weekly?.ch !== w.ch)) { ws().weekly = w; save(); }
  return w;
}
/** beating the week's challenge: bonus stars, once */
function weeklyWon(levelId: string, chId: string) {
  const w = ws().weekly;
  if (!w || w.done || w.week !== weekKey() || w.level !== levelId || w.ch !== chId) return;
  w.done = true;
  store().stats.weeklyStars = (store().stats.weeklyStars ?? 0) + WEEKLY_STARS;
  track('weekly', 1);
  save();
  setTimeout(() => toast(`🎯 ${tx('weeklyWon', { n: WEEKLY_STARS })}`, 4500), 900);
}
function weeklyCard() {
  const w = weeklyNow();
  const meta = w ? LEVEL_META.find((l) => l.id === w.level) : undefined;
  const ch = w ? challengesOf(w.level).find((c) => c.id === w.ch) : undefined;
  const open = !!w && !!meta;
  const go = async () => {
    const w = weeklyNow();
    if (!w) { toast(tx('weeklyLocked')); return; }
    const lm = await loading(loadLevels());
    const lv = lm.levelById(w.level);
    const c = lm.CHALLENGES[w.level]?.find((x) => x.id === w.ch);
    if (lv && c) void playChallenge(lv, c, { back: () => worldsScreen() });
  };
  const card = h('button', { class: `world weekly-card ${open ? (w!.done ? 'done' : 'next') : 'locked'}`, style: { '--wc': '#ef476f' }, onclick: () => void go() },
    h('div', { class: 'wart' }, meta ? levelThumb(meta.id, 300) : h('div', { class: 'thumb sandbox-art', 'aria-hidden': 'true' }, h('span', {}, '🎯')), open ? null : h('div', { class: 'wlock' }, uic('lock'))),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `🎯 ${tx('weeklyTitle')}`),
      h('div', { class: 'wname' }, meta ? (ch ? `${challengeIcon(ch)} ${challengeName(ch)}` : L(meta.title)) : tx('weeklyLocked')),
      // the level, short (the rule is the card's name; its long description would stretch the card)
      h('div', { class: 'wtopic' }, meta ? `${levelLabel(meta)} · ${L(meta.title)}` : ''),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, !open ? uic('lock') : w!.done ? `✅ ${tx('weeklyDone')}` : tx('weeklyBonus', { n: WEEKLY_STARS })))));
  // the challenges come with the level data: once it is here, the card fills in
  // (in place: the carousel keeps track of this very element)
  if (!levelsNow()) void loadLevels().then(() => {
    if (!card.isConnected) return;
    const fresh = weeklyCard();
    card.className = fresh.className;
    card.replaceChildren(...fresh.childNodes);
  }).catch(() => {});
  return card;
}
/** "Fiestas en el taller": the holiday season's three levels, from a little sheet */
function holidayCard() {
  const go = async () => {
    const lm = await loading(loadLevels());
    let close = () => {};
    const row = (lv: LevelData) => h('button', { class: `btn holiday-lv ${done(lv) ? 'done' : ''}`, onclick: () => { close(); playLevel(lv, { special: { kind: 'holiday', next: null }, onBack: () => worldsScreen() }); } },
      levelThumb(lv, 160), h('span', { class: 'hl-t' }, L(lv.title)), starsRow(store().stars[lv.id] ?? 0));
    close = modal(h('div', { class: 'panel holiday-sheet' }, h('h3', {}, `🎄 ${ft('holidayTitle')}`), h('p', {}, ft('holidayText')),
      h('div', { class: 'holiday-row' }, ...lm.HOLIDAY_LEVELS.map(row))));
  };
  const got = ['x1', 'x2', 'x3'].reduce((a, id) => a + (store().stars[id] ?? 0), 0);
  return h('button', { class: 'world holiday-card', style: { '--wc': '#d62839' }, onclick: () => void go() },
    h('div', { class: 'wart' }, h('div', { class: 'thumb sandbox-art holiday-art', 'aria-hidden': 'true' }, h('span', {}, '🎄'), h('i', {}, '🎁'), h('i', {}, '⛄'), h('i', {}, '🔔'))),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `🎄 ${ft('holidayTag')}`),
      h('div', { class: 'wname' }, ft('holidayTitle')),
      h('div', { class: 'wtopic' }, ft('holidayTopic')),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, h('span', { html: icon('star') }), ` ${got}/9`))));
}

function communityCard() {
  const total = COMMUNITY.reduce((a, c) => a + c.levels.length, 0);
  const won = COMMUNITY.reduce((a, ch) => a + ch.levels.filter((_, i) => store().seen[communityDoneKey(communityLevelId(ch, i))]).length, 0);
  return h('button', { class: 'world community-card', style: { '--wc': '#2a9d8f' }, 'aria-label': ft('communityTitle'),
    onclick: () => void loading(editorModule()).then((m) => m.communityScreen()) },
    h('div', { class: 'wart' }, h('div', { class: 'thumb sandbox-art community-art', 'aria-hidden': 'true' }, h('span', {}, '🌍'), h('i', {}, '🧩'), h('i', {}, '💌'), h('i', {}, '⭐'))),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `🌍 ${ft('communityTitle')}`),
      h('div', { class: 'wname' }, ft('communityName')),
      h('div', { class: 'wtopic' }, ft('communityTopic')),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, `${won === total ? '✅' : '▶'} ${won}/${total}`))));
}

function creatorCard() {
  const free = store().tutorialDone;
  const n = store().custom.length;
  return h('button', { class: `world creator-card ${free ? '' : 'locked'}`, style: { '--wc': '#8e7dff' }, 'aria-label': tx('creatorTitle'),
    onclick: () => (free ? myLevelsScreen() : toast(personalize(T('tutorialFirst')))) },
    h('div', { class: 'wart' }, h('div', { class: 'thumb sandbox-art creator-art', 'aria-hidden': 'true' }, h('span', {}, '✏️'), h('i', {}, '📐'), h('i', {}, '🔗'), h('i', {}, '⭐')),
      free ? null : h('div', { class: 'wlock' }, uic('lock'))),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `✏️ ${tx('creatorTitle')}`),
      h('div', { class: 'wname' }, tx('creatorName')),
      h('div', { class: 'wtopic' }, tx('creatorTopic')),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, free ? (n ? `📁 ${n}` : '▶') : uic('lock')))));
}

// ------------------------------------------------------------------ title
/** After the name and who plays: straight to the guided tutorial (about a minute; it can be
 *  skipped). It is the only place that shows how to place, turn and stretch a part. */
function finishOnboarding(skip = false) {
  const s = store();
  s.profile.mode = 'explorer';
  s.profile.onboarded = true;
  // everything is new for a new player: the next "what's new" is the one after this version
  markNewsSeen();
  save();
  // a grown-up who goes straight to the challenges: every world opens and the cover offers La Fábrica
  if (skip) { skipAhead(); titleScreen(); return; }
  playTutorial();
}

/** "Saltear los mundos fáciles" (grown-ups, from the worlds map): every world opens, nothing is lost */
function offerSkip() {
  let close = () => {};
  const go = () => { close(); skipAhead(); toast(T('skipDone')); worldsScreen(); };
  close = modal(h('div', { class: 'panel skip-ask' },
    h('h3', {}, T('skipAskTitle')),
    h('p', {}, T('skipAsk')),
    h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onclick: () => close() }, T('skipNo')),
      h('button', { class: 'btn primary', onclick: go }, T('skipYes')))));
}
/** the worlds map offers grown-ups to skip the easy worlds while some world is still closed */
const skipOffered = () => isAdult() && !inClassroom() && !skippedAhead() && store().tutorialDone && WORLDS.some((w) => !worldUnlocked(w.n));

/** Re-applies the current player's preferences after switching profiles. */
function enterPlayer() {
  const s = store();
  void setLang(s.lang).then(() => {
    audio.soundOn = s.sound;
    audio.setMusic(s.music);
    applyLook();
    titleScreen();
  });
}

export function playersModal() {
  let close = () => {};
  const list = h('div', { class: 'players' });
  for (const pl of listPlayers()) {
    list.append(h('div', { class: `player ${pl.current ? 'on' : ''}` },
      h('button', { class: 'player-pick', onclick: () => { close(); switchPlayer(pl.id); enterPlayer(); } },
        h('span', { class: 'pmascot', html: chispaSVG(52, 'happy', { color: COLORS[pl.look.color] ?? COLORS.orange, hat: pl.look.hat }) }),
        h('span', { class: 'pname' }, pl.name || T('noName')),
        h('span', { class: 'pstars' }, `⭐ ${pl.stars}`),
        pl.current ? h('span', { class: 'pnow' }, T('playingNow')) : null),
      listPlayers().length > 1 ? h('button', { class: 'btn icon tiny danger', 'aria-label': T('delete'), title: T('delete'), onclick: async () => {
        close();
        if (await confirmBox(T('confirmDeletePlayer', { n: pl.name || T('noName') }), T('delete'), T('back'))) { deletePlayer(pl.id); enterPlayer(); }
        else playersModal();
      } }, uic('trash')) : null));
  }
  const box = h('div', { class: 'panel' },
    h('h3', { class: 'with-uic' }, uic('players'), T('whoPlays')),
    list,
    h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: () => { close(); createPlayer(); onboardingScreen(1); } }, `➕ ${T('newPlayer')}`)));
  close = modal(box);
}

/** the Great Invention piece (or Great Clock piece) a world hides */
const pieceOf = (w: number) => PIECES[w] ?? CLOCK_PIECES[w];
const worldComplete = (w: number) => metaOfWorld(w).every(done) || !!store().scenes[`w${w}-out`];
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Shop items that became affordable since the shop was last opened from the title (red dot). */
const affordable = () => SHOP.filter((it) => !isOwned(it) && isAvailable(it) && it.price <= wallet());
const newAffordable = () => affordable().filter((it) => !store().seen[`shop:${it.key}`]);
function openShop() {
  for (const it of affordable()) store().seen[`shop:${it.key}`] = true;
  save();
  notebookScreen(() => titleScreen(), 'shop');
}

/** What Chispa says on the title screen, most useful first: tapping Chispa goes to the next one. */
/** Chispa falls asleep on the title screen after this long without a touch */
const SLEEP_AFTER_MS = 25000;

function hostLines(next: { world: number } | null): string[] {
  const s = store();
  if (!s.tutorialDone) return [chispa('hostTutorial'), chispa('hostTap')];
  const out: string[] = [];
  // a grown-up still in the easy worlds: first of all, that they can skip them
  if (skipOffered() && (!next || next.world <= 3)) out.push(personalize(T('adHostSkip')));
  let later = '';
  if (!next) out.push(chispa('hostAllDone'));
  else {
    const left = metaOfWorld(next.world).filter((l) => !done(l)).length;
    const pc = pieceOf(next.world);
    const world = WORLDS.find((x) => x.n === next.world);
    const line = pc
      ? chispa(left === 1 ? 'hostPieceOne' : 'hostPieceMany', { k: left, piece: L(pc.name) })
      : chispa(left === 1 ? 'hostWorldOne' : 'hostWorldMany', { k: left, world: lowerFirst(L(world?.name)) });
    if (left <= 3) out.push(line); else later = line;
  }
  const un = unseenCount();
  if (un) out.push(chispa(un === 1 ? 'hostNotebookOne' : 'hostNotebookMany', { k: un }));
  const buy = newAffordable().sort((a, b) => b.price - a.price)[0];
  if (buy) out.push(chispa('hostShop', { item: L(buy.label) }));
  if (later) out.push(later);
  // the at-home experiment tips need the level texts: only once they have arrived
  const homeLv = (levelsNow()?.LEVELS ?? []).filter((l) => done(l) && !s.tried[l.id]);
  if (homeLv.length) {
    const lv = homeLv[Math.floor(Math.random() * homeLv.length)];
    const txt = L(lv.concept.home);
    out.push(txt.length <= 120 ? chispa('hostHome', { home: txt }) : chispa('hostHomeShort', { home: lowerFirst(L(lv.concept.title)) }));
  }
  out.push(chispa('hello'));
  return out;
}
let hostTurn = 0;

/** The big "Continue" card: the next level's picture, where it is and its stars. */
function heroCard(next: LevelMeta | typeof TUTORIAL | null, resume?: LevelMeta) {
  const art = (lv: LevelData | string) => h('span', { class: 'hero-art' }, levelThumb(lv, 260), h('span', { class: 'hero-play', html: icon('play') }));
  if (resume) {
    // the machine left half-built when the app closed: the same card, straight back to it
    const w = WORLDS.find((x) => x.n === resume.world);
    return h('button', { class: 'hero resume', style: { '--wc': w?.color ?? '#7bc96f' }, onclick: () => void playId(resume.id) },
      art(resume.id),
      h('span', { class: 'hero-body' },
        h('span', { class: 'hero-kicker' }, `${w?.emoji ?? ''} ${L(w?.name)}`),
        h('span', { class: 'hero-title' }, `🔧 ${ft('resumeBuild')}`),
        h('span', { class: 'hero-level' }, `${levelLabel(resume)} · ${L(resume.title)}`),
        starsRow(store().stars[resume.id] ?? 0)));
  }
  if (next === TUTORIAL) {
    return h('button', { class: 'hero tutorial', onclick: () => playTutorial() },
      art(TUTORIAL),
      h('span', { class: 'hero-body' },
        h('span', { class: 'hero-kicker' }, `🎓 ${T('tutorial')}`),
        h('span', { class: 'hero-title' }, T('play')),
        h('span', { class: 'hero-level' }, T('heroTutorial'))));
  }
  if (!next) {
    return h('button', { class: 'hero', onclick: () => worldsScreen() },
      art(LEVEL_META[LEVEL_META.length - 1].id),
      h('span', { class: 'hero-body' },
        h('span', { class: 'hero-kicker' }, uic('trophy'), ` ${T('allDone')}`),
        h('span', { class: 'hero-title' }, T('worlds')),
        h('span', { class: 'hero-level' }, T('allDoneSub'))));
  }
  const w = WORLDS.find((x) => x.n === next.world);
  return h('button', { class: 'hero', style: { '--wc': w?.color ?? '#7bc96f' }, onclick: () => void playId(next.id) },
    art(next.id),
    h('span', { class: 'hero-body' },
      h('span', { class: 'hero-kicker' }, `${w?.emoji ?? ''} ${L(w?.name)}`),
      h('span', { class: 'hero-title' }, T('continue')),
      h('span', { class: 'hero-level' }, `${levelLabel(next)} · ${L(next.title)}`),
      starsRow(store().stars[next.id] ?? 0)));
}

/** Great Invention pieces (and the Great Clock's once the lab is done) plus the star wallet. The
 * inventor rank lives in the notebook: a lone icon here looked like a button that did nothing. */
function progressStrip() {
  const piece = (w: string, pc: { icon: string; name: { es: string; en: string } }) => {
    const on = worldComplete(+w);
    return h('span', { class: `gi ${on ? 'on' : ''}`, title: L(pc.name), role: 'img', 'aria-label': `${L(pc.name)}${on ? ' ✓' : ''}` }, pc.icon);
  };
  const clock = worldComplete(7);
  const inventionDone = Object.keys(PIECES).every((w) => worldComplete(+w));
  return h('div', { class: 'home-progress', role: 'group', 'aria-label': T('yourProgress') },
    // once the second arc starts, the finished Great Invention folds into one badge to make room
    clock && inventionDone
      ? h('span', { class: 'hp-set', title: T('greatInvention') }, h('span', { class: 'gi on all', role: 'img', 'aria-label': `${T('greatInvention')} ✓` }, '🔧', h('b', { 'aria-hidden': 'true' }, '✓')))
      : h('span', { class: 'hp-set', title: T('greatInvention') }, ...Object.entries(PIECES).map(([w, pc]) => piece(w, pc))),
    clock ? h('span', { class: 'hp-set clock', title: T('greatClock') }, h('span', { class: 'hp-sep', 'aria-hidden': 'true' }, '🕰️'), ...Object.entries(CLOCK_PIECES).map(([w, pc]) => piece(w, pc))) : null,
    h('span', { class: 'hp-wallet', title: T('starsToSpend'), 'aria-label': `${T('starsToSpend')}: ${wallet()}` }, h('span', { html: icon('star') }), ` ${wallet()}`));
}

export function titleScreen() {
  if (!store().profile.onboarded) return onboardingScreen(1);
  const next = nextToPlay();
  // a machine left half-built when the app closed (the system can close it in the background)
  const resumeId = resumable();
  const resume = resumeId ? LEVEL_META.find((l) => l.id === resumeId && levelUnlocked(l)) : undefined;
  checkAchievements(true);
  const unseen = unseenCount();
  const shopNew = newAffordable().length > 0;
  const canvas = h('canvas', { class: 'title-demo', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const sparkles = h('div', { class: 'sparkles', 'aria-hidden': 'true' },
    ...Array.from({ length: 10 }, (_, i) => h('span', { style: { left: `${45 + ((i * 71) % 55)}%`, animationDelay: `${(i * 0.7) % 6}s`, animationDuration: `${6 + (i % 4)}s` } })));
  const tile = (ic: UiIcon, label: string, onclick: () => void, dot?: HTMLElement | null) =>
    h('button', { class: `tile tile-${ic}`, onclick }, h('span', { class: 'tile-ic' }, uic(ic), dot ?? null), h('span', { class: 'tile-lb' }, label));

  // Chispa, the host: a line picked from the player's state; tapping changes mood and line
  const lines = hostLines(next);
  let li = hostTurn++ % lines.length;
  const moods: ChispaMood[] = ['wow', 'wink', 'happy', 'think'];
  let mi = 0;
  const say = h('p', { class: 'host-say', 'aria-live': 'polite' }, lines[li]);
  const body = h('span', { class: 'host-body', html: chispaSVG(150, 'happy') });
  // each tap: a different little move; many taps in a row make Chispa dizzy; left alone she falls asleep
  const MOVES = ['squash', 'hop', 'spin', 'wiggle'];
  let mv = 0, taps: number[] = [], asleep = false, busyUntil = 0;
  const react = (cls: string, mood: ChispaMood) => {
    body.innerHTML = chispaSVG(150, mood);
    body.classList.remove(...MOVES, 'dizzy', 'asleep'); void body.offsetWidth; body.classList.add(cls);
  };
  const host = h('button', { class: 'host-chispa', 'aria-label': T('tapChispa'), onclick: () => {
    if (performance.now() < busyUntil) return;
    const now = performance.now();
    taps = [...taps.filter((t) => now - t < 2200), now];
    if (taps.length >= 4 && !renderPrefs.calm) {
      taps = [];
      busyUntil = now + 2000;
      react('dizzy', 'dizzy');
      say.textContent = chispa('hostDizzy');
      audio.react('dizzy');
      speak(say.textContent);
      setTimeout(() => { if (body.isConnected) react('squash', 'happy'); }, 2000);
      return;
    }
    li = (li + 1) % (lines.length + 1);
    const line = li === lines.length ? chispa('hostTap') : lines[li];
    say.textContent = line;
    react(MOVES[mv++ % MOVES.length], moods[mi++ % moods.length]);
    audio.fx({ kind: 'boing', x: 0, y: 0 });
    speak(line);
  } }, body);
  const zzz = h('span', { class: 'host-zzz', 'aria-hidden': 'true' }, h('i', {}, 'z'), h('i', {}, 'z'), h('i', {}, 'Z'));
  body.append(zzz);
  let idle = 0;
  const sleepSoon = () => { clearTimeout(idle); idle = window.setTimeout(fallAsleep, SLEEP_AFTER_MS); };
  const fallAsleep = () => {
    if (!body.isConnected || document.querySelector('.modal') || renderPrefs.calm) return;
    asleep = true;
    react('asleep', 'sleep');
    body.append(zzz);
    say.textContent = chispa('hostSleep');
    audio.react('snore');
  };
  const wake = () => {
    if (!body.isConnected) { document.removeEventListener('pointerdown', wake, true); document.removeEventListener('keydown', wake, true); clearTimeout(idle); return; }
    if (asleep) {
      asleep = false;
      busyUntil = performance.now() + 500; // the tap that woke her doesn't also tickle her
      react('hop', 'wow');
      say.textContent = chispa('hostWake');
      audio.react('wake');
      speak(say.textContent);
    }
    sleepSoon();
  };
  document.addEventListener('pointerdown', wake, true);
  document.addEventListener('keydown', wake, true);
  sleepSoon();
  // the comic tail: from the bubble's left edge down-left to Chispa's face, far below the antenna
  const tail = h('span', { class: 'host-tail', 'aria-hidden': 'true', html: '<svg viewBox="0 0 30 40" preserveAspectRatio="none"><path d="M30 2 L0 40 L30 24" fill="#fff" stroke="#2d2347" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' });
  // the live machine is a backdrop now: the hint only shows where enough of it is visible (wide screens)
  const hint = h('div', { class: 'demo-hint', 'aria-hidden': 'true' }, `👆 ${T('tapToTry')}`);
  canvas.addEventListener('pointerdown', () => { audio.unlock(); demo?.restart(); hint.classList.add('gone'); });

  const panel = h('div', { class: 'home-panel' },
    heroCard(next, resume),
    h('nav', { class: 'tiles', 'aria-label': T('appName') },
      tile('map', T('worlds'), () => worldsScreen()),
      tile('notebook', T('notebookShort'), () => notebookScreen(() => titleScreen()), unseen ? h('span', { class: 'dot', 'aria-label': String(unseen) }, unseen > 99 ? '99+' : String(unseen)) : null),
      // the level editor is paused for now (myLevelsScreen stays in the code); the free workshop lives on the worlds screen
      tile('shop', T('shop'), () => openShop(), shopNew ? h('span', { class: 'dot', title: T('newInShop'), 'aria-label': T('newInShop') }, '!') : null)),
    progressStrip());
  const el = h('main', { class: 'screen home' },
    canvas, h('div', { class: 'home-veil', 'aria-hidden': 'true' }), sparkles, hint,
    h('header', { class: 'home-top' }, homeLogo()),
    h('div', { class: 'home-main' },
      h('div', { class: 'host' }, h('div', { class: 'host-bubble' }, say, tail), host),
      panel),
    h('button', { class: 'btn icon round home-gear', 'aria-label': T('moreOptions'), title: T('moreOptions'), onclick: () => optionsSheet() }, uic('gear')),
    h('footer', { class: 'home-foot' }, h('p', { class: 'dedication' }, T('dedication')),
      // which version this is, for testers and families who write in
      h('p', { class: 'home-ver' }, `v${__APP_VERSION__}`)),
  );
  mount(el);
  audio.setTheme(-1); // back to the title tune after a level
  fitPanel(panel, { margin: 0, min: 0.6 });
  // the live machine (physics engine + board renderer) is not in the first download: the menu
  // shows right away and the machine starts behind it as soon as its code arrives
  void import('./titleDemo').then(({ TitleDemo }) => {
    if (!canvas.isConnected || demo) return;
    demo = new TitleDemo(canvas, () => {
      const right = panel.getBoundingClientRect().right;
      return { menu: right, host: right };
    });
  }, () => {});
  // the level data follows in the background, so the next tap doesn't wait for it
  void loadLevels().catch(() => {});
  setTimeout(() => { if (say.isConnected) speak(lines[li]); }, 600);
  if (needsFreshStartOffer()) setTimeout(freshStartOffer, 400);
  // after an update, once: what's new (one notice at a time, and not for a family that came from a shared challenge)
  else if (newsDue() && !cameFromChallenge()) setTimeout(() => { if (say.isConnected && !document.querySelector('.modal')) newsModal(tryNews); }, 700);
  // a month without a copy of real progress: one gentle reminder for the grown-ups (at most every two weeks)
  else if (backupDue() && !cameFromChallenge()) setTimeout(() => { if (say.isConnected && !document.querySelector('.modal')) backupNudge(); }, 900);
}

/** "Probalo" on a novelty: straight to it */
export function tryNews(t: NewsTry) {
  if (t === 'story') { void loading(storyModule()).then((m) => m.showScene('prologue', () => titleScreen(), { replay: true })); return; }
  if (t === 'sandbox') { void sandboxScreen(); return; }
  void loading(loadLevels()).then(({ levelById, CHALLENGES }) => {
    // the Moon: the first level's trip there; engineer mode: the first level that has one
    const id = t === 'space' ? 'w1-1' : 'w1-6';
    const lv = levelById(id);
    const ch = t === 'space' ? CHALLENGES[id]?.find((c) => c.id === 'moon') : buildChallenge(CHALLENGES[id]);
    if (lv && ch) void playChallenge(lv, ch, { back: () => (t === 'space' ? titleScreen() : levelsScreen(1)) });
  });
}

/** The game's logo on the cover: one line over the menu, popping in. */
function homeLogo() {
  return h('h1', { class: 'home-logo' }, logoImg('line', 'il'));
}

/** The ⚙️ corner menu: settings, fullscreen, install, backup and (behind the parental gate) the families section. */
function optionsSheet() {
  let close = () => {};
  const item = (emoji: string | Node, label: string, fn: () => void, cls = '') =>
    h('button', { class: `btn sheet-item ${cls}`, onclick: () => { close(); fn(); } }, h('span', { class: 'sheet-ic', 'aria-hidden': 'true' }, emoji), h('span', {}, label));
  const items: HTMLElement[] = [
    item(uic('players'), `${T('whoPlays')} · ${playerName() || T('noName')}`, () => playersModal()),
    item(uic('gear'), T('settings'), () => settingsModal()),
    // two on one device: one builds, the other guesses (src/ui/duo.ts)
    item('👫', inDuo() ? `${ft('duoItem')} ✓` : ft('duoItem'), () => duoModal(), 'duo-item'),
  ];
  if (canFullscreen()) items.push(isFullscreen() ? item(uic('fullscreen'), T('exitFullscreen'), () => toggleFullscreen()) : item(uic('fullscreen'), T('fullscreen'), () => toggleFullscreen()));
  if (canInstall()) items.push(item(uic('install'), T('installApp'), async () => { if (await install()) toast(`📲 ${T('installed')}`); }, 'install-btn'));
  // backup can share files out of the app and overwrite progress: grown-ups only
  items.push(item(uic('backup'), T('backup'), async () => {
    if (!(await adultGate('backup'))) return;
    try { (await import('./backup')).openBackup(); } catch { toast(T('backupSoon')); }
  }));
  items.push(item(uic('family'), T('families'), () => familiesModal()));
  // comments for the game's author: the grown-up's mail app opens, nothing is sent by the game
  items.push(item(uic('letter'), tx('fbItem'), () => { const n = nextToPlay(); void import('./feedback').then((m) => m.sendFeedback(n && n.world ? levelLabel(n) : '')); }, 'fb-item'));
  const box = h('div', { class: 'panel sheet' }, h('h3', { class: 'with-uic' }, uic('gear'), T('moreOptions')), h('div', { class: 'sheet-list' }, ...items));
  close = modal(box);
}

/** "Jugar de a dos": what it is, the points so far, and on/off */
function duoModal() {
  let close = () => {};
  const d = store().duo;
  const box = h('div', { class: 'panel duo-sheet' },
    h('h3', {}, `👫 ${ft('duoItem')}`),
    h('p', {}, ft('duoHelp')),
    d ? h('p', { class: 'duo-now' }, `${ft('duoScore')}: ${ft('duoBlue')} ${d.score[0]} · ${ft('duoOrange')} ${d.score[1]}`) : null,
    h('div', { class: 'row end' },
      d ? h('button', { class: 'btn', onclick: () => { setDuo(false); close(); titleScreen(); } }, ft('duoStop')) : null,
      h('button', { class: 'btn primary', onclick: () => { setDuo(true); close(); titleScreen(); toast(`👫 ${ft('duoBuilds', { who: ft('duoBlue') })}`, 2600); } }, d ? `🔄 ${ft('duoStart')}` : ft('duoStart'))));
  close = modal(box);
}

/** "¿Te gustó este mundo?": one tap after finishing a world (stays on this device: the families panel
 *  shows it, and the comments e-mail can carry it). Skipping is always fine. */
function rateWorld(world: number, then: () => void) {
  let close = () => {};
  const w = WORLDS.find((x) => x.n === world);
  const pick = (v: number) => { const s = store(); s.ratings = { ...(s.ratings ?? {}), [world]: v }; save(); audio.ui('pick'); close(); then(); };
  const faces: [number, string, string][] = [[3, '😀', tx('rate3')], [2, '😐', tx('rate2')], [1, '☹️', tx('rate1')]];
  const box = h('div', { class: 'panel rate' },
    h('div', { class: 'exp-head' }, h('div', { class: 'mascot', html: chispaSVG(64, 'happy') }),
      h('h3', {}, tx('rateTitle', { w: `${w?.emoji ?? ''} ${L(w?.name)}` }))),
    h('div', { class: 'rate-row', role: 'group', 'aria-label': tx('rateTitle', { w: L(w?.name) }) },
      ...faces.map(([v, face, label]) => h('button', { class: 'btn rate-btn', 'data-rate': String(v), 'aria-label': label, title: label, onclick: () => pick(v) },
        h('span', { class: 'rate-face', 'aria-hidden': 'true' }, face), h('span', { class: 'rate-l' }, label)))),
    h('div', { class: 'row end' }, h('button', { class: 'btn ghost rate-skip', onclick: () => { close(); then(); } }, T('skip'))));
  close = modal(box, { dismissable: false });
  speak(tx('rateTitle', { w: L(w?.name) }));
}

/** After a big update: lets a player restart the adventure to enjoy everything new (or keep going). */
function freshStartOffer() {
  let close = () => {};
  const box = h('div', { class: 'fresh-start' },
    h('div', { class: 'exp-head' }, h('div', { class: 'mascot', html: chispaSVG(80, 'wow') }),
      h('div', {}, h('div', { class: 'tag' }, T('bigUpdate')), h('h2', {}, personalize(T('freshTitle'))))),
    h('p', {}, T('freshWhatsNew')),
    h('p', { class: 'fresh-keep' }, uic('backup'), T('freshKeeps')),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', onclick: () => { keepProgress(); close(); } }, T('freshKeep')),
      h('button', { class: 'btn primary', onclick: () => { freshStart(); close(); titleScreen(); } }, `✨ ${T('freshGo')}`)));
  close = modal(box, { dismissable: false });
}

// ------------------------------------------------------------------ worlds
const FREE_CARD = {
  name: { es: 'Inventá lo que quieras', en: 'Invent anything you like', pt: 'Invente o que quiser', fr: 'Invente tout ce que tu veux', it: 'Inventa quello che vuoi' },
  topic: { es: 'Todas las piezas, sin reglas', en: 'Every part, no rules', pt: 'Todas as peças, sem regras', fr: 'Toutes les pièces, sans règles', it: 'Tutti i pezzi, senza regole' },
};
/** The world the pager opens on: the one to play next (from La Fábrica on, after skipping the easy
 *  worlds); 0 = the tutorial; null = everything done (the free workshop). */
function worldsStart(): number | null {
  if (!store().tutorialDone) return 0;
  const from = skippedAhead() ? SKIP_FROM : 1;
  const w = WORLDS.find((x) => x.n >= from && worldUnlocked(x.n) && metaOfWorld(x.n).some((l) => !done(l)))
    ?? WORLDS.find((x) => worldUnlocked(x.n) && metaOfWorld(x.n).some((l) => !done(l)));
  return w ? w.n : nextToPlay() ? 1 : null;
}
export function worldsScreen() {
  const total = LEVEL_META.length * 3;
  const got = LEVEL_META.reduce((a, l) => a + (store().stars[l.id] ?? 0), 0);
  const grid = h('div', { class: 'worlds' });
  // a skipped tutorial is still there to play: not ✅
  const tutDone = store().tutorialDone && !store().tutorialSkipped;
  const tutCard = h('button', { class: `world tutorial-card ink ${tutDone ? 'done' : store().tutorialDone ? '' : 'next'}`, style: { '--wc': '#ffb703' }, onclick: () => playTutorial() },
    h('div', { class: 'wart' }, levelThumb(TUTORIAL, 300)),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `🎓 ${T('tutorial')}`),
      h('div', { class: 'wname' }, T('tutorialCard')),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, tutDone ? '✅' : '▶'))));
  grid.append(tutCard);
  const startN = worldsStart();
  let startEl: HTMLElement | null = startN === 0 ? tutCard : null;
  // a world that opened since the last visit is unlocked in front of the player (once); the first
  // time this runs on a save from before, the worlds already open just count as seen
  const seen = store().seen;
  const firstLook = !Object.keys(seen).some((k) => k.startsWith('wo:'));
  const fresh = WORLDS.filter((w) => worldUnlocked(w.n) && !seen[`wo:${w.n}`]).map((w) => w.n);
  for (const n of fresh) seen[`wo:${n}`] = true;
  if (fresh.length) save();
  const unlocking = new Set(firstLook || renderPrefs.calm ? [] : fresh);
  if (unlocking.size) setTimeout(() => audio.unlockWorld(), 450);
  for (const w of WORLDS) {
    const open = worldUnlocked(w.n);
    const opening = unlocking.has(w.n);
    const levels = metaOfWorld(w.n);
    const finished = levels.filter(done).length;
    const tap = () => {
      if (open) levelsScreen(w.n);
      else toast(personalize(store().tutorialDone ? T('locked') : T('tutorialFirst')));
    };
    const card = h('button', { class: `world ${open ? '' : 'locked'} ${opening ? 'unlocking' : ''} ${w.challenge ? 'challenge' : ''} ${inkOn(w.color) ? 'ink' : ''}`, style: { '--wc': w.color }, onclick: tap },
      h('div', { class: 'wart' }, levelThumb(levels[levels.length - 1].id, 300), open && !opening ? null : h('div', { class: 'wlock' }, uic('lock'),
        ...(opening ? Array.from({ length: 10 }, (_, i) => h('i', { class: 'wl-spark', style: { '--a': `${i * 36}deg` } })) : []))),
      h('div', { class: 'wbody' },
        h('div', { class: 'wnum' }, w.challenge ? `${w.emoji} ${T('world')} ${w.n} · ${T('challenges')}` : `${w.emoji} ${T('world')} ${w.n}`),
        h('div', { class: 'wname' }, L(w.name)),
        h('div', { class: 'wtopic' }, L(w.topic)),
        h('div', { class: 'wprog' }, h('div', { class: 'bar' }, h('i', { style: { width: `${(finished / levels.length) * 100}%` } })),
          h('span', { class: 'wstars' }, h('span', { html: icon('star') }), ` ${worldStars(w.n)}/${levels.length * 3}`))));
    grid.append(card);
    if (w.n === startN) startEl = card;
  }
  // the free workshop: every part, no goals; open once the tutorial is done
  const free = store().tutorialDone;
  const freeCard = h('button', { class: `world sandbox-card ${free ? '' : 'locked'}`, style: { '--wc': '#3a86ff' }, 'aria-label': `${T('sandbox')}: ${L(FREE_CARD.name)}`,
    onclick: () => (free ? void sandboxScreen() : toast(personalize(T('tutorialFirst')))) },
    h('div', { class: 'wart' }, h('div', { class: 'thumb sandbox-art', 'aria-hidden': 'true' }, h('span', {}, '🛠️'), h('i', {}, '⚙️'), h('i', {}, '🎈'), h('i', {}, '🧲')),
      free ? null : h('div', { class: 'wlock' }, uic('lock'))),
    h('div', { class: 'wbody' },
      h('div', { class: 'wnum' }, `🛠️ ${T('sandbox')}`),
      h('div', { class: 'wname' }, L(FREE_CARD.name)),
      h('div', { class: 'wtopic' }, L(FREE_CARD.topic)),
      h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, free ? '▶' : uic('lock')))));
  grid.append(freeCard);
  if (startN === null) startEl = freeCard;
  // grown-ups in the easy worlds: "Saltear los mundos fáciles", right before the world they are on (so it is on the first page they see)
  if (skipOffered()) {
    const skip = h('button', { class: 'world skip-card', style: { '--wc': '#3d4a8f' }, 'aria-label': T('skipCardName'), onclick: () => offerSkip() },
      h('div', { class: 'wart' }, h('div', { class: 'thumb sandbox-art skip-art', 'aria-hidden': 'true' }, h('span', {}, '⏭️'), h('i', {}, '🧪'), h('i', {}, '🔭'), h('i', {}, '🕰️'))),
      h('div', { class: 'wbody' },
        h('div', { class: 'wnum' }, `⏭️ ${T('skipCardTag')}`),
        h('div', { class: 'wname' }, T('skipCardName')),
        h('div', { class: 'wtopic' }, T('skipCardTopic')),
        h('div', { class: 'wprog' }, h('span', { class: 'wstars' }, '▶'))));
    grid.insertBefore(skip, startEl && startEl !== tutCard && startEl !== freeCard ? startEl : tutCard.nextSibling);
    startEl = skip;
  }
  // the holiday season (December 1 to January 6): its three levels, first in line
  if (holidaySeason()) grid.insertBefore(holidayCard(), grid.children[1] ?? null);
  grid.append(weeklyCard(), creatorCard());
  // levels made by families and chosen by Yamil (only once there is a chapter)
  if (COMMUNITY.length && store().tutorialDone) grid.append(communityCard());
  // the story so far: the pieces found, and a tap watches the story again (its own screen)
  const strip = h('button', { class: 'gi-strip', title: T('story'), 'aria-label': `${T('story')} · ${T('greatInvention')}`, onclick: () => notebookScreen(() => worldsScreen(), 'story') },
    h('span', { class: 'gi-story' }, uic('scroll'), T('story')),
    h('span', {}, `🔧 ${T('greatInvention')}:`),
    ...Object.entries(PIECES).map(([w, pc]) => h('span', { class: `gi ${metaOfWorld(+w).every(done) || store().scenes[`w${w}-out`] ? 'on' : ''}`, title: L(pc.name) }, pc.icon)),
    // the second arc shows up once the lab is done
    ...(metaOfWorld(7).every(done) || store().scenes['w7-out'] ? [h('span', { class: 'gi-sep' }, `🕰️ ${T('greatClock')}:`),
      ...Object.entries(CLOCK_PIECES).map(([w, pc]) => h('span', { class: `gi ${metaOfWorld(+w).every(done) || store().scenes[`w${w}-out`] ? 'on' : ''}`, title: L(pc.name) }, pc.icon))] : []));
  mount(h('main', { class: 'screen' },
    topbar(T('worlds'), () => titleScreen(), h('div', { class: 'pill' }, h('span', { html: icon('star') }), ` ${got} / ${total}`)),
    strip,
    pager([...grid.children] as HTMLElement[], 'worlds', { startAt: Math.max(0, [...grid.children].indexOf(startEl ?? tutCard)) })));
}

export function topbar(title: string, back: () => void, right?: HTMLElement) {
  return h('header', { class: 'topbar' },
    h('button', { class: 'btn icon round', 'aria-label': T('back'), html: icon('back'), onclick: back }),
    h('h1', {}, title),
    right ?? h('span', {}));
}

export function levelsScreen(w: number) {
  const lm = levelsNow();
  if (!lm) { void loading(loadLevels()).then(() => levelsScreen(w)); return; }
  const { BRIEFS, levelsOfWorld, FLASH_LEVELS, FINALES } = lm;
  const world = WORLDS.find((x) => x.n === w)!;
  const grid = h('div', { class: 'levels' });
  const list = levelsOfWorld(w);
  // a special level's card: "relámpago" between the long levels, the grand finale at the end
  const specialCard = (lv: LevelData, kind: Special['kind'], open: boolean, next: LevelData | null, locked: string) => {
    const won = done(lv);
    grid.append(h('button', { class: `lvl special ${kind} ${open ? '' : 'locked'} ${open && !won ? 'next-special' : ''}`, style: { '--wc': world.color },
      onclick: () => (open ? openLevel(lv, { kind, next }) : toast(locked)) },
      h('div', { class: 'lthumb' }, levelThumb(lv, 220), h('div', { class: 'lnum' }, open ? (kind === 'flash' ? '⚡' : uic('trophy')) : uic('lock')),
        h('span', { class: 'sp-tag' }, kind === 'flash' ? tx('flashTag') : tx('finaleTag'))),
      h('div', { class: 'lname' }, (() => { const t = L(lv.title).replace(/^[^:]*:\s*/, ''); return t.charAt(0).toUpperCase() + t.slice(1); })()),
      h('div', { class: 'lmeta' }, starsRow(store().stars[lv.id] ?? 0))));
  };
  list.forEach((lv, i) => {
    const open = levelUnlocked(lv);
    const isNext = open && !done(lv);
    grid.append(h('button', { class: `lvl ${open ? '' : 'locked'} ${isNext ? 'next' : ''}`, style: { '--wc': world.color }, onclick: () => (open ? openLevel(lv) : toast(T('locked'))) },
      h('div', { class: 'lthumb' }, levelThumb(lv, 220), h('div', { class: 'lnum' }, open ? String(i + 1) : uic('lock'))),
      h('div', { class: 'lname' }, L(lv.title)),
      h('div', { class: 'lmeta' }, starsRow(store().stars[lv.id] ?? 0), store().elegant[lv.id] ? h('span', { class: 'medal', title: T('elegantMedal'), 'aria-label': T('elegantMedal') }, '🏅') : null,
        store().otherWay?.[lv.id] ? h('span', { class: 'medal', title: T('otherWayMedal'), 'aria-label': T('otherWayMedal') }, '💡') : null, challengeBadges(lv), BRIEFS[lv.id] ? gearsRow(BRIEFS[lv.id].diff) : null),
      // opt-in (Para familias): a short, friendly note about a sibling who solved it on this device
      (() => { const line = open ? siblingLineFor(lv.id, true) : null; return line ? h('span', { class: 'sib', title: siblingLineFor(lv.id) ?? line }, line) : null; })()));
    for (const f of FLASH_LEVELS.filter((x) => x.world === w && flashAfter(x.id) === i + 1))
      specialCard(f, 'flash', worldUnlocked(w) && (done(lv) || isAdult()), list[i + 1] ?? null, tx('flashLocked', { n: String(i + 1) }));
  });
  const finale = FINALES.find((x) => x.world === w);
  if (finale) specialCard(finale, 'finale', worldUnlocked(w) && list.every(done), null, tx('finaleLocked'));
  mount(h('main', { class: 'screen', style: { '--wc': world.color } },
    topbar(`${world.emoji} ${L(world.name)}`, () => worldsScreen()),
    h('p', { class: 'wsub' }, L(world.topic)),
    pager([...grid.children] as HTMLElement[], 'levels', { startAt: Math.max(0, levelsOfWorld(w).findIndex((l) => !done(l))) })));
}

// ------------------------------------------------------------------ play
/** "⛓ 9": the longest chain reaction on a level, a record to beat when playing it again */
const chainBest = (id: string) => {
  const n = store().chains?.[id] ?? 0;
  return n >= 3 ? h('span', { class: 'chain-best', title: tx('chainBestTitle'), 'aria-label': `${tx('chainBestTitle')}: ${n}` }, `⛓️ ${n}`) : null;
};

/** after which level of its world (1-based) a "relámpago" level shows */
const flashAfter = (id: string) => FLASH.find((f) => f.id === id)?.after ?? 0;

/** the special levels: a quick "relámpago" between long levels, and the grand finale of a world */
export type Special = { kind: 'flash' | 'finale' | 'holiday'; next: LevelData | null };

export function playLevel(lv: LevelData, opts: { custom?: CustomLevel; onBack?: () => void; testing?: boolean; tutorial?: boolean; special?: Special } = {}) {
  if (!opts.custom && !opts.tutorial) {
    // a family that came from a shared challenge plays the level first; the story waits for later
    // (the prologue comes first, also for a grown-up who starts further on)
    const intro = `w${lv.world}-in`;
    const firstIntro = lv.world === 1 || (hasScene(intro) && !store().scenes[intro]);
    const pending = cameFromChallenge() ? [] : [firstIntro ? 'prologue' : '', intro].filter((id) => id && hasScene(id) && !store().scenes[id]);
    if (pending.length) return showScenes(pending, () => void startLevel(lv, opts));
  }
  void startLevel(lv, opts);
}

async function startLevel(lv: LevelData, opts: { custom?: CustomLevel; onBack?: () => void; testing?: boolean; tutorial?: boolean; special?: Special }) {
  // the game itself (and the levels, for briefs and "next") load on first play
  const [[{ GameView }, { BRIEFS, LEVELS, levelsOfWorld, playgroundFor }]] = await Promise.all([loading(Promise.all([gameModule(), loadLevels()])), irisClose()]);
  const draftKey = opts.custom ? `c:${opts.custom.id}` : lv.id;
  // "🧪 Probá la pieza nueva": offered (once) on the briefing of the level that brings in a new part
  const sp = opts.special;
  const pg = !opts.custom && !opts.tutorial && !opts.testing && !sp && !done(lv) ? playgroundFor(lv.id) : undefined;
  const offerPg = !!pg && !store().seen[`pg:${lv.id}`];
  if (pg && offerPg) { store().seen[`pg:${lv.id}`] = true; save(); }
  const draft = opts.testing ? [] : (store().drafts[draftKey] as any[] | undefined);
  const back = opts.onBack ?? (() => (opts.tutorial ? titleScreen() : opts.custom ? myLevelsScreen() : levelsScreen(lv.world)));
  const engineer = !opts.custom && !opts.tutorial && !opts.testing && !sp && isAdult() ? buildChallenge(challengesOf(lv.id)) : undefined;
  // if the app closes while this level is open, the cover offers to come back to it
  const resumeId = !opts.custom && !opts.tutorial && !opts.testing && !sp ? lv.id : null;
  if (resumeId) setResume(resumeId);
  let runs = 0;
  const g = new GameView({
    mode: 'puzzle', level: lv, theme: opts.custom ? 4 : WORLDS.find((w) => w.n === lv.world)?.theme ?? 0, draft, holiday: sp?.kind === 'holiday',
    title: opts.custom ? opts.custom.name : opts.tutorial ? `🎓 ${L(lv.title)}` : sp ? `${sp.kind === 'flash' ? '⚡' : sp.kind === 'holiday' ? '🎄' : '🏆'} ${L(lv.title)}` : `${levelLabel(lv)} · ${L(lv.title)}`,
    levelLabel: opts.custom || opts.tutorial || sp ? '' : levelLabel(lv),
    brief: opts.custom || opts.tutorial || sp ? undefined : BRIEFS[lv.id],
    skipLine: !opts.custom && !opts.tutorial && !opts.testing && !sp && !isAdult() && !done(lv) && levelsOfWorld(lv.world).findIndex((l) => l.id === lv.id) < levelsOfWorld(lv.world).length - 1 ? tx('skipLine') : undefined,
    briefExtra: pg && offerPg ? { label: `${pg.icon} ${T('pgOffer')}`, onClick: () => void playgroundScreen(pg, lv, () => void startLevel(lv, opts)) } : undefined,
    // grown-ups can go straight to the harder version: the same machine with more of it to build
    engineer: engineer ? { name: challengeName(engineer), desc: challengeDesc(engineer), done: challengeDone(lv.id, engineer), onClick: () => void playChallenge(lv, engineer, { back }) } : undefined,
    turn: classGroup() && !opts.tutorial ? tx('classTurn', { n: classGroup() }) : undefined,
    turnGroup: classGroup() && !opts.tutorial ? classGroup() : undefined,
    coach: opts.tutorial ? TUTORIAL_STEPS : undefined,
    // the tutorial can always be skipped (e.g. kids who already know how to play)
    headerExtra: opts.tutorial ? h('button', { class: 'btn small ghost skip-tut', onclick: async () => {
      if (store().tutorialDone || await confirmBox(T('skipTutorialAsk'), T('skipTutorial'), T('keepTutorial'), 'primary')) {
        skipTutorial(); worldsScreen();
      }
    } }, `⏭️ ${T('skipTutorial')}`) : undefined,
    expert: isExpert(),
    onExit: () => { if (resumeId) setResume(null); back(); },
    onRun: () => {
      runs++;
      if (!opts.custom && !done(lv)) { store().tries[lv.id] = (store().tries[lv.id] ?? 0) + 1; save(); return store().tries[lv.id]; }
      return runs;
    },
    onChange: (mine) => { if (!opts.testing) { store().drafts[draftKey] = mine; save(); } },
    onWin: (stars, sim) => {
      if (resumeId) setResume(null);
      // a custom level that was won (in the editor's test or played) can be shared now, with these parts as its solution
      const custom = opts.custom;
      if (custom) void editorModule().then((m) => m.noteCustomWin(custom, g.mine));
      if (opts.tutorial) {
        const first = !store().tutorialDone;
        store().tutorialDone = true; store().tutorialSkipped = false; save();
        winModal(lv, stars, g, first ? LEVELS[0] : null, () => worldsScreen(), false, runs, false);
        return;
      }
      const wasDone = done(lv);
      // on a replay, "first try" means first try this time
      const tries = opts.custom || wasDone ? runs : store().tries[lv.id] ?? runs;
      const worldWasDone = !opts.custom && !sp && levelsOfWorld(lv.world).every(done);
      const rBefore = rank().i;
      const walletBefore = earned();
      // "Tu invento y el de Chispa": this run's numbers next to the best ones (the best time is new)
      const before = { parts: store().parts[lv.id], chain: store().chains[lv.id], time: store().times?.[lv.id] };
      const measures: WinMeasures | null = opts.custom || opts.tutorial || !lv.solution?.length ? null
        : { parts: g.partsUsed, chain: g.chainLength, time: winTime(sim), best: before };
      if (!opts.custom) { setStars(lv.id, stars); notePartsUsed(lv.id, g.partsUsed); noteWinTime(lv.id, winTime(sim)); }
      // classroom mode: well done, and the next group takes over
      if (inClassroom() && !opts.testing) { toast(`👥 ${tx('classWin', { n: classGroup() })}`, 3000); nextClassTurn(); }
      const worldNowDone = !opts.custom && !sp && !worldWasDone && levelsOfWorld(lv.world).every(done);
      if (sp && !wasDone && sp.kind !== 'holiday') track(sp.kind === 'flash' ? 'flashWins' : 'finaleWins', 1);
      const par = lv.solution?.length ?? 0;
      const elegant = !opts.custom && par > 0 && g.partsUsed <= par;
      if (elegant) { store().elegant[lv.id] = true; save(); }
      // solved in a way clearly different from the reference: real inventors do that
      const otherWay = !opts.custom && isOtherWay(g.mine, lv.solution);
      if (otherWay) { store().otherWay[lv.id] = true; save(); }
      // a longer chain reaction than ever on this level: a personal record (only worth a cheer on a replay)
      const chainN = g.chainLength, chainBefore = store().chains[lv.id] ?? 0;
      if (!opts.custom && chainN > chainBefore) { store().chains[lv.id] = chainN; save(); }
      const record = !opts.custom && wasDone && chainN > chainBefore && chainN >= 3 ? chainN : 0;
      if (opts.custom && !opts.testing) track('imported', 1);
      const firstExperiment = !opts.custom && !sp && !wasDone;
      const badges = checkAchievements(true);
      const rAfter = rank();
      const gained = earned() - walletBefore;
      winModal(lv, stars, g, opts.custom ? null : sp ? sp.next : LEVELS[LEVELS.indexOf(lv) + 1] ?? null, back, !!opts.testing, tries, worldNowDone, elegant ? par : 0, par,
        { experiment: firstExperiment, badges, rankUp: rAfter.i > rBefore ? `${rAfter.icon} ${L(rAfter.name)}` : '', gained, otherWay, record, measures },
        worldNowDone && hasScene(`w${lv.world}-out`) ? `w${lv.world}-out` : '');
    },
  });
  mount(g.el);
  setCurrent(g);
}

/** On the win screen: "a lightning level opened" after levels 3 and 6, "the grand finale opened" when the world is done. */
function specialRewards(lv: LevelData, worldDone: boolean, after: (fn: () => void) => () => void): HTMLElement[] {
  const lm = levelsNow();
  if (!lm) return [];
  const list = lm.levelsOfWorld(lv.world);
  const i = list.findIndex((l) => l.id === lv.id);
  if (i < 0) return [];
  const out: HTMLElement[] = [];
  const flash = lm.FLASH_LEVELS.find((f) => f.world === lv.world && flashAfter(f.id) === i + 1);
  if (flash && !done(flash)) out.push(h('button', { class: 'reward chip flash-r', onclick: after(() => openLevel(flash, { kind: 'flash', next: list[i + 1] ?? null })) },
    h('span', { class: 'r-icon' }, '⚡'), h('span', { class: 'chip-t' }, h('strong', {}, tx('flashTag')))));
  const finale = lm.FINALES.find((f) => f.world === lv.world);
  if (worldDone && finale && !done(finale)) out.push(h('button', { class: 'reward chip finale-r', onclick: after(() => openLevel(finale, { kind: 'finale', next: null })) },
    h('span', { class: 'r-icon' }, uic('trophy')), h('span', { class: 'chip-t' }, h('strong', {}, tx('finaleTag')))));
  return out;
}

function winModal(lv: LevelData, stars: number, g: GameView, next: LevelData | null, back: () => void, testing: boolean, tries: number, worldDone: boolean, elegantPar = 0, _par = 0, unlocks: { experiment: boolean; badges: Achievement[]; rankUp: string; gained?: number; otherWay?: boolean; record?: number; measures?: WinMeasures | null } = { experiment: false, badges: [], rankUp: '' }, outro = '') {
  let closeModal = () => {};
  // when a world is completed, its story scene plays before leaving the win screen
  const close = () => { closeModal(); };
  // a finished world: its closing scene, then (once) "¿Te gustó este mundo?"
  const rate = worldDone && !testing && !store().ratings?.[lv.world];
  const after = (fn: () => void) => () => {
    close();
    const go = rate ? () => rateWorld(lv.world, fn) : fn;
    if (outro) showScene(outro, go); else go();
  };
  const praise = testing ? T('testPassed') : chispa('win');
  const sub = testing ? '' : tries <= 1 ? chispa('winFast') : tries >= 5 ? chispa('winPersist') : '';
  // opt-in (Para familias): one friendly line about a sibling who solved this level on this device
  const sibling = testing || lv.id === TUTORIAL.id ? null : siblingLineFor(lv.id);
  // a reward opens the notebook ON TOP of the level; its back button returns to this same win screen
  const goNotebook = (tab: NotebookDest) => {
    const back = box.closest('.modal-back') as HTMLElement | null;
    back?.classList.add('hidden');
    notebookOverlay(tab, () => { back?.classList.remove('hidden'); });
  };
  const chip = rewardChip;
  const nCh = challengesOf(lv.id).length;
  // at most three, the most exciting first (the rest is in the notebook anyway)
  const chips = [
    !testing && cameFromChallenge() ? chip(uic('install'), tx('dareGetApp'), 'app-r', () => void openExternal(`${PUBLIC_URL}app.html`)) : null,
    ...specialRewards(lv, worldDone, after),
    worldDone ? chip(uic('trophy'), tx('chipWorld'), 'world-r', tx('chipWorldWhy')) : null,
    unlocks.experiment ? chip(uic('notebook'), tx('chipExperiment'), 'exp', () => goNotebook('experiments'), tx('chipExperimentSub')) : null,
    unlocks.record ? chip('⛓️', tx('chipRecord', { n: unlocks.record }), 'record-r', tx('chainCheer', { n: unlocks.record })) : null,
    unlocks.rankUp ? chip(uic('trophy'), unlocks.rankUp.replace(/^\S+\s/, ''), 'rank-r', () => goNotebook('badges'), tx('chipRankSub')) : null,
    ...unlocks.badges.map((a) => chip(a.icon, L(a.name), `badge-r ${a.tier}`, () => goNotebook('badges'), tx('chipBadgeSub'))),
    elegantPar ? chip('🏅', tx('chipElegant'), 'elegant-r', T('elegant'), tx('chipElegantSub')) : null,
    unlocks.otherWay ? chip(uic('bulb'), tx('chipOtherWay'), 'other-r', T('otherWay'), tx('chipOtherWaySub')) : null,
    !testing && unlocks.experiment && nCh ? chip(uic('rocket'), nCh === 1 ? tx('chipChallenge1') : tx('chipChallengeN', { n: nCh }), 'ch-r', after(() => openLevel(lv)), tx('chipChallengeSub')) : null,
  ].filter((x): x is HTMLElement => !!x).slice(0, 3);
  // one small line at most: the sibling note, or how to get the missing stars
  const hint = testing ? ft('winFirstDone') : sibling ?? (stars < 3 ? `⭐ ${T('moreStars')}` : '');
  // once, when the first world is done: a line for the grown-ups (recommend or rate, behind the gate)
  const askShare = !testing && worldDone && lv.world === 1 && !store().stats.askShare;
  if (askShare) { store().stats.askShare = 1; save(); }
  const iconBtn = (ic: UiIcon, label: string, cls: string, onclick: () => void, extra: Record<string, string> = {}) =>
    h('button', { class: `btn icon round win-ic ${cls}`, 'aria-label': label, title: label, onclick, ...extra }, uic(ic), h('span', { class: 'win-ic-l' }, label));
  const box = h('div', { class: 'win' },
    h('div', { class: 'win-head' },
      h('div', { class: 'mascot', html: chispaSVG(110, 'wow') }),
      h('div', { class: 'win-title' },
        h('div', { class: 'win-stars' }, starsRow(stars),
          // the stars that go to the shop: a small "+N" next to the level's stars
          unlocks.gained ? h('button', { class: 'win-gain', title: T('shop'), 'aria-label': `${T('starsEarned', { n: String(unlocks.gained) })} · ${T('shop')}`, onclick: () => goNotebook('shop') }, `+${unlocks.gained}`, h('span', { html: icon('star') })) : null),
        h('h2', {}, praise),
        sub ? h('p', { class: 'win-sub' }, sub) : null)),
    chips.length ? h('div', { class: 'win-chips' }, ...chips) : null,
    askShare ? h('button', { class: 'win-hint win-share', onclick: () => void loading(settingsModule()).then((m) => m.recommendSheet()) }, uic('family'), tx('askShare'))
      : hint ? h('p', { class: `win-hint ${sibling ? 'sib-line' : 'more-stars'}` }, hint) : null,
    h('div', { class: 'win-actions' },
      h('div', { class: 'win-icons' },
        iconBtn('levels', testing ? T('back') : T('levels'), 'levels-btn', after(back)),
        // one button for the picture: the postcard preview has Guardar and Compartir (with the game's link)
        testing ? null : iconBtn('share', tx('shareWin'), 'postcard-btn', () => openPostcard(lv, stars, g, true)),
        // the winning run again, slowly, with arrows and a sentence at each thing that happens
        iconBtn('bulb', ft('whyBtn'), 'why-btn', () => { close(); void g.whyReplay(); }),
        // three numbers of this invention next to Chispa's own (never anyone else's)
        unlocks.measures ? h('button', { class: 'btn icon round win-ic measures-btn', 'aria-label': ft('measuresBtn'), title: ft('measuresBtn'), 'aria-haspopup': 'dialog', onclick: () => void loading(import('./measuresSheet')).then((m) => m.measuresSheet(lv, unlocks.measures!)) },
          h('span', { class: 'uic emoji-ic', 'aria-hidden': 'true' }, '📏'), h('span', { class: 'win-ic-l' }, ft('measuresBtn'))) : null,
        iconBtn('clapper', T('moreActions'), 'more-btn', () => moreSheet(lv, g, testing, close), { 'aria-haspopup': 'dialog' })),
      next && !testing ? h('button', { class: 'btn primary win-next', onclick: after(() => levelUnlockedOrWorlds(next)) }, uic('rocket'), T('next')) : null),
  );
  // two beats: first Chispa, the stars and "Next"; the details follow one by one (src/ui/theme.css)
  [...box.children].forEach((el, i) => { if (!el.classList.contains('win-head')) (el as HTMLElement).style.setProperty('--i', String(i)); });
  closeModal = modal(box, { dismissable: false });
  speak(praise);
  setTimeout(() => focusForKeys(box.querySelector<HTMLElement>('.btn.primary')), 80);
  if (unlocks.gained) starsToWallet(box, unlocks.gained);
}

/**
 * The stars just earned fly from the level's stars into the "+N" next to them (the stars that go
 * to the shop), and the number counts up with each one. Not with "less motion".
 */
function starsToWallet(box: HTMLElement, gained: number) {
  const pill = box.querySelector<HTMLElement>('.win-gain');
  const from = [...box.querySelectorAll<HTMLElement>('.win-stars .st.on')];
  if (!pill || !from.length || renderPrefs.calm) return;
  const num = pill.firstChild as Text;
  num.textContent = '+0';
  // the "+N" also counts badge stars: never more than six fly, the number keeps up with them
  const flights = Math.min(gained, 6);
  for (let i = 0; i < flights; i++) {
    setTimeout(() => {
      if (!pill.isConnected) return;
      const a = from[i % from.length].getBoundingClientRect(), b = pill.getBoundingClientRect();
      const st = h('div', { class: 'fly-star wallet', html: icon('star') });
      st.style.left = `${a.left + a.width / 2}px`;
      st.style.top = `${a.top + a.height / 2}px`;
      document.body.append(st);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        st.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.55) rotate(200deg)`;
      }));
      setTimeout(() => {
        st.remove();
        num.textContent = `+${Math.round((gained * (i + 1)) / flights)}`;
        pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
        audio.chainNote(i + 3);
      }, 520);
    }, 900 + i * 260);
  }
}

/** The notebook shown over the current screen (used from the win screen so "back" returns to it). */
function notebookOverlay(tab: NotebookDest, onBack: () => void) {
  const layer = h('div', { class: 'screen-overlay' });
  document.body.append(layer);
  const mountHere = (el: HTMLElement) => { layer.innerHTML = ''; layer.append(el); };
  const back = () => { layer.remove(); onBack(); };
  openNotebookModule(tab, mountHere, back);
}

/** "Más ▾" on the win screen: the ways to watch the invention again (big buttons, never tiny). */
function moreSheet(lv: LevelData, g: GameView, testing: boolean, closeWin: () => void) {
  let close = () => {};
  const item = (ic: string | HTMLElement, label: string, fn: () => void, cls = '') =>
    h('button', { class: `btn ${cls}`, onclick: () => { close(); fn(); } }, h('span', { class: 'mi', 'aria-hidden': 'true' }, ic), h('span', {}, label));
  const box = h('div', { class: 'panel more-sheet' },
    h('h3', {}, T('moreTitle')),
    h('div', { class: 'more-grid' },
      item(uic('restore'), T('watchAgain'), () => { closeWin(); g.replay(); }),
      !testing && lv.id !== TUTORIAL.id ? item(uic('share'), tx('dareItem'), () => shareDare(lv)) : null,
      item('🐢', T('slowReplay'), () => slowSheet(lv, g, testing, closeWin)),
      !testing && canRecordVideo() ? item(uic('clapper'), T('recordIt'), () => recordSheet(lv, g, closeWin)) : null));
  close = modal(box);
}

/** "🖼️ Postal": the invention postcard (drawn on the device, kept in memory until the family saves or shares it). */
function postcardInfo(lv: LevelData, stars: number, g: GameView) {
  const s = store();
  const chs = challengesOf(lv.id);
  const nCh = chs.filter((c) => challengeDone(lv.id, c)).length;
  const medals = [
    s.elegant[lv.id] ? { icon: '🏅', text: T('postcardElegant') } : null,
    s.otherWay?.[lv.id] ? { icon: '💡', text: T('postcardOtherWay') } : null,
    nCh ? { icon: '🎯', text: T('postcardChallenges', { a: String(nCh), b: String(chs.length) }) } : null,
    { icon: '🧩', text: g.partsUsed === 1 ? T('postcardPart1') : T('postcardParts', { n: String(g.partsUsed) }) },
    (s.chains?.[lv.id] ?? 0) >= 4 ? { icon: '⛓️', text: tx('postcardChain', { n: s.chains[lv.id] }) } : null,
  ].filter((m): m is { icon: string; text: string } => !!m);
  const tutorial = lv.id === TUTORIAL.id;
  return {
    label: tutorial ? '🎓' : levelLabel(lv), title: L(lv.title), theme: g.theme, stars: s.stars[lv.id] ? Math.max(stars, s.stars[lv.id]) : stars,
    name: playerName(), medals, date: new Date(),
  };
}
function openPostcard(lv: LevelData, stars: number, g: GameView, withLink = false) {
  const info = postcardInfo(lv, stars, g);
  const text = info.stars ? tx('shareWinTextStars', { level: info.title, stars: info.stars }) : tx('shareWinText', { level: info.title });
  // a level of the game goes out as a challenge: the link opens that same level, no install needed
  const dare = lv.id !== TUTORIAL.id && !lv.id.startsWith('custom');
  void loading(import('./postcard')).then((m) => m.postcardModal(g, info, withLink ? { text: dare ? `${text} ${tx('dareAsk')}` : text, url: dare ? challengeLink(lv.id) : `${PUBLIC_URL}presentacion.html` } : undefined));
}

/** https://…/?reto=w1-3: opens that level of the game on the web, for another family to try */
export const challengeLink = (id: string) => `${PUBLIC_URL}?reto=${encodeURIComponent(id)}`;

/** this visit came from a shared challenge (web only): the win screen invites to the app */
export const cameFromChallenge = () => { try { return !isNative() && sessionStorage.getItem('taller.reto') === '1'; } catch { return false; } };

/** "¿Lo podés resolver?": shares the level as a challenge for another family (through the adult gate) */
function shareDare(lv: LevelData) {
  void shareOut({ title: T('appName'), text: tx('dareText', { level: L(lv.title) }), url: challengeLink(lv.id) }).then((ok) => { if (ok) track('shared', 1); });
}

/**
 * "🧪 Probá la pieza nueva": a mini free workshop with a few parts already set up around the new
 * one (src/levels/playgrounds.ts). No goal and no stars; "¡Listo, al desafío!" goes on to the level.
 */
async function playgroundScreen(pg: Playground, lv: LevelData, onDone: () => void) {
  const [{ GameView }, { CATALOG }] = await loading(Promise.all([gameModule(), loadLevels()]));
  const board: LevelData = {
    id: `pg:${lv.id}`, world: lv.world, title: { es: '', en: '' }, intro: { es: '', en: '' },
    goals: [], parts: pg.setup.map((p) => ({ ...p })), inventory: {}, hint: { es: '', en: '' },
    concept: { title: { es: '', en: '' }, text: { es: '', en: '' }, home: { es: '', en: '' } },
  };
  const g: GameView = new GameView({
    mode: 'sandbox', level: board, theme: WORLDS.find((w) => w.n === lv.world)?.theme ?? 0,
    title: `🧪 ${L(CATALOG[pg.part].name)}`,
    tools: pg.tools, pickers: false,
    headerExtra: h('button', { class: 'btn primary pg-go', onclick: onDone }, `${T('pgGo')} ▶`),
    onExit: onDone,
  });
  mount(g.el);
  setCurrent(g);
  g.el.classList.add('playground');
  const line = `${pg.icon} ${L(pg.say)}`;
  setTimeout(() => { g.say(line, 9000); speak(line); }, 300);
}

/** "Slow-motion replay": watch the winning run at 0.3× with trails, the camera can follow the part that moved most; it can be recorded too. */
function slowSheet(lv: LevelData, g: GameView, testing: boolean, closeWin: () => void) {
  let close = () => {};
  const calm = !!store().a11y?.calm;
  const follow = h('input', { type: 'checkbox', id: 'slow-follow', checked: !calm }) as HTMLInputElement;
  const tall = h('input', { type: 'checkbox', id: 'slow-tall' }) as HTMLInputElement;
  const canRecord = !testing && canRecordVideo();
  const go = (record: boolean) => async () => {
    close();
    closeWin();
    const blob = await g.slowReplay({ follow: follow.checked, record, format: tall.checked ? 'tall' : 'wide' });
    if (record && blob) videoModal(blob, `${L(lv.title)} (${T('slowReplay').toLowerCase()})`);
    else if (record && !g.gone) toast(ft('videoCantRecord'), 4000);
  };
  const box = h('div', { class: 'panel slow-sheet' },
    h('h3', {}, `🐢 ${T('slowReplayTitle')}`),
    h('p', { class: 'privacy' }, T('slowNote')),
    calm ? null : h('label', { class: 'check', for: 'slow-follow' }, follow, ` 🎥 ${T('slowFollow')}`),
    canRecord ? h('label', { class: 'check', for: 'slow-tall' }, tall, ` 📱 ${tx('videoTallCheck')}`) : null,
    h('div', { class: 'row end' },
      h('button', { class: `btn ${canRecord ? '' : 'primary'}`, onclick: go(false) }, `👀 ${T('slowWatch')}`),
      canRecord ? h('button', { class: 'btn primary', onclick: go(true) }, uic('clapper'), T('slowRecord')) : null));
  close = modal(box);
}

/** "Grabar": wide (16:9) for the computer, tall (9:16) for WhatsApp statuses, Reels and Shorts */
function recordSheet(lv: LevelData, g: GameView, closeWin: () => void) {
  let close = () => {};
  const go = (format: VideoFormat, moment = false) => async () => {
    close();
    closeWin();
    const blob = await (moment ? g.clip(format) : g.record(format));
    if (blob) videoModal(blob, L(lv.title));
    // the device couldn't record after all: the replay played, and the buttons are gone from now on
    else if (!g.gone) toast(ft('videoCantRecord'), 4000);
  };
  const box = h('div', { class: 'panel record-sheet' },
    h('h3', {}, uic('clapper'), tx('videoTitle')),
    h('p', { class: 'privacy' }, tx('videoNote')),
    h('div', { class: 'rec-formats' },
      // the decisive moment, short and vertical: the one families send around
      g.canClip ? h('button', { class: 'btn primary rec-format', onclick: go('tall', true) }, h('span', { class: 'rf-shape tall moment', 'aria-hidden': 'true' }, '⚡'), h('span', {}, h('strong', {}, ft('clipMoment')), h('small', {}, ft('clipMomentSub')))) : null,
      h('button', { class: 'btn rec-format', onclick: go('wide') }, h('span', { class: 'rf-shape wide', 'aria-hidden': 'true' }), h('span', {}, h('strong', {}, tx('videoWide')), h('small', {}, tx('videoWideSub')))),
      h('button', { class: `btn ${g.canClip ? '' : 'primary'} rec-format`, onclick: go('tall') }, h('span', { class: 'rf-shape tall', 'aria-hidden': 'true' }), h('span', {}, h('strong', {}, tx('videoTall')), h('small', {}, tx('videoTallSub'))))));
  close = modal(box);
}

/** Shows the recorded video with Share (if the device supports it) and Save. */
/**
 * Shows the recorded video. It lives only in memory while this window is open:
 * nothing is written to the device unless the user taps "Save video" (or shares it).
 */
function videoModal(blob: Blob, title: string) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `${T('appName')} - ${title}.${ext}`.replace(/[\\/:*?"<>|]/g, '');
  let url = URL.createObjectURL(blob);
  let file: File | null = new File([blob], name, { type: blob.type });
  // sharing leaves the game: shareOut asks the adult question first (Google Play Families)
  const canShare = isNative() || !!navigator.canShare?.({ files: [file] });
  const video = h('video', { src: url, controls: true, autoplay: true, loop: true, muted: true, playsinline: true, class: 'rec-video' }) as HTMLVideoElement;
  const box = h('div', { class: 'panel video' },
    h('h3', {}, uic('clapper'), T('yourInvention')),
    video,
    h('p', { class: 'privacy with-uic' }, uic('lock'), T('videoPrivacy')),
    h('div', { class: 'row end' },
      h('a', { class: 'btn', href: url, download: name }, uic('backup'), T('saveVideo')),
      canShare ? h('button', { class: 'btn primary', onclick: () => { if (file) void shareOut({ title: T('appName'), text: T('shareText'), url: `${PUBLIC_URL}app.html`, file }); } }, uic('share'), T('shareVideo')) : null));
  modal(box, { onClose: () => {
    // free the video right away: it was never stored
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
    url = '';
    file = null;
  } });
}

function levelUnlockedOrWorlds(lv: LevelData) {
  if (levelUnlocked(lv)) playLevel(lv); else worldsScreen();
}

// ------------------------------------------------------------------ sandbox
export async function sandboxScreen() {
  const { GameView } = await loading(gameModule());
  const lv: LevelData = {
    id: 'sandbox', world: 0, title: { es: 'Taller libre', en: 'Free workshop', pt: 'Oficina livre', fr: 'Atelier libre', it: 'Bottega libera' }, intro: { es: '', en: '', pt: '', fr: '', it: '' },
    goals: [], parts: (store().drafts['sandbox'] as any[]) ?? [], inventory: {}, hint: { es: '', en: '' },
    concept: { title: { es: '', en: '' }, text: { es: '', en: '' }, home: { es: '', en: '' } },
  };
  const g = new GameView({
    mode: 'sandbox', level: lv, theme: 4, title: `🛠️ ${T('sandbox')}`,
    onExit: () => titleScreen(),
    onChange: (parts) => { store().drafts['sandbox'] = parts; save(); },
  });
  mount(g.el);
  setCurrent(g);
  if (!lv.parts.length) g.say(T('tapToPlace'), 4000);
}

export { NOUN };
