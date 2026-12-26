import { audio } from './audio';
import { uic } from './ui/uiIcons';
import { BALL_LAB, CATALOG, TOOLBOX_ORDER } from './core/catalog';
import { hitDistance, placementValid } from './core/geometry';
import { brandedRecording, type BrandedRecording, type VideoFormat } from './render/videoBrand';
import { markVideoBroken, recorderClass, videoType } from './videoSupport';
import { BOARD_H, BOARD_W, DEG, FLOOR_Y, STEPS_PER_SEC, Simulation, toLocal, toWorld } from './core/simulation';
import { isLink, linkEligible, linkKind, linkPoints, linkProblem, linkValid, resolveLink, snapEnd, type LinkKind, type LinkProblem } from './core/links';
import type { Goal, LevelData, PartType, Placement } from './core/types';
import { L, NOUN, T } from './i18n';
import { drawLinkIcon, drawPart, drawPendulum, drawSeesaw, drawTie, chispaSVG } from './render/art';
import { chispaScene, type ChispaMood } from './render/mascot';
import { partSkins } from './render/prefs';
import { ft, type FtKey } from './ui/featureText';
import { mt } from './ui/moreText';
import { duoAfterRun, duoBoard, duoGuesser, duoName, duoRefresh } from './ui/duo';
import { Renderer, gravityTheme, renderPrefs } from './render/renderer';
import { noteFrame } from './render/prefs';
import { ZOOM_MAX, ZOOM_MIN, ZOOM_STEP, homeView, isZoomed, lerpView, panBy, pinchView, wheelFactor, zoomAt, type View } from './render/view';
import { focusForKeys, h, icon, toast } from './ui/dom';
import type { Brief } from './levels/briefs';
import { chispa, personalize } from './chispa';
import { track } from './achievements';
import { speak } from './voice';
import { CLUES } from './levels/clues';
import { LEVELS } from './levels';
import { fitPanel } from './ui/fit';
import { SKIP_TRIES, inDuo, isAdult, save, store } from './storage';
import { partsLimit, winTime, type Challenge } from './core/challenge';
import type { TUTORIAL_STEPS } from './levels/tutorial';
import { History, restore, snapshot } from './core/history';
import { tx } from './ui/extraText';
import { buzz, buzzFx, type Buzz } from './haptics';
import { ApproachTracker, PathRecorder, probesOf, type Path, type Pt } from './core/learn';
import { CHAIN_FX, CHAIN_MOVE_PX, CHAIN_TURN_RAD, fxKey } from './core/measure';
import { MeasureTools } from './ui/measureTools';
import { PredictDraw } from './ui/predictDraw';
import { RunTimeline } from './ui/timeline';

export type Mode = 'puzzle' | 'sandbox' | 'editor';


export interface GameOptions {
  mode: Mode;
  level: LevelData;
  theme: number;
  /** player placements restored from a draft */
  draft?: Placement[];
  onExit: () => void;
  onWin?: (stars: number, sim: Simulation) => void;
  onChange?: (parts: Placement[]) => void;
  /** extra header controls (editor) */
  headerExtra?: HTMLElement;
  title?: string;
  /** pedagogy card shown before playing */
  brief?: Brief;
  /** a holiday-season level (src/levels/holiday.ts): lights across the top and the crates wrapped as presents */
  holiday?: boolean;
  /** e.g. "2-4" */
  levelLabel?: string;
  /** fast-track players: less talk, briefing collapsed */
  expert?: boolean;
  /** called on every run; returns how many runs the player has made on this level */
  onRun?: () => number;
  /** guided tutorial steps (only for the tutorial level) */
  coach?: typeof TUTORIAL_STEPS;
  /** a "Desafío extra" run: its rule shows in the goal chips (the level passed in already has it applied, see core/challenge.ts) */
  challenge?: Challenge;
  /** sandbox only: the parts in the toolbox (default: all of them); "Probá la pieza nueva" playgrounds use a few */
  tools?: PartType[];
  /** sandbox only: false hides the gravity and air pickers (playgrounds) */
  pickers?: boolean;
  /** an extra, optional button on the briefing card (e.g. "Antes, probá la pieza nueva") */
  briefExtra?: { label: string; onClick: () => void };
  /** said once after SKIP_TRIES failed runs: the next level is open, this one can wait */
  skipLine?: string;
  /** classroom mode: whose turn it is ("Le toca al grupo 2"), shown on the briefing */
  turn?: string;
  /** classroom mode: the group whose turn it is, kept on the board too (projected, the briefing is gone) */
  turnGroup?: number;
  /** "Modo ingeniero" offered on the briefing (grown-ups): the same level with more of the machine to build */
  engineer?: { name: string; desc: string; done: boolean; onClick: () => void };
}


/** seconds of slow motion right after the machine does it */
const HIT_STOP = 0.9;
/** the decisive moment (see updateDrama): how slow, how close, how long at most, how long the close-up stays after the goal */
/** the clip of the decisive moment: seconds before the win, how close it gets, when the slow motion starts */
const CLIP_LEAD = 4.5, CLIP_ZOOM = 2.4, CLIP_SLOW_AT = 0.9;
const DRAMA_SLOW = 0.35, DRAMA_ZOOM = 1.6, DRAMA_MAX = 2.6, DRAMA_HOLD = 0.8, DRAMA_AHEAD = 0.55;
const SNAP = 10;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;

export function goalText(g: Goal) {
  switch (g.type) {
    case 'inBasket': return g.target ? T('gBasket', { x: L(NOUN[g.target]) }) : T('gBasketAny');
    case 'popBalloons': return T('gPop');
    case 'lampOn': return T('gLamp');
    case 'dominoes': return T('gDomino');
    case 'happy': return T(g.who === 'puppy' ? 'gPuppy' : g.who === 'hamster' ? 'gHamster' : 'gBird');
    case 'ringBell': return T('gBell');
    case 'fillBucket': return T('gBucket');
    case 'waterPlant': return T('gPlant');
    case 'fireConfetti': return T('gConfetti');
    case 'reachZone': return g.target ? T('gZone', { x: L(NOUN[g.target] ?? CATALOG[g.target].name) }) : T('gZoneAny');
    case 'knockPins': return T('gPins');
  }
}

/** the stop button after a run that didn't make it */
const RETRY = { es: 'Ajustar', en: 'Adjust', pt: 'Ajustar', fr: 'Ajuster', it: 'Sistema' };

export class GameView {
  el: HTMLElement;
  private canvas: HTMLCanvasElement;
  private r: Renderer;
  private sim!: Simulation;
  /** level parts (locked in puzzle mode) */
  fixed: Placement[];
  /** player-placed parts */
  mine: Placement[];
  running = false;
  private won = false;
  private selected: Placement | null = null;
  private drag: { p: Placement; dx: number; dy: number; ox: number; oy: number; isNew: boolean; moved: boolean; startX: number; startY: number; att: Attachment[]; orig: Placement } | null = null;
  /** a belt or cord being hooked up (see startLink) */
  private linking: {
    t: PartType; kind: LinkKind;
    /** ends hooked so far (first end, then the wheel a cord runs over) and their parts */
    pts: { x: number; y: number }[]; hooked: Placement[];
    finger: { x: number; y: number } | null; ok: boolean | null;
    /** the finger is down; `hookedNow` = this press hooked an end (so lifting it there doesn't count as a tap) */
    down: boolean; hookedNow: boolean;
  } | null = null;
  private linkBar: HTMLElement;
  private invalid: Placement | null = null;
  /** the player's parts that can't stay where they are (overlapping another part or off the board):
   *  they stay where the player left them, in red, and the machine can't start until they are fixed */
  private bad: Placement[] = [];
  /** the red parts throb for a moment when someone tries to start with them */
  private badFlashUntil = 0;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private speed = 1;
  private trails = false;
  private refreshSpeed = () => {};
  private holdWin = false;
  /** goals already cheered in this run, and the short slow-motion when the machine does it */
  private goalSeen: boolean[] = [];
  private hitStopUntil = 0;
  private heldWin: (() => void) | null = null;
  /** how far each part travelled in the current run (board px, by index in sim.parts): the slow-motion camera follows the one that moved most */
  private travel: number[] = [];
  private lastPos: ({ x: number; y: number } | null)[] = [];
  private arrows = false;
  private restFrames = 0;
  private toldNotYet = false;
  private actionBar: HTMLElement;
  private toolbox: HTMLElement;
  private playBtn!: HTMLButtonElement;
  private goalsEl: HTMLElement;
  private bubble: HTMLElement;
  private ro: ResizeObserver;
  private destroyed = false;
  /** the game screen was closed (left the level) */
  get gone() { return this.destroyed; }
  private hintStep = 0;
  /** clues from Chispa revealed so far (0..3) */
  private clueStep = 0;
  private clueEl: HTMLElement | null = null;
  private hintBtn: HTMLElement | null = null;
  private ghosts: Placement[] = [];
  private ghostUntil = 0;
  private highlightUntil = 0;
  private tries = 0;
  private briefEl: HTMLElement | null = null;
  private now = 0;
  private coachEl!: HTMLElement;
  private coachIdx = -1;
  /** the part card was opened by resting the mouse on a toolbox part (it closes when the mouse leaves) */
  private infoFromHover = false;
  /** the plank's length when the "stretch" step showed up (null: not shown yet) */
  private coachStretchFrom: number | null = null;
  private runPops = 0;
  private runBoings = 0;
  private runDominoes = 0;
  /** a camera gesture in progress: two-finger pinch (zoom + pan) or one-finger pan */
  private cam: { kind: 'pinch' | 'pan'; ids: number[]; v0: View; m0: { x: number; y: number }; d0: number; start: { x: number; y: number }; moved: boolean; tap: boolean } | null = null;
  /** an animated zoom (buttons / keys); skipped with "less motion" */
  private viewAnim: { from: View; to: View; t0: number; dur: number } | null = null;
  private viewCtl!: HTMLElement;
  private viewBtns!: { zin: HTMLButtonElement; zout: HTMLButtonElement; reset: HTMLButtonElement };
  private wheelTimer = 0;
  /** undo / redo of building steps (snapshots of the player's parts) */
  private hist: History<string>;
  private undoBtn!: HTMLButtonElement;
  private redoBtn!: HTMLButtonElement;
  /** the toolbox and its "there's more" chevrons */
  private toolWrap: HTMLElement;
  private moreBtns!: { start: HTMLButtonElement; end: HTMLButtonElement };
  /** angle / length label next to a part being turned or stretched */
  private readout: HTMLElement;
  private readoutTimer = 0;
  /** press-and-hold card on a toolbox item */
  private infoCard: HTMLElement | null = null;
  /** the chain reaction of this run: parts that have started moving, in order (index in sim.parts) */
  private chain = new Set<number | string>();
  private angle0: number[] = [];
  private chainAt = 0;
  private skipSaid = false;
  /** first-time "how to hook up a link" ghost hand */
  private linkTutEl: HTMLElement | null = null;
  /** when to look for a link to explain next (not before the board is laid out and the briefing is up) */
  private linkTutAt = performance.now() / 1000 + 1.5;
  private linkTutTimer = 0;
  // ---- failing is learning (see core/learn.ts)
  /** closest approach to each goal during this run ("¡casi!") */
  private approach: ApproachTracker | null = null;
  /** paths of the moving parts during this run, and the ones from the previous attempt */
  private recorder: PathRecorder | null = null;
  private prevPaths: Path[] = [];
  private showPrev = !store().stats.prevOff;
  private nearMiss: { at: Pt; target?: Pt; t0: number } | null = null;
  /** "¿Va a funcionar?": runs started here, the open prompt, and this run's guess */
  private runsHere = 0;
  private predictEl: HTMLElement | null = null;
  /** the player opened "Pensar antes" in the briefing (then the prediction question is asked) */
  private reflect = false;
  private prediction: 'yes' | 'no' | 'maybe' | null = null;
  gravity: number;
  air: number;
  /** the free workshop's ruler, stopwatch and speedometer (src/ui/measureTools.ts) */
  private measure: MeasureTools | null = null;
  /** "Dibujá tu predicción" (src/ui/predictDraw.ts) */
  private draw: PredictDraw | null = null;
  /** "Barra de tiempo": pause the run and move it back and forth (src/ui/timeline.ts) */
  private timeline: RunTimeline | null = null;

  constructor(private o: GameOptions) {
    const lv = o.level;
    this.gravity = lv.gravity ?? 1;
    this.air = lv.air ?? 1;
    const editable = o.mode !== 'puzzle';
    this.fixed = lv.parts.map((p) => ({ ...p, lock: o.mode === 'puzzle' ? true : p.lock }));
    this.mine = (o.draft ?? []).map((p) => ({ ...p }));
    if (editable) { this.mine = this.fixed; this.fixed = []; }
    this.hist = new History(snapshot(this.mine), 50);

    this.canvas = h('canvas', { class: 'board', 'aria-label': o.title ?? L(lv.title) });
    // off Earth (another gravity) the board shows where: the Moon, Mars, Jupiter or in orbit, and Chispa wears the space suit
    this.r = new Renderer(this.canvas, this.boardTheme);
    this.offEarth();
    if (inDuo() && o.mode === 'puzzle' && !o.coach) { this.duo = duoBoard(); }
    if (o.holiday) { this.r.holiday = true; this.giftWas = partSkins.crate; partSkins.crate = 'gift'; }
    // the e2e tests touch the board through this: board units → page pixels, and what is on it
    (window as any).__board = {
      toPage: (x: number, y: number) => { const r = this.canvas.getBoundingClientRect(), q = this.r.toScreen(x, y); return { x: r.left + q.x, y: r.top + q.y }; },
      mine: () => this.mine.map((p) => ({ ...p })),
      fixed: () => this.fixed.map((p) => ({ ...p })),
      bad: () => this.bad.length,
      running: () => this.running,
      won: () => this.won,
      drama: () => ({ k: this.dramaK, on: !!this.drama, z: this.r.view.z }),
      selected: () => (this.selected ? this.mine.indexOf(this.selected) : -1),
      measure: () => (this.measure ? { ruler: this.measure.rulerOn, speedo: this.measure.speedoOn, clock: this.measure.clock, distance: this.measure.distance, topSpeed: this.measure.topSpeed } : null),
      measureLine: (a: { x: number; y: number }, b: { x: number; y: number }) => this.measure?.measure(a, b),
      predict: (pts: { x: number; y: number }[]) => this.draw?.set(pts),
      timeline: () => (this.timeline ? { ...this.timeline.at, paused: this.timeline.paused } : null),
    };
    // each world has its own tune (the sandbox uses the lab's)
    audio.setTheme(o.theme ?? 4);
    this.actionBar = h('div', { class: 'actionbar hidden' });
    this.toolbox = h('div', { class: 'toolbox', role: 'toolbar', 'aria-label': T('parts') });
    this.goalsEl = h('div', { class: 'goals' });
    this.bubble = h('div', { class: 'bubble hidden' });
    this.linkBar = h('div', { class: 'linkbar hidden', role: 'status', 'aria-live': 'polite' });
    this.readout = h('div', { class: 'readout', 'aria-hidden': 'true' });
    this.toolWrap = this.toolboxWrap();

    const header = h('header', { class: 'gamebar' },
      h('button', { class: 'btn icon round', 'aria-label': T('back'), html: icon('back'), onclick: () => this.exit() }),
      h('div', { class: 'gtitle' },
        h('h1', { class: 'gname' }, o.title ?? L(lv.title)),
        this.goalsEl),
      o.headerExtra ?? null,
      // (wrapped so the compact phone layout can move them together; display: contents otherwise)
      h('div', { class: 'gbtns' },
        o.brief ? h('button', { class: 'btn icon round briefbtn', title: T('keyIdea'), 'aria-label': T('keyIdea'), onclick: () => this.showBriefing() }, uic('book')) : null,
        (this.hintBtn = o.mode !== 'editor' && lv.hint && L(lv.hint) ? h('button', { class: 'btn icon round hintbtn', title: T('askChispa'), 'aria-label': T('askChispa'), onclick: () => this.hint() }, uic('bulb')) : null)),
    );

    const controls = h('div', { class: 'controls' });
    this.playBtn = h('button', { class: 'btn play', onclick: () => this.toggleRun() }) as HTMLButtonElement;
    const toggle = (ic: string, label: string, get: () => boolean, set: (v: boolean) => void) => {
      const b = h('button', { class: 'btn icon tog', title: label, 'aria-label': label, 'aria-pressed': String(get()), html: icon(ic) });
      b.addEventListener('click', () => { audio.ui('click'); set(!get()); b.setAttribute('aria-pressed', String(get())); b.classList.toggle('on', get()); });
      return b;
    };
    this.undoBtn = h('button', { class: 'btn icon undo', title: T('undo'), 'aria-label': T('undo'), html: icon('undo'), onclick: () => this.undo() }) as HTMLButtonElement;
    this.redoBtn = h('button', { class: 'btn icon redo', title: T('redo'), 'aria-label': T('redo'), html: icon('redo'), onclick: () => this.redo() }) as HTMLButtonElement;
    controls.append(
      this.undoBtn, this.redoBtn,
      this.speedButton(),
      toggle('trail', T('trails'), () => this.trails, (v) => { this.trails = v; if (!v) this.r.resetFx(); else track('trails', 1, 'max'); }),
      this.prevToggle(),
      ...(o.mode !== 'puzzle' ? [toggle('arrow', T('arrows'), () => this.arrows, (v) => (this.arrows = v))] : []),
    );
    // world settings live in the header so the bottom bar fits on small phones
    if (o.mode !== 'puzzle' && o.pickers !== false) header.append(h('div', { class: 'world-pickers' }, this.gravityPicker(), this.airPicker()));
    if (o.mode === 'puzzle') controls.append(h('button', { class: 'btn icon', title: T('clearAll'), 'aria-label': T('clearAll'), html: icon('reset'), onclick: () => this.clearMine() }));
    // (the old "voice" and "2 fingers" checkboxes left the bar: voice lives in Settings › Sound; parts are
    // rotated and resized with their floating buttons, and players who had turned gestures on keep them)
    controls.append(this.playBtn);

    this.coachEl = h('div', { class: 'coach hidden', role: 'status', 'aria-live': 'polite' });
    this.viewCtl = this.viewControls();
    const stage = h('div', { class: 'stage' }, this.canvas, this.cine, this.viewCtl, this.readout, this.actionBar, this.bubble, this.coachEl);
    header.append(this.linkBar);
    this.stageEl = stage;
    if (this.duo) stage.append(this.duo);
    // the free workshop is also a lab: tools to measure distances, times and speeds
    // the board's own buttons (draw, pause, measure) sit in the corner row with the zoom buttons
    const tools = h('div', { class: 'stage-tools' });
    this.viewCtl.append(tools);
    const host = { stage, tools, canvas: this.canvas, toScreen: (x: number, y: number) => this.r.toScreen(x, y), toBoard: (x: number, y: number) => this.r.toBoard(x, y) };
    // "Dibujá tu predicción": draw where it will go before starting (levels and the free workshop; not the guided tutorial)
    if ((o.mode === 'puzzle' && !o.coach) || (o.mode === 'sandbox' && !o.tools)) {
      this.draw = new PredictDraw({ ...host, say: (t, ms) => this.say(t, ms), busy: () => this.running });
      tools.append(this.draw.el);
      tools.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    if (o.mode === 'sandbox' && !o.tools) this.measure = new MeasureTools(host);
    if (o.mode !== 'editor' && !o.coach) {
      this.timeline = new RunTimeline(stage, (paused) => this.el.classList.toggle('paused', paused));
      tools.prepend(this.timeline.pauseBtn);
      tools.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    // upright phones get the "turn your phone" card from src/ui/rotate.ts (on every screen)
    this.el = h('main', { class: `game mode-${o.mode}` }, header, stage, h('footer', { class: 'gamefoot' }, this.toolWrap, controls));

    this.bindPointer(stage);
    this.ro = new ResizeObserver(() => { this.r.resize(); this.placeActionBar(); this.placeViewCtl(); this.updateMore(); if (this.o.coach) this.placeCoach(); });
    this.ro.observe(this.canvas);
    this.ro.observe(this.toolbox);
    this.keyHandler = this.keyHandler.bind(this);
    window.addEventListener('keydown', this.keyHandler);
    this.rebuild();
    this.updatePlayBtn();
    this.updateViewCtl();
    this.updateUndo();
    this.renderToolbox();
    this.renderGoals();
    this.raf = requestAnimationFrame((t) => this.frame(t));
    if (this.gestureMode && !store().stats.gestureTip) {
      store().stats.gestureTip = 1;
      setTimeout(() => this.say(T('gestureTip'), 9000), o.brief && !o.expert ? 6000 : 400);
    }
    if (o.mode === 'puzzle') {
      if (o.brief && !o.expert) setTimeout(() => this.showBriefing(), 250);
      else if (o.brief) { this.say(`🎯 ${lv.goals.map((g) => goalText(g)).join(' · ')}`, 5000); setTimeout(() => (this.highlightUntil = this.now + 4), 60); }
      else if (L(lv.intro)) setTimeout(() => this.say(personalize(L(lv.intro)), 7000), 350);
    }
  }

  // ------------------------------------------------------------ zoom & pan (see render/view.ts)
  /** the round + / − / reset buttons floating at the bottom-left of the stage */
  private viewControls() {
    const mk = (ic: string, label: string, fn: () => void, cls: string) => {
      const b = h('button', { class: `btn icon round ${cls}`, title: label, 'aria-label': label, html: icon(ic) }) as HTMLButtonElement;
      b.addEventListener('click', () => { audio.unlock(); audio.ui('click'); fn(); });
      return b;
    };
    this.viewBtns = {
      zin: mk('zoomIn', T('zoomIn'), () => this.zoomStep(1), 'vz-in'),
      zout: mk('zoomOut', T('zoomOut'), () => this.zoomStep(-1), 'vz-out'),
      reset: mk('viewFit', T('viewReset'), () => this.resetView(true), 'vz-reset'),
    };
    const el = h('div', { class: 'viewctl', role: 'group', 'aria-label': T('viewCtl') }, this.viewBtns.zin, this.viewBtns.zout, this.viewBtns.reset);
    // the buttons are not part of the board: no part gestures or pans start on them
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    return el;
  }

  private get calm() { return !!store().a11y?.calm || renderPrefs.calm; }

  /** new camera; `animate` eases there (buttons, keys) unless "less motion" is on */
  private setView(v: View, animate = false, dur = 220) {
    if (animate && !this.calm) {
      this.viewAnim = { from: { ...this.r.view }, to: v, t0: performance.now(), dur };
      return;
    }
    this.viewAnim = null;
    this.applyView(v);
  }

  private applyView(v: View) {
    const before = { ...this.r.view };
    this.r.setView(v);
    const now = this.r.view;
    if (before.z === now.z && before.cx === now.cx && before.cy === now.cy) return;
    this.placeActionBar();
    this.updateViewCtl();
  }

  /** the view stopped moving: things placed by board position catch up */
  private viewSettled() {
    this.placeActionBar();
    if (this.o.coach) this.placeCoach();
  }

  private zoomStep(dir: 1 | -1) {
    const target = this.viewAnim?.to ?? this.r.view;
    const vr = this.r.viewRect();
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, target.z * (dir > 0 ? ZOOM_STEP : 1 / ZOOM_STEP)));
    // around the selected part if it's in view, else the middle of the viewport
    let at = { x: vr.x + vr.w / 2, y: vr.y + vr.h / 2 };
    const p = this.selected;
    if (p && dir > 0) {
      const q = this.r.toScreen(p.x, p.y);
      if (q.x > vr.x && q.x < vr.x + vr.w && q.y > vr.y && q.y < vr.y + vr.h) at = q;
    }
    const fit = this.r.fit;
    const nv = zoomAt(fit, target, at.x, at.y, z, BOARD_W, BOARD_H);
    this.setView(nv, true);
  }

  /** back to the whole board, centred (1×) */
  resetView(animate = false) {
    this.setView(homeView(BOARD_W, BOARD_H), animate);
    if (!animate || this.calm) this.viewSettled();
  }

  private stepViewAnim(now: number) {
    const a = this.viewAnim;
    if (!a) return;
    const t = Math.min(1, (now - a.t0) / a.dur);
    this.applyView(t >= 1 ? a.to : lerpView(a.from, a.to, t));
    if (t >= 1) { this.viewAnim = null; this.viewSettled(); }
  }

  private updateViewCtl() {
    const z = this.r.view.z, on = isZoomed(this.r.view);
    this.viewBtns.zin.disabled = z >= ZOOM_MAX - 1e-3;
    this.viewBtns.zout.disabled = !on;
    this.viewBtns.reset.disabled = !on;
    this.viewCtl.classList.toggle('zoomed', on);
    this.el?.classList.toggle('zoomed', on);
    this.viewBtns.reset.setAttribute('aria-label', `${T('viewReset')} · ${Math.round(z * 10) / 10}×`.replace('.', T('decimal')));
  }

  /** bottom-left corner of the stage, inside the frame margin when there is room */
  private placeViewCtl() { this.updateViewCtl(); }


  // ------------------------------------------------------------ undo / redo (see core/history.ts)
  private updateUndo() {
    if (!this.undoBtn) return;
    this.undoBtn.disabled = this.running || !this.hist.canUndo;
    this.redoBtn.disabled = this.running || !this.hist.canRedo;
  }

  /** busy with a finger (drag, two-finger gesture): history waits until it's over */
  private get busy() { return !!(this.drag || this.gesture); }

  undo() {
    if (this.running || this.busy) return;
    const s = this.hist.undo();
    if (s === null) return;
    this.applySnapshot(s);
    toast(T('undone'), 900);
  }

  redo() {
    if (this.running || this.busy) return;
    const s = this.hist.redo();
    if (s === null) return;
    this.applySnapshot(s);
    toast(T('redone'), 900);
  }

  private applySnapshot(s: string) {
    audio.ui('click');
    this.cancelLink(false);
    this.select(null);
    this.invalid = null;
    // same array (the editor and drafts hold on to it), new parts
    this.mine.splice(0, this.mine.length, ...restore<Placement>(s));
    this.rebuild();
    this.renderToolbox();
    this.o.onChange?.(this.mine);
    this.updateUndo();
    // the tutorial follows the board back: undoing the rotation asks for it again
    const steps = this.o.coach;
    if (steps) {
      let i = 0;
      while (i < steps.length && this.coachDone(steps[i].id)) i++;
      if (i < this.coachIdx) { this.coachIdx = i; this.renderCoach(); }
    }
  }

  // ------------------------------------------------------------ toolbox "there's more" chevrons
  private toolboxWrap() {
    const mk = (side: 'start' | 'end') => {
      const b = h('button', { class: `tmore ${side}`, tabindex: '-1', title: T('moreParts'), 'aria-label': T('moreParts'), html: icon('chev') }) as HTMLButtonElement;
      b.addEventListener('click', () => { audio.ui('click'); this.scrollTools(side === 'start' ? -1 : 1); });
      return b;
    };
    this.moreBtns = { start: mk('start'), end: mk('end') };
    this.toolbox.addEventListener('scroll', () => this.updateMore(), { passive: true });
    // a long press must not open the browser's menu
    this.toolbox.addEventListener('contextmenu', (e) => e.preventDefault());
    return h('div', { class: 'toolwrap' }, this.moreBtns.start, this.toolbox, this.moreBtns.end);
  }

  private get toolsVertical() { return getComputedStyle(this.toolbox).flexDirection.startsWith('column'); }

  /** fades + chevrons on the edges that still hide parts */
  private updateMore() {
    const tb = this.toolbox;
    if (!tb.isConnected) return;
    const v = this.toolsVertical;
    const pos = v ? tb.scrollTop : tb.scrollLeft;
    const max = v ? tb.scrollHeight - tb.clientHeight : tb.scrollWidth - tb.clientWidth;
    this.toolWrap.classList.toggle('vertical', v);
    this.toolWrap.classList.toggle('more-start', max > 4 && pos > 4);
    this.toolWrap.classList.toggle('more-end', max > 4 && pos < max - 4);
  }

  /** one page of parts forward (1) or back (-1) */
  private scrollTools(dir: 1 | -1) {
    const tb = this.toolbox, v = this.toolsVertical;
    const page = Math.max(60, (v ? tb.clientHeight : tb.clientWidth) * 0.8) * dir;
    tb.scrollBy({ [v ? 'top' : 'left']: page, behavior: this.calm ? 'auto' : 'smooth' });
    setTimeout(() => this.updateMore(), this.calm ? 0 : 400);
  }

  // ------------------------------------------------------------ feedback: angle label, vibration
  private haptic(k: Buzz) { buzz(k, store().vibrate !== false); }

  /** "30°" / "↔ 240" next to a part being turned or stretched; fades out after a second */
  private showReadout(p: Placement, angle: boolean, length: boolean) {
    const parts: string[] = [];
    if (angle) { const a = norm(p.a ?? 0); const sgn = a > 180 ? a - 360 : a; parts.push(`${sgn < 0 ? '−' : ''}${Math.abs(sgn)}°`); }
    if (length && p.w !== undefined) parts.push(`↔ ${p.w}`);
    if (!parts.length) return;
    const el = this.readout;
    el.textContent = parts.join(' · ');
    const s = CATALOG[p.t].size(p);
    const ext = Math.max(s.w, s.h) / 2 + Math.abs(s.oy ?? 0);
    const c = this.r.toScreen(p.x, p.y);
    const k = this.r.scale;
    const lw = el.offsetWidth || 70, lh = el.offsetHeight || 34;
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    // under the part (the menu sits above it); above it with two fingers or no room below
    let y = c.y + Math.min(ext, 140) * k + 8;
    if (this.gesture || y + lh > H - 6) y = c.y - Math.min(ext, 140) * k - lh - 8;
    const clampY = (v: number) => Math.max(6, Math.min(H - lh - 6, v));
    y = clampY(y);
    let x = Math.max(6, Math.min(W - lw - 6, c.x - lw / 2));
    // never on top of the part's menu: the other side of the part, or else beside the menu
    const bar = this.actionBar;
    if (!bar.classList.contains('hidden') && bar.offsetWidth) {
      const cr = this.canvas.getBoundingClientRect(), br = bar.getBoundingClientRect();
      const bx = br.left - cr.left, by = br.top - cr.top;
      const hits = (yy: number, xx = x) => xx < bx + br.width + 4 && xx + lw > bx - 4 && yy < by + br.height + 4 && yy + lh > by - 4;
      if (hits(y)) {
        const other = clampY(y > c.y ? c.y - Math.min(ext, 140) * k - lh - 8 : c.y + Math.min(ext, 140) * k + 8);
        if (!hits(other)) y = other;
        else {
          y = clampY(by + (br.height - lh) / 2);
          x = bx + br.width + 8 + lw <= W - 6 ? bx + br.width + 8 : Math.max(6, bx - lw - 8);
        }
      }
    }
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    el.classList.add('show');
    clearTimeout(this.readoutTimer);
    this.readoutTimer = window.setTimeout(() => el.classList.remove('show'), 1000);
  }

  // ------------------------------------------------------------ press-and-hold card on a toolbox item
  /** a press on a toolbox item: held still for 450 ms, it opens the part's card instead */
  private armLongPress(e: PointerEvent, t: PartType, rect: DOMRect) {
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY;
    const off = () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    const move = (ev: PointerEvent) => { if (ev.pointerId === id && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) off(); };
    const end = (ev: PointerEvent) => { if (ev.pointerId === id) off(); };
    const timer = window.setTimeout(() => { off(); this.longPress(t, rect, id); }, 450);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  private longPress(t: PartType, rect: DOMRect, pointerId: number) {
    if (this.destroyed) return;
    // the press doesn't put anything on the board
    const d = this.drag;
    if (d?.isNew && d.p.t === t) { this.drag = null; this.removePart(d.p, false); }
    if (this.linking?.t === t && !this.linking.pts.length) this.cancelLink(false);
    this.toolbox.classList.remove('drop-remove');
    this.invalid = null;
    this.bubble.classList.add('hidden');
    this.closeLinkTutorial();
    this.openInfoCard(t, rect);
    this.haptic('pick');
    // it stays open after the finger lifts so there's time to read; the next touch anywhere closes it
    void pointerId;
    const close = () => { this.closeInfoCard(); window.removeEventListener('pointerdown', close, true); };
    window.addEventListener('pointerdown', close, true);
  }

  private openInfoCard(t: PartType, rect: DOMRect) {
    this.closeInfoCard();
    this.infoFromHover = false;
    if (!store().seen[`pt:${t}`]) { store().seen[`pt:${t}`] = true; save(); }
    const tile = this.toolbox.querySelector(`[data-t="${t}"]`);
    tile?.classList.remove('new'); tile?.querySelector('.newdot')?.remove();
    const m = CATALOG[t];
    const left = this.inventoryLeft(t);
    const count = !Number.isFinite(left) ? T('leftAny') : left <= 0 ? T('leftNone') : left === 1 ? T('leftOne') : T('leftN', { n: String(left) });
    const card = h('div', { class: 'infocard', role: 'tooltip' },
      h('div', { class: 'info-pic' }, partIcon(t, 96)),
      h('div', { class: 'info-body' },
        h('strong', { class: 'info-name' }, L(m.name)),
        h('p', {}, L(m.fact)),
        h('span', { class: `info-count ${left <= 0 ? 'none' : ''}` }, count)));
    this.stageEl.append(card);
    this.infoCard = card;
    // next to the item: above it on the bottom toolbox, beside it in the phone's side column
    const sr = this.stageEl.getBoundingClientRect();
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let x: number, y: number;
    if (this.toolsVertical) { x = 8; y = rect.top + rect.height / 2 - sr.top - ch / 2; }
    else { x = rect.left + rect.width / 2 - sr.left - cw / 2; y = sr.height - ch - 10; }
    card.style.left = `${Math.round(Math.max(8, Math.min(sr.width - cw - 8, x)))}px`;
    card.style.top = `${Math.round(Math.max(8, Math.min(sr.height - ch - 8, y)))}px`;
    speak(`${L(m.name)}. ${L(m.fact)}`);
  }

  private closeInfoCard() { this.infoCard?.remove(); this.infoCard = null; }

  // ------------------------------------------------------------ first-time link mini tutorial
  /** checked a couple of times a second while building: a link in the toolbox never shown before */
  private maybeLinkTutorial() {
    if (this.running || this.briefEl || this.linking || this.busy || this.o.coach || this.o.mode === 'editor' || this.r.zoomed) return;
    if (this.clueEl || this.infoCard || !this.canvas.clientWidth || !this.r.fit.w) return;
    for (const t of TOOLBOX_ORDER) {
      const kind = CATALOG[t].link;
      if (!kind || this.inventoryLeft(t) <= 0) continue;
      if (this.o.mode === 'puzzle' && !(this.o.level.inventory[t] ?? 0)) continue;
      const key = `lt:${kind}`;
      if (store().seen[key]) continue;
      const pair = this.linkTutorialPair(t, kind);
      if (!pair) continue;
      const item = this.toolbox.querySelector(`[data-t="${t}"]`) as HTMLElement | null;
      if (!item) continue;
      store().seen[key] = true;
      save();
      this.showLinkTutorial(kind, item, pair);
      return;
    }
    // the first time a ✨ new part is in the toolbox: how to find out what a part does
    if (this.o.mode === 'puzzle' && !store().seen.tipNew && this.toolbox.querySelector('.tool.new') && this.bubble.classList.contains('hidden')) {
      store().seen.tipNew = true;
      save();
      this.say(T(matchMedia('(hover: hover) and (pointer: fine)').matches ? 'newPartTipMouse' : 'newPartTipTouch'), 8000);
      return;
    }
    // a link already on the board (part of the level) the first time one of its kind shows up:
    // Chispa says in a sentence what it does (play testers didn't know what the cable was for)
    if (this.o.mode !== 'puzzle' || !this.bubble.classList.contains('hidden')) return;
    for (const q of this.o.level.parts) {
      const kind = CATALOG[q.t]?.link;
      if (!kind || store().seen[`lb:${kind}`]) continue;
      store().seen[`lb:${kind}`] = true;
      save();
      this.say(T(kind === 'belt' ? 'linkBoardBelt' : kind === 'cable' ? 'linkBoardCable' : 'linkBoardCord'), 8000);
      return;
    }
  }

  /** two real parts on the board the link could join (drivers / sources first) */
  private linkTutorialPair(t: PartType, kind: LinkKind): [Placement, Placement] | null {
    const ok = this.all.filter((q) => q.t !== 'spark' && linkEligible(kind, q));
    const rank = (q: Placement) => kind === 'belt' ? (q.t === 'motor' || q.t === 'windmill' ? 0 : q.t === 'wheel' || q.t === 'gear' ? 2 : 1)
      : kind === 'cable' ? (q.t === 'battery' || q.t === 'generator' || q.t === 'solar' ? 0 : 1)
      : (CATALOG[q.t].dynamic ? 0 : 1);
    ok.sort((a, b) => rank(a) - rank(b));
    for (const a of ok) for (const b of ok) {
      if (a === b) continue;
      const ea = snapEnd(kind, a, a), eb = snapEnd(kind, b, b);
      if (!linkProblem({ t, x: ea.x, y: ea.y, x2: eb.x, y2: eb.y }, this.all)) return [a, b];
    }
    return null;
  }

  private showLinkTutorial(kind: LinkKind, item: HTMLElement, [a, b]: [Placement, Placement]) {
    this.closeLinkTutorial();
    // the item in view inside the toolbox (only the toolbox scrolls, never the page)
    const tb = this.toolbox, tr = tb.getBoundingClientRect(), r0 = item.getBoundingClientRect();
    if (this.toolsVertical) { if (r0.top < tr.top || r0.bottom > tr.bottom) tb.scrollTop += r0.top - tr.top - 8; }
    else if (r0.left < tr.left || r0.right > tr.right) tb.scrollLeft += r0.left - tr.left - 8;
    this.updateMore();
    const text = T(kind === 'belt' ? 'linkTutBelt' : kind === 'cable' ? 'linkTutCable' : 'linkTutCord');
    const cr = this.canvas.getBoundingClientRect(), sr = this.stageEl.getBoundingClientRect(), ir = item.getBoundingClientRect();
    const scr = (q: Placement) => { const e = snapEnd(kind, q, q), s = this.r.toScreen(e.x, e.y); return { x: cr.left + s.x, y: cr.top + s.y }; };
    const P0 = { x: ir.left + ir.width / 2, y: ir.top + ir.height / 2 }, PA = scr(a), PB = scr(b);
    const close = h('button', { class: 'btn icon tiny', 'aria-label': T('close'), html: icon('close'), onclick: () => this.closeLinkTutorial() });
    const card = h('div', { class: 'lt-card', role: 'status' }, h('div', { class: 'mascot', html: chispaSVG(40) }), h('p', {}, text), close);
    const layer = h('div', { class: 'linktut' }, card);
    document.body.append(layer);
    this.linkTutEl = layer;
    speak(text);
    // the sentence goes to the top or the bottom of the board, away from the two parts
    const midY = (PA.y + PB.y) / 2;
    const top = midY > sr.top + sr.height / 2;
    card.style.left = `${Math.round(sr.left + sr.width / 2)}px`;
    // below the goals bar, which sits over the top of the board on short screens (--board-top)
    const boardTop = parseFloat(getComputedStyle(this.stageEl).getPropertyValue('--board-top')) || 0;
    card.style.top = top ? `${Math.round(sr.top + boardTop + 8)}px` : '';
    card.style.bottom = top ? '' : `${Math.round(window.innerHeight - sr.bottom + 8)}px`;
    const calm = this.calm;
    if (!calm) {
      const color = kind === 'belt' ? '#ff8c42' : kind === 'cable' ? '#ffd166' : '#c8873a';
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'lt-lines');
      const line = (p: { x: number; y: number }, q: { x: number; y: number }, cls: string) => {
        const l = document.createElementNS(ns, 'line');
        l.setAttribute('x1', String(p.x)); l.setAttribute('y1', String(p.y)); l.setAttribute('x2', String(q.x)); l.setAttribute('y2', String(q.y));
        l.setAttribute('class', cls); l.setAttribute('stroke', color);
        svg.append(l);
        return l;
      };
      const ring = (p: { x: number; y: number }) => {
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', String(p.x)); c.setAttribute('cy', String(p.y)); c.setAttribute('r', '22'); c.setAttribute('class', 'lt-ring');
        svg.append(c);
        return c;
      };
      const l1 = line(P0, PA, 'lt-drag'), l2 = line(PA, PB, 'lt-link');
      const rA = ring(PA), rB = ring(PB);
      const hand = h('div', { class: 'lt-hand' }, '👆');
      layer.prepend(svg, hand);
      const dur = 3600, it = 3;
      const at = (p: { x: number; y: number }, sc = 1) => `translate(${p.x}px, ${p.y}px) scale(${sc})`;
      hand.animate([
        { transform: at(P0), opacity: 0, offset: 0 },
        { transform: at(P0), opacity: 1, offset: 0.08 },
        { transform: at(P0, 0.82), opacity: 1, offset: 0.16 },
        { transform: at(PA, 0.82), opacity: 1, offset: 0.46 },
        { transform: at(PA), opacity: 1, offset: 0.54 },
        { transform: at(PB), opacity: 1, offset: 0.72 },
        { transform: at(PB, 0.82), opacity: 1, offset: 0.78 },
        { transform: at(PB), opacity: 1, offset: 0.86 },
        { transform: at(PB), opacity: 0, offset: 1 },
      ], { duration: dur, iterations: it, easing: 'ease-in-out' });
      const len1 = Math.hypot(PA.x - P0.x, PA.y - P0.y);
      l1.style.strokeDasharray = `${len1}`;
      l1.animate([
        { strokeDashoffset: len1, opacity: 1, offset: 0 }, { strokeDashoffset: len1, opacity: 1, offset: 0.16 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.46 }, { strokeDashoffset: 0, opacity: 0.25, offset: 0.78 }, { strokeDashoffset: 0, opacity: 0, offset: 1 },
      ], { duration: dur, iterations: it });
      l2.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1, offset: 0.82 }, { opacity: 1, offset: 0.95 }, { opacity: 0, offset: 1 }], { duration: dur, iterations: it });
      rA.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.44 }, { opacity: 1, offset: 0.5 }, { opacity: 0.6, offset: 0.95 }, { opacity: 0, offset: 1 }], { duration: dur, iterations: it });
      rB.animate([{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.76 }, { opacity: 1, offset: 0.8 }, { opacity: 0.6, offset: 0.95 }, { opacity: 0, offset: 1 }], { duration: dur, iterations: it });
      this.linkTutTimer = window.setTimeout(() => { hand.remove(); svg.remove(); this.linkTutTimer = window.setTimeout(() => this.closeLinkTutorial(), 4000); }, dur * it);
    } else this.linkTutTimer = window.setTimeout(() => this.closeLinkTutorial(), 10000);
  }

  private closeLinkTutorial() {
    clearTimeout(this.linkTutTimer);
    this.linkTutEl?.remove();
    this.linkTutEl = null;
  }

  // ------------------------------------------------------------ helpers
  get all() { return [...this.fixed, ...this.mine]; }
  private stageEl!: HTMLElement;

  /**
   * Before playing: the level's MISSION, big and first (what has to happen). The story, the key idea
   * and the prediction question are optional ("Pensar antes"); whoever opens them also gets the
   * "¿Va a funcionar?" question on the first run (Predict → Observe → Explain), the rest just plays.
   */
  showBriefing() {
    const b = this.o.brief;
    if (!b) return;
    this.briefEl?.remove();
    const lv = this.o.level;
    const gears = h('span', { class: 'gears', title: T('difficulty'), 'aria-label': `${T('difficulty')}: ${b.diff}/5` },
      ...Array.from({ length: 5 }, (_, i) => h('span', { class: i < b.diff ? 'on' : '' }, '⚙')));
    const close = () => {
      card.classList.add('out');
      setTimeout(() => card.remove(), 220);
      this.briefEl = null;
      this.highlightUntil = this.now + 3.5;
      audio.ui('pick');
    };
    const goals = lv.goals.map((g) => goalText(g));
    const mission = h('div', { class: 'mission' },
      h('div', { class: 'mission-kicker' }, tx('missionKicker')),
      h('ul', { class: 'mission-goals' }, ...goals.map((g) => h('li', {}, h('span', { class: 'mg-ic', 'aria-hidden': 'true' }, '🎯'), h('span', {}, g)))),
      this.sim?.sparksTotal ? h('p', { class: 'mission-stars' }, tx('missionStars')) : null);
    // the optional part: the story, the key idea and a question to think about first
    const more = h('div', { class: 'brief-more', hidden: true },
      L(lv.intro) ? h('p', { class: 'brief-intro' }, personalize(L(lv.intro))) : null,
      h('div', { class: 'brief-rows' },
        h('div', { class: 'brief-idea' }, h('span', { class: 'brief-ic' }, uic('bulb')), h('p', {}, L(b.idea))),
        h('div', { class: 'brief-ask' }, h('span', { class: 'brief-ic q', 'aria-hidden': 'true' }, '?'), h('p', {}, h('span', { class: 'sr-only' }, `${T('predict')}: `), L(b.ask)))));
    const think = h('button', { class: 'btn ghost brief-think', 'aria-expanded': 'false', onclick: () => {
      const open = more.hidden;
      more.hidden = !open;
      think.setAttribute('aria-expanded', String(open));
      think.lastChild!.textContent = open ? tx('briefLess') : tx('briefMore');
      if (open) { this.reflect = true; speak(`${personalize(L(lv.intro))} ${L(b.idea)} ${L(b.ask)}`); }
      fitPanel(card, { margin: 4 });
    } }, uic('bulb'), h('span', {}, tx('briefMore')));
    const go = h('button', { class: 'btn primary big-go', onclick: close }, uic('rocket'), chispa('briefGo'));
    const eng = this.o.engineer;
    const engBtn = eng ? h('button', { class: `btn brief-eng ${eng.done ? 'done' : ''}`, onclick: () => { card.remove(); this.briefEl = null; eng.onClick(); } },
      h('span', { class: 'be-ic', 'aria-hidden': 'true' }, '🛠️'),
      h('span', { class: 'be-txt' }, h('strong', {}, eng.name, eng.done ? ' ✅' : ''), h('small', {}, eng.desc))) : null;
    const card = h('div', { class: `briefing ${eng ? 'with-eng' : ''}`, role: 'dialog', 'aria-label': L(lv.title) },
      h('div', { class: 'brief-head' },
        h('div', { class: 'mascot', html: chispaSVG(52) }),
        h('h2', {}, L(lv.title), gears)),
      this.o.turn ? h('div', { class: 'brief-turn' }, `👥 ${this.o.turn}`) : null,
      mission,
      engBtn,
      more,
      h('div', { class: 'brief-go-row' },
        think,
        this.o.briefExtra ? h('button', { class: 'btn brief-extra', onclick: () => { card.remove(); this.briefEl = null; this.o.briefExtra!.onClick(); } }, this.o.briefExtra.label) : null,
        go),
    );
    this.briefEl = card;
    this.stageEl.append(card);
    speak(`${tx('missionKicker')}: ${goals.join('. ')}`);
    fitPanel(card, { margin: 4 });
    setTimeout(() => focusForKeys(card.querySelector<HTMLElement>('.big-go')), 50);
  }

  /**
   * Asking Chispa for help. Levels with clues get up to three thinking clues
   * (look → think → try), never the answer. Only after many tries (see checkStuck)
   * can she also show a ghost part.
   */
  hint() {
    this.hintBtn?.classList.remove('pulse');
    const clues = this.o.challenge ? undefined : CLUES[this.o.level.id];
    if (!clues) return this.legacyHint();
    if (this.clueEl) { this.closeClues(); return; }
    // one card at a time: Chispa's last bubble makes way for her clues
    this.bubble.classList.add('hidden');
    if (this.clueStep === 0) { this.clueStep = 1; speak(personalize(L(clues[0]))); }
    this.renderClues();
  }

  private closeClues() { this.clueEl?.remove(); this.clueEl = null; }

  private renderClues() {
    const clues = CLUES[this.o.level.id]!;
    this.closeClues();
    const kinds = [['👀', T('clueLook')], ['🤔', T('clueThink')], ['🔧', T('clueTry')]];
    const canGhost = this.tries >= 10 && !!this.o.level.solution?.length;
    const list = h('ol', { class: 'clue-list' }, ...clues.slice(0, this.clueStep).map((c, i) =>
      h('li', { class: i === this.clueStep - 1 ? 'fresh' : '' }, h('span', { class: 'clue-kind' }, `${kinds[i][0]} ${kinds[i][1]}`), h('p', {}, personalize(L(c))))));
    const more = this.clueStep < 3
      ? h('button', { class: 'btn primary small', onclick: () => { this.clueStep++; speak(personalize(L(clues[this.clueStep - 1]))); this.renderClues(); } }, `💡 ${T('clueMore', { n: String(this.clueStep + 1) })}`)
      : canGhost
        ? h('button', { class: 'btn small', onclick: () => { this.closeClues(); this.ghostHelp(); } }, `👻 ${T('clueGhost')}`)
        : h('p', { class: 'clue-end' }, personalize(T('clueEnd')));
    this.clueEl = h('div', { class: 'clue-card', role: 'dialog', 'aria-label': T('hint') },
      h('div', { class: 'clue-head' }, h('div', { class: 'mascot', html: chispaSVG(44) }), h('strong', {}, T('clueTitle', { a: String(this.clueStep) })),
        h('button', { class: 'btn icon tiny', 'aria-label': T('close'), html: icon('close'), onclick: () => this.closeClues() })),
      list, more);
    this.stageEl.append(this.clueEl);
    fitPanel(this.clueEl, { min: 0.55, margin: 6 });
    this.hintBtn?.setAttribute('data-left', String(3 - this.clueStep));
  }

  /** The last-resort help: a ghost part plus the explicit hint (only after many tries). */
  private ghostHelp() {
    const sol = this.o.level.solution ?? [];
    if (!sol.length) return;
    this.hintStep = Math.max(1, this.hintStep);
    const missing = sol.filter((s) => !this.mine.some((m) => m.t === s.t && Math.hypot(m.x - s.x, m.y - s.y) < 60));
    const pick = this.hintStep === 1 ? missing.slice(0, 1) : missing;
    this.ghosts = (pick.length ? pick : sol.slice(0, 1)).map((p) => ({ ...p }));
    this.ghostUntil = this.now + 7;
    this.say(`${chispa('ghostHint')} ${personalize(L(this.o.level.hint))}`, 9000);
    this.hintStep = Math.min(2, this.hintStep + 1);
  }

  /** Levels without clues (e.g. shared custom levels): words first, then ghost parts. */
  private legacyHint() {
    if (this.hintStep === 0 || !this.o.level.solution?.length) {
      this.say(personalize(L(this.o.level.hint)), 8000);
      this.hintStep = 1;
    } else this.ghostHelp();
  }

  private gravityPicker() {
    const opts: [number, string][] = [[1, T('gravEarth')], [0.17, T('gravMoon')], [2.5, T('gravJupiter')], [0, T('gravZero')]];
    const sel = h('select', { class: 'grav', 'aria-label': T('gravity'), title: T('gravity') }) as HTMLSelectElement;
    for (const [v, n] of opts) sel.append(h('option', { value: String(v), selected: Math.abs(v - this.gravity) < 0.01 }, `🌍 ${n}`));
    sel.addEventListener('change', () => { this.gravity = Number(sel.value); this.r.theme = this.boardTheme; this.offEarth(); this.stop(); this.o.onChange?.(this.mine); });
    return sel;
  }

  private airPicker() {
    const opts: [number, string][] = [[1, T('airNormal')], [0, T('airVacuum')], [3, T('airThick')]];
    const sel = h('select', { class: 'grav', 'aria-label': T('air'), title: T('air') }) as HTMLSelectElement;
    for (const [v, n] of opts) sel.append(h('option', { value: String(v), selected: Math.abs(v - this.air) < 0.01 }, `💨 ${n}`));
    sel.addEventListener('change', () => { this.air = Number(sel.value); this.stop(); this.o.onChange?.(this.mine); });
    return sel;
  }

  /** number of parts the player placed (for the "elegant solution" medal) */
  get partsUsed() { return this.mine.length; }
  /** pieces that joined the chain reaction in the last run */
  get chainLength() { return this.chain.size; }

  private inventoryLeft(t: PartType) {
    if (this.o.mode !== 'puzzle') return Infinity;
    const total = this.o.level.inventory[t] ?? 0;
    const left = total - this.mine.filter((p) => p.t === t).length;
    // "con N piezas o menos": once the budget is used up nothing else comes out of the box
    return Math.min(left, partsLimit(this.o.challenge) - this.mine.length);
  }

  private renderToolbox() {
    this.toolbox.innerHTML = '';
    const types = this.o.mode === 'puzzle'
      ? TOOLBOX_ORDER.filter((t) => (this.o.level.inventory[t] ?? 0) > 0)
      : this.o.tools?.length ? this.o.tools.filter((t) => CATALOG[t])
        : TOOLBOX_ORDER.filter((t) => this.o.mode === 'editor' || t !== 'spark');
    if (types.length === 0) this.toolbox.append(h('div', { class: 'empty' }, '—'));
    // parts the player hasn't used or looked up yet carry a ✨ (play testers didn't know what a new part did):
    // a part counts as known once it is on the board, its card was opened, or its level is already won
    const seen = store().seen;
    const known = (t: PartType) => !!seen[`pt:${t}`];
    const learn = (t: PartType) => { if (!known(t)) { seen[`pt:${t}`] = true; save(); } };
    if (this.o.mode === 'puzzle') {
      // (a part from a level already won is known, also for players whose save predates the ✨)
      const st = store().stars;
      for (const lv of LEVELS) if ((st[lv.id] ?? 0) > 0) (Object.keys(lv.inventory) as PartType[]).forEach(learn);
      this.mine.forEach((p) => learn(p.t));
    }
    const markNew = this.o.mode === 'puzzle' && !this.o.coach;
    const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
    for (const t of types) {
      const left = this.inventoryLeft(t);
      // its name for screen readers starts with what the tile shows (short name and how many are left)
      const item = h('button', { class: `tool ${left <= 0 ? 'used' : ''}`, 'data-t': t, 'aria-label': `${L(CATALOG[t].short)}${Number.isFinite(left) ? ` ${left}` : ''} · ${L(CATALOG[t].name)}`, title: L(CATALOG[t].name) },
        partIcon(t, 48),
        h('span', { class: 'tlabel' }, L(CATALOG[t].short)),
        Number.isFinite(left) ? h('span', { class: 'count' }, String(left)) : null,
        markNew && !known(t) ? h('span', { class: 'newdot', 'aria-hidden': 'true' }, '✨') : null);
      if (markNew && !known(t)) item.classList.add('new');
      // Enter / Space on the focused part, or a gamepad's A (a click with no pointer): it goes on the board
      item.addEventListener('click', (e) => { if (e.detail === 0) this.placeFromKeys(t); });
      item.addEventListener('pointerdown', (e) => {
        clearTimeout(hoverTimer);
        // (measured first: starting a drag redraws the toolbox)
        const rect = item.getBoundingClientRect();
        this.startToolDrag(e, t);
        this.armLongPress(e, t, rect);
      });
      // with a mouse, resting on a part shows what it does (the same card a long press opens)
      let hoverTimer = 0;
      if (hover) {
        item.addEventListener('pointerenter', (e) => {
          if (e.pointerType !== 'mouse') return;
          clearTimeout(hoverTimer);
          hoverTimer = window.setTimeout(() => { if (!this.drag && !this.linking && !this.running) { this.openInfoCard(t, item.getBoundingClientRect()); this.infoFromHover = true; } }, 450);
        });
        item.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); if (this.infoFromHover) { this.closeInfoCard(); this.infoFromHover = false; } });
      }
      this.toolbox.append(item);
    }
    requestAnimationFrame(() => this.updateMore());
    // the "Piezas: 1/2" chip follows the board
    if (this.o.challenge?.rule.kind === 'budget' && this.sim) this.renderGoals();
  }

  private renderGoals() {
    this.goalsEl.innerHTML = '';
    const goals = this.o.level.goals;
    this.goalsEl.classList.toggle('many', goals.length >= 3);
    const status = this.sim && this.running ? this.sim.goalStatus() : goals.map(() => false);
    if (this.o.turnGroup) this.goalsEl.append(h('span', { class: 'goal turn', title: this.o.turn, 'aria-label': this.o.turn }, `👥 ${this.o.turnGroup}`));
    if (goals.length === 0) this.goalsEl.append(h('span', { class: 'goal' }, this.o.tools?.length ? `🧪 ${T('pgTitle')}` : T('gFree')));
    goals.forEach((g, i) => {
      // water goals show how much has been caught so far
      const pr = this.sim && this.running ? this.sim.goalProgress(g) : null;
      const txt = goalText(g);
      // with many goals, chips are compact on small screens; tapping one shows the full text
      this.goalsEl.append(h('span', { class: `goal ${status[i] ? 'done' : ''}`, title: txt, onclick: goals.length >= 3 ? () => toast(`🎯 ${txt}`, 2500) : undefined }, status[i] ? '✔ ' : '🎯 ', h('span', { class: 'gtxt' }, txt),
        pr && !status[i] ? h('span', { class: 'gprog' }, ` 💧${pr.n}/${pr.of}`) : null));
    });
    if (this.o.mode === 'puzzle' && this.sim.sparksTotal) {
      const got = this.running ? this.sim.sparksGot : 0;
      const all = this.o.challenge?.rule.kind === 'sparks';
      this.goalsEl.append(h('span', { class: `goal sparks ${all ? 'ch-rule' : ''} ${all && got >= this.sim.sparksTotal ? 'done' : ''}`, title: all ? T('chSparksChip') : undefined }, `⭐ ${got}/${this.sim.sparksTotal}${all ? ` ${T('chAll')}` : ''}`));
    }
    if (this.o.challenge) this.goalsEl.append(this.challengeChip(this.o.challenge));
  }

  /** the challenge rule as one more goal chip: banned part, parts budget, gravity or timer */
  private challengeChip(ch: Challenge) {
    const r = ch.rule;
    const chip = (txt: string, cls = '', title = txt) => h('span', { class: `goal ch-rule ${cls}`, title, 'data-rule': r.kind }, txt);
    switch (r.kind) {
      case 'without': return chip(`🚫 ${T('chWithoutChip', { x: L(CATALOG[r.part].short).toLowerCase() })}`);
      case 'budget': { const n = this.mine.length; return chip(`🧩 ${T('chPartsChip')}: ${n}/${r.max}`, n > r.max ? 'over' : n === r.max ? 'full' : ''); }
      case 'gravity': return chip(r.g < 0.5 ? `🌙 ${T('gravMoon')}` : r.g > 1.5 ? `🪐 ${T('gravJupiter')}` : `🌍 ${T('gravEarth')}`, 'grav', T('gravity'));
      case 'sparks': return h('span', { class: 'hidden' });
      case 'fast': {
        const t = this.running ? (this.sim.won ? winTime(this.sim) : this.sim.time) : 0;
        const dec = (v: number) => v.toFixed(1).replace('.', T('decimal'));
        return chip(`⏱️ ${dec(t)} / ${r.sec} s`, t > r.sec ? 'over' : this.sim.won && this.running ? 'done' : '', T('chFastChip', { n: String(r.sec) }));
      }
      case 'build': return chip(`🛠️ ${T('chBuildChip')}`, 'build', r.take.length === 1 ? T('chDescBuild1') : T('chDescBuildN', { n: String(r.take.length) }));
    }
  }

  /** Chispa says something in the bubble; `mood` changes her face and how she moves (oops: scratches her head) */
  say(text: string, ms = 6000, top = false, mood?: ChispaMood) {
    speak(text);
    this.bubble.classList.toggle('top', top);
    this.bubble.innerHTML = '';
    const face = h('div', { class: `mascot${mood ? ` react-${mood}` : ''}`, html: chispaSVG(64, mood ?? 'happy') });
    if (mood === 'oops') face.append(h('span', { class: 'react-mark', 'aria-hidden': 'true' }, '?'));
    this.bubble.append(face, h('p', {}, text),
      h('button', { class: 'btn icon tiny', 'aria-label': 'OK', html: icon('close'), onclick: () => this.bubble.classList.add('hidden') }));
    this.bubble.classList.remove('hidden');
    clearTimeout((this.bubble as any)._t);
    (this.bubble as any)._t = setTimeout(() => this.bubble.classList.add('hidden'), ms);
  }

  // ------------------------------------------------------------ sim
  private rebuild() {
    this.sim = new Simulation({ parts: this.all, goals: this.o.level.goals, gravity: this.gravity, air: this.air });
    const all = this.all;
    this.bad = this.mine.filter((p) => !isLink(p) && !placementValid(p, all));
    this.playBtn?.classList.toggle('blocked', this.bad.length > 0 && !this.running);
  }

  /** Red parts on the board: the machine doesn't start. Chispa says why and the red parts throb. */
  private blockedByBad() {
    this.rebuild();
    if (!this.bad.length) return false;
    this.badFlashUntil = this.now + 1.6;
    audio.ui('error');
    this.haptic('invalid');
    // up top, so it never covers the red part (most parts sit low on the board)
    this.say(this.bad.length === 1 ? T('misplacedRun1') : T('misplacedRunN', { n: String(this.bad.length) }), 6000, true);
    return true;
  }

  /** once per player, on a touch screen: two fingers on the chosen part also move, turn and resize it */
  private maybePinchTip(p: Placement) {
    const st = store().stats;
    if (st.pinchTip || this.gestureMode || this.o.coach || !matchMedia('(pointer: coarse)').matches) return;
    const m = CATALOG[p.t];
    if (!m.rotStep && !m.resizable) return;
    st.pinchTip = 1; save();
    setTimeout(() => { if (!this.destroyed && !this.running) this.say(T('pinchTip'), 7000, true); }, 600);
  }

  /** a part left where it can't stay: it keeps its place, in red, with a short note */
  private leftBad(p: Placement) {
    audio.ui('error');
    this.haptic('invalid');
    toast(T('misplacedDrop'), 2600);
    this.select(p);
  }

  toggleRun() {
    audio.unlock();
    if (!this.running && this.blockedByBad()) { this.closePredict(); return; }
    if (this.predictEl) { this.closePredict(); this.start(); return; }
    if (this.running) this.stop();
    else if (this.wantsPrediction()) this.askPrediction();
    else this.start();
  }

  /** "¿Va a funcionar?" now and then: the 1st run of an unsolved level, then every 3rd (never in the tutorial, sandbox or custom levels, and not for adult profiles) */
  private wantsPrediction() {
    // playing in pairs: the guesser always says it before the run
    if (this.duo) return true;
    // only for whoever chose to think first (the briefing's "Pensar antes"): the rest just plays
    return this.reflect && this.o.mode === 'puzzle' && !isAdult() && !this.o.coach && !!this.o.brief && !(store().stars[this.o.level.id] > 0) && this.runsHere % 3 === 0;
  }

  private askPrediction() {
    this.closePredict();
    this.cancelLink(false);
    this.select(null);
    this.briefEl?.remove();
    this.briefEl = null;
    this.closeClues();
    this.bubble.classList.add('hidden');
    const go = (p: 'yes' | 'no' | 'maybe' | null) => { audio.ui(p ? 'pick' : 'click'); this.closePredict(); this.start(); this.prediction = p; };
    const choice = (p: 'yes' | 'no' | 'maybe', emoji: string, label: string) =>
      h('button', { class: `btn predict-${p}`, onclick: () => go(p) }, h('span', { class: 'pe', 'aria-hidden': 'true' }, emoji), h('span', {}, label));
    this.predictEl = h('div', { class: `predict${this.calm ? ' calm' : ''}`, role: 'dialog', 'aria-label': T('predictQ') },
      h('div', { class: 'predict-head' }, h('div', { class: 'mascot', html: chispaSVG(44) }),
        this.duo ? h('div', {}, h('strong', {}, ft('duoAsk', { who: duoName(duoGuesser()) })), h('span', {}, ft('duoAskSub')))
          : h('div', {}, h('strong', {}, T('predictQ')), h('span', {}, T('predictSub')))),
      h('div', { class: 'predict-choices' }, choice('yes', '✅', T('predictYes')), choice('no', '❌', T('predictNo')), choice('maybe', '🤔', T('predictMaybe'))),
      h('button', { class: 'btn ghost small predict-skip', 'aria-label': T('predictSkip'), title: T('predictSkip'), onclick: () => go(null) }, '⏭️'));
    this.stageEl.append(this.predictEl);
    speak(T('predictQ'));
    fitPanel(this.predictEl, { min: 0.7, margin: 4 });
    setTimeout(() => focusForKeys(this.predictEl?.querySelector<HTMLElement>('.predict-yes')), 50);
  }

  private closePredict() { this.predictEl?.remove(); this.predictEl = null; }

  /** the run ended (won, or came to rest): was the guess right? Returns Chispa's line, if any */
  private judgePrediction(won: boolean, close: boolean): string {
    const p = this.prediction;
    this.prediction = null;
    const right = !p ? null : won ? p === 'yes' : p === 'no' || (p === 'maybe' && close);
    // playing in pairs: points for the builder and the guesser, then they swap (no shop stars)
    if (this.duo) {
      const line = duoAfterRun(won, right);
      duoRefresh(this.duo);
      return line;
    }
    if (!p) return '';
    if (!right) return won ? '' : chispa('predictWrong');
    // +1 star in the wallet (see shop.ts earned()), at most 3 per level so it can't be farmed
    const s = store().stats, k = `pred:${this.o.level.id}`;
    if ((s[k] ?? 0) < 3) {
      s[k] = (s[k] ?? 0) + 1;
      track('predictStars', 1);
      return `${chispa('predictRight')} ${T('predictStar')}`;
    }
    track('predictRight', 1);
    return chispa('predictRight');
  }

  /** the "👻 previous attempt" switch (on by default) */
  private prevToggle() {
    const b = h('button', { class: `btn icon tog prev-tog${this.showPrev ? ' on' : ''}`, title: T('prevRun'), 'aria-label': T('prevRun'), 'aria-pressed': String(this.showPrev) }, '👻');
    b.addEventListener('click', () => {
      audio.ui('click');
      this.showPrev = !this.showPrev;
      store().stats.prevOff = this.showPrev ? 0 : 1;
      save();
      b.setAttribute('aria-pressed', String(this.showPrev));
      b.classList.toggle('on', this.showPrev);
      if (this.showPrev && this.prevPaths.length && !this.running) this.say(T('prevRunOn'), 4000);
    });
    return b;
  }

  /** what the learning helpers see each physics step (read-only) */
  private observe() {
    if (!this.approach && !this.recorder) return;
    const w = probesOf(this.sim);
    this.approach?.sample(w);
    this.recorder?.sample(w);
  }

  start() {
    if (this.blockedByBad()) return;
    this.cancelLink(false);
    this.select(null);
    this.briefEl?.remove();
    this.briefEl = null;
    this.closeClues();
    this.bubble.classList.add('hidden');
    this.ghosts = [];
    this.tries = this.o.onRun?.() ?? this.tries + 1;
    this.runPops = 0; this.runBoings = 0; this.runDominoes = 0;
    this.runsHere++;
    this.prediction = null;
    this.closePredict();
    this.nearMiss = null;
    if (this.gravity < 0.5) track('lowgrav', 1, 'max');
    if (this.air === 0) track('vacuum', 1, 'max');
    this.r.resetFx();
    this.rebuild();
    this.travel = []; this.lastPos = [];
    this.chain.clear(); this.chainAt = 0; this.angle0 = [];
    this.goalSeen = this.o.level.goals.map(() => false); this.hitStopUntil = 0;
    this.endDrama(false); this.dramaRuns = 0; this.dramaPrev = [];
    this.approach = this.o.mode === 'puzzle' ? new ApproachTracker(this.o.level.goals) : null;
    this.recorder = new PathRecorder();
    this.running = true;
    this.won = false;
    this.restFrames = 0;
    this.toldNotYet = false;
    this.acc = 0;
    audio.ui('whoosh');
    this.updatePlayBtn();
    this.updateUndo();
    this.closeLinkTutorial();
    this.closeInfoCard();
    this.el.classList.add('running');
    this.measure?.start();
    this.timeline?.start();
    if (this.draw?.drawing) this.draw.toggle(false);
  }

  stop() {
    this.endDrama(false);
    // a run that didn't make it: how close was the drawn prediction? (a win says it with the cheer)
    if (this.running && !this.won && this.recorder && this.draw) {
      const v = this.draw.verdict(this.recorder.result());
      if (v) setTimeout(() => { if (!this.destroyed) this.say(v, 6000); }, 60);
    }
    // keep this attempt's paths: they show as the "ghost" while the player changes things
    if (this.running && this.recorder) { const paths = this.recorder.result(); if (paths.length) this.prevPaths = paths; }
    this.recorder = null;
    this.approach = null;
    this.prediction = null;
    this.running = false;
    this.rebuild();
    this.updatePlayBtn();
    this.updateUndo();
    this.renderGoals();
    this.el.classList.remove('running');
    this.measure?.stop();
    this.timeline?.stop();
  }

  /** Playback speed: cycles slow motion → normal → ×1.5 → ×2 (physics is unchanged, only how fast we watch it) */
  private speedButton() {
    const SPEEDS = [1, 1.5, 2, 0.3];
    const label = () => (this.speed === 0.3 ? '🐢 ×0,3' : this.speed === 1 ? '⏩ ×1' : this.speed === 1.5 ? '🐇 ×1,5' : '🚀 ×2').replace(',', T('decimal'));
    const b = h('button', { class: 'btn speed tog', title: T('speed'), 'aria-label': `${T('speed')}: ${label()}` }, label());
    this.refreshSpeed = () => {
      b.textContent = label();
      b.setAttribute('aria-label', `${T('speed')}: ${label()}`);
      b.classList.toggle('on', this.speed !== 1);
    };
    b.addEventListener('click', () => {
      audio.ui('click');
      this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
      if (this.speed === 0.3) track('slowmo', 1, 'max');
      if (this.speed === 2) track('fastfwd', 1, 'max');
      this.refreshSpeed();
    });
    return b;
  }

  private updatePlayBtn() {
    // after a run that didn't make it, the stop button says what to do next and calls attention
    const retry = this.running && this.toldNotYet && !this.won;
    this.playBtn.innerHTML = this.running ? `${icon(retry ? 'reset' : 'stop')}<span>${retry ? L(RETRY) : T('stop')}</span>` : `${icon('play')}<span>${T('start')}</span>`;
    // the label can be hidden on small screens (just the icon): screen readers still get the name
    this.playBtn.setAttribute('aria-label', this.running ? (retry ? L(RETRY) : T('stop')) : T('start'));
    this.playBtn.classList.toggle('stopping', this.running);
    this.playBtn.classList.toggle('retry', retry);
  }

  private frame(now: number) {
    if (this.destroyed) return;
    noteFrame(now);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.now = now / 1000;
    this.last = now;
    if (this.running && !this.timeline?.paused) {
      this.updateDrama(dt);
      this.acc += dt * STEPS_PER_SEC * this.speed * this.hitStop() * this.dramaK;
      let n = 0;
      while (this.acc >= 1 && n < 20) { this.sim.step(); this.observe(); this.timeline?.record(this.sim); this.acc -= 1; n++; }
      if (this.acc > 20) this.acc = 0;
      if (n) this.measureTravel();
      const feel = store().vibrate !== false;
      for (const e of this.sim.fx) {
        audio.fx(e); this.r.fx(e);
        buzzFx(e, feel);
        if (CHAIN_FX.has(e.kind)) { const k = fxKey(e); if (!this.chain.has(k)) this.joinChain(k, e.x, e.y); }
        if (e.kind === 'spark') this.flyStar(e.x, e.y);
        this.measure?.fx(e.kind);
        if (this.why) this.whyEvent(e.kind, e.power ?? 0);
        if (e.kind === 'pop' && ++this.runPops === 3) track('popsRun', 3, 'max');
        if (e.kind === 'boing' && ++this.runBoings === 5) track('boingsRun', 5, 'max');
      }
      if (this.sim.steps % 60 === 0) {
        const fallen = this.sim.parts.filter((p) => p.type === 'domino' && Math.abs(Math.sin(p.main.angle)) > 0.5).length;
        if (fallen >= 20 && this.runDominoes < 20) { this.runDominoes = fallen; track('dominoRun', fallen, 'max'); }
      }
      this.sim.fx.length = 0;
      if (this.sim.steps % 12 === 0) this.renderGoals();
      if (n) this.cheerGoals();
      if (this.sim.won && !this.won) {
        this.won = true;
        this.lastWin = { step: this.sim.wonAt, goal: this.lastGoal };
        this.haptic('win');
        this.renderGoals();
        this.approach = null;
        const guess = this.judgePrediction(true, false);
        // a long chain reaction gets its own cheer (and counts for the notebook)
        const chainN = this.chain.size;
        if (chainN >= 2) track('chainRun', chainN, 'max');
        const cheer = chainN >= 6 ? tx('chainCheer', { n: chainN }) : '';
        const drawn = this.draw?.verdict(this.recorder?.result() ?? []) ?? '';
        if (guess || cheer || drawn) this.say([drawn, guess, cheer].filter(Boolean).join(' '), drawn ? 3600 : 2600);
        const stars = 1 + Math.min(2, this.sim.sparksGot);
        // the big moment: a word over the board and a short slow motion (not in calm mode or a replay)
        const big = this.o.mode === 'puzzle' && !this.holdWin;
        if (big) {
          const e = { kind: 'goalAll' as const, x: BOARD_W / 2, y: BOARD_H / 2, power: this.tries };
          audio.fx(e); this.r.fx(e);
          if (!this.calm) this.hitStopUntil = this.now + HIT_STOP;
        }
        const fire = () => !this.destroyed && this.o.onWin?.(stars, this.sim);
        // during the slow-motion replay the win dialog waits until the replay is over
        if (this.holdWin) this.heldWin = fire; else setTimeout(fire, big && !this.calm ? 1750 : 1300);
      }
      this.checkStuck();
    }
    if (this.o.coach) this.advanceCoach();
    else if (!this.linkTutEl && this.now > this.linkTutAt) { this.linkTutAt = this.now + 0.6; this.maybeLinkTutorial(); }
    this.stepViewAnim(now);
    const drawNow = () => this.r.draw(this.sim, now / 1000, {
      selected: this.running ? null : this.selected,
      invalid: this.invalid,
      bad: this.running ? undefined : this.bad,
      badPulse: this.now < this.badFlashUntil ? 0.5 + 0.5 * Math.sin(this.now * 14) : 0,
      ghost: null,
      trails: this.trails,
      arrows: this.arrows || !!this.why,
      forces: !!this.why,
      grid: !this.running,
      editorLocks: this.o.mode === 'editor',
      ghosts: !this.running && this.now < this.ghostUntil ? this.ghosts : undefined,
      prevPaths: this.showPrev && this.o.mode !== 'editor' ? this.prevPaths : undefined,
      prevAlpha: this.running ? 0.45 : 1,
      nearMiss: this.nearMiss && this.now - this.nearMiss.t0 < 4 ? { at: this.nearMiss.at, target: this.nearMiss.target, age: this.now - this.nearMiss.t0 } : null,
      highlight: !this.running && !this.briefEl && this.now < this.highlightUntil ? this.goalTargets() : undefined,
      link: this.linking && !this.running ? { kind: this.linking.kind, pts: this.linking.pts, finger: this.linking.finger, ok: this.linking.ok, targets: this.linkTargets() } : null,
    }, this.running);
    // paused on the time bar: the board shows the chosen moment of the run
    if (this.timeline?.paused) this.timeline.show(this.sim, drawNow); else drawNow();
    this.measure?.frame(this.sim, this.running && !this.timeline?.paused);
    this.draw?.frame();
    // the gamepad's stick moves the selected part (or the link being hooked) instead of the focus
    this.el.classList.toggle('kb-sel', !this.running && !!(this.selected || this.linking));
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // ------------------------------------------------------------ tutorial coach
  private coachDone(id: string): boolean {
    const tilted = (p: Placement) => (p.a ?? 0) % 180 !== 0;
    switch (id) {
      case 'place': return this.mine.length > 0;
      case 'rotate': return this.mine.some(tilted);
      // only once its card was on screen, and a clear stretch: turning with two fingers also
      // stretches a little, which used to tick this step off before anyone could read it
      case 'stretch': return this.coachStretchFrom !== null && this.mine.some((p) => (p.w ?? 200) >= this.coachStretchFrom! + 40);
      case 'position': return this.mine.some((p) => tilted(p) && Math.abs(p.x - 260) < 170 && p.y > 220 && p.y < 640);
      case 'play': return this.running;
      case 'watch': return this.won;
    }
    return false;
  }

  private advanceCoach() {
    const steps = this.o.coach!;
    let i = Math.max(0, this.coachIdx);
    while (i < steps.length && this.coachDone(steps[i].id)) i++;
    if (i !== this.coachIdx) { if (i > this.coachIdx && this.coachIdx >= 0) audio.ui('pick'); this.coachIdx = i; this.renderCoach(); }
  }

  renderCoach() {
    const steps = this.o.coach;
    if (!steps) return;
    for (const el of [this.toolbox, this.playBtn, this.canvas]) el.classList.remove('coach-hl');
    const st = steps[this.coachIdx];
    if (!st) { this.coachEl.classList.add('hidden'); return; }
    if (st.id === 'stretch' && this.coachStretchFrom === null) this.coachStretchFrom = Math.max(200, ...this.mine.map((p) => p.w ?? 200));
    this.coachEl.innerHTML = '';
    this.coachEl.append(h('div', { class: 'mascot', html: chispaSVG(46) }),
      h('div', {}, h('div', { class: 'coach-step' }, T('stepOf', { a: String(this.coachIdx + 1), b: String(steps.length) })), h('p', {}, L(this.gestureMode ? st.gestures : st.menu))));
    this.coachEl.classList.remove('hidden');
    speak(L(this.gestureMode ? st.gestures : st.menu));
    ({ toolbox: this.toolbox, play: this.playBtn, board: this.canvas })[st.target].classList.add('coach-hl');
    requestAnimationFrame(() => this.placeCoach());
  }

  /** Puts the coach card in the corner of the stage where it hides the fewest parts (never the ball). */
  private placeCoach() {
    const el = this.coachEl;
    if (el.classList.contains('hidden')) return;
    const sr = this.stageEl.getBoundingClientRect(), cr = this.canvas.getBoundingClientRect();
    const m = 8;
    // wide screens with free space beside the board: use that side column, nothing gets covered
    const vr = this.r.viewRect();
    const side = Math.max(cr.left - sr.left + vr.x, sr.right - (cr.left + vr.x + vr.w));
    el.style.width = '';
    if (side >= 170) {
      el.style.width = `${side - 2 * m}px`;
      const leftSide = cr.left - sr.left + vr.x >= side - 1;
      el.style.left = `${leftSide ? m : sr.width - side + m}px`;
      el.style.top = `${m}px`;
      el.classList.add('side');
      return;
    }
    el.classList.remove('side');
    const w = el.offsetWidth, hh = el.offsetHeight;
    const pts = this.all.filter((p) => p.t !== 'spark').map((p) => {
      const q = this.r.toScreen(p.x, p.y);
      return { x: q.x + cr.left - sr.left, y: q.y + cr.top - sr.top, r: 50 * this.r.scale, w: CATALOG[p.t].dynamic ? 10 : 1 };
    });
    const spots = [[sr.width - w - m, m], [m, m], [sr.width - w - m, sr.height - hh - m], [m, sr.height - hh - m]];
    // (the zoom buttons live in the bottom-left corner)
    const vc = this.viewCtl.getBoundingClientRect();
    let best = spots[0], bestScore = Infinity;
    for (const [x, y] of spots) {
      let score = 0;
      if (vc.width && vc.right - sr.left > x && vc.left - sr.left < x + w && vc.bottom - sr.top > y && vc.top - sr.top < y + hh) score += 5;
      for (const p of pts) if (p.x + p.r > x && p.x - p.r < x + w && p.y + p.r > y && p.y - p.r < y + hh) score += p.w;
      if (score < bestScore) { bestScore = score; best = [x, y]; }
    }
    el.style.left = `${Math.max(m, best[0])}px`;
    el.style.top = `${Math.max(m, best[1])}px`;
  }

  /** a collected spark flies from the board to the star counter in the header */
  private flyStar(bx: number, by: number) {
    if (store().a11y.calm) return;
    const target = this.goalsEl.querySelector('.goal.sparks') as HTMLElement | null;
    if (!target) return;
    const cr = this.canvas.getBoundingClientRect();
    const vr = this.r.viewRect();
    const f0 = this.r.toScreen(bx, by);
    // zoomed in, a spark outside the view flies from the nearest edge of it
    const from = { x: Math.max(vr.x, Math.min(vr.x + vr.w, f0.x)), y: Math.max(vr.y, Math.min(vr.y + vr.h, f0.y)) };
    const to = target.getBoundingClientRect();
    const st = h('div', { class: 'fly-star' }, '⭐');
    st.style.left = `${cr.left + from.x}px`;
    st.style.top = `${cr.top + from.y}px`;
    document.body.append(st);
    requestAnimationFrame(() => {
      st.style.transform = `translate(${to.left + to.width / 2 - cr.left - from.x}px, ${to.top + to.height / 2 - cr.top - from.y}px) scale(.6)`;
      st.style.opacity = '0.2';
    });
    setTimeout(() => { st.remove(); target.classList.add('bump'); setTimeout(() => target.classList.remove('bump'), 400); }, 750);
  }

  /** what the player should look at: the thing to move and where it must go */
  /** speed factor of the slow motion right after the machine does it: from ×0.25 back to ×1 */
  // ------------------------------------------------------------ the decisive moment
  /**
   * When only one goal is left and the run is about to meet it (the ball right over the basket, the
   * last thing a hair away from the bell...), time slows down and the camera leans in a little;
   * when it's met the "¡Funcionó!" plays at normal speed and the camera goes back. Only how we
   * WATCH changes: the physics are the same steps. Not with "less motion", in replays or videos,
   * nor when the player has zoomed in themselves; at most twice per run.
   */
  private drama: { t0: number; goal: number; min: number; cam: View | null; home: View | null; wonAt: number } | null = null;
  /** the last distance to each goal and when (physics steps): how fast the run is closing in */
  private dramaPrev: { d: number; step: number }[] = [];
  private dramaK = 1;
  private dramaRuns = 0;
  private capturing = false;
  /** the last goal met in this run, and the winning run's last step: where the clip of the decisive moment goes */
  private lastGoal = 0;
  private lastWin: { step: number; goal: number } | null = null;
  /** playing in pairs (src/ui/duo.ts): the scoreboard on the board, or null */
  private duo: HTMLElement | null = null;
  /** the crate skin the player had, put back when a holiday level (presents) ends */
  private giftWas: string | undefined;
  /** movie bars over the board while time is slowed down */
  private cine = h('div', { class: 'cine', 'aria-hidden': 'true' });

  private updateDrama(dt: number) {
    const d = this.drama;
    const k = d && !d.wonAt ? DRAMA_SLOW : 1;
    this.dramaK += (k - this.dramaK) * Math.min(1, dt * (k < 1 ? 7 : 4));
    if (Math.abs(this.dramaK - 1) < 0.01 && !d) this.dramaK = 1;
    if (!d) { this.maybeDrama(); return; }
    const a = this.approach?.currentOf(d.goal) ?? null;
    // met (the win itself comes after the goal holds a moment): back to normal speed for the cheer
    if (!d.wonAt && (this.sim.won || this.sim.goalStatus()[d.goal])) d.wonAt = this.now;
    if (d.wonAt) {
      // the goal is met: hold the close-up a moment, then back to the whole board
      this.cine.classList.remove('on');
      if (this.now - d.wonAt > DRAMA_HOLD) this.endDrama(true);
      return;
    }
    // it went away (or it's taking too long): never mind
    const lost = !a || a.kind !== 'dist' || a.d > d.min + 60 || this.now - d.t0 > DRAMA_MAX;
    if (lost) { this.endDrama(true); return; }
    d.min = Math.min(d.min, a.d);
    if (d.cam) {
      // lean in between the moving thing and its target, gently
      const mid = { x: (a.at.x + a.target.x) / 2, y: (a.at.y + a.target.y) / 2 };
      const span = Math.max(Math.abs(a.at.x - a.target.x) * 1.9, Math.abs(a.at.y - a.target.y) * 2.6, 320);
      const z = Math.max(1, Math.min(DRAMA_ZOOM, BOARD_W / span));
      const e = Math.min(1, dt * 3);
      d.cam = { z: d.cam.z + (z - d.cam.z) * e, cx: d.cam.cx + (mid.x - d.cam.cx) * e, cy: d.cam.cy + (mid.y - d.cam.cy) * e };
      this.applyView(d.cam);
      d.cam = { ...this.r.view }; // as clamped to the board
    }
  }

  private maybeDrama() {
    if (this.o.mode !== 'puzzle' || this.won || this.calm || this.holdWin || this.capturing || !this.approach) return;
    if (this.dramaRuns >= 2 || this.sim.steps < 60) return;
    const status = this.sim.goalStatus();
    const left = status.map((ok, i) => (ok ? -1 : i)).filter((i) => i >= 0);
    if (left.length !== 1) return;
    const g = left[0];
    const a = this.approach.currentOf(g);
    if (!a || a.kind !== 'dist') return;
    // closing in fast enough to get there in about half a second of the simulation
    const prev = this.dramaPrev[g], step = this.sim.steps;
    this.dramaPrev[g] = { d: a.d, step };
    if (!prev || step <= prev.step || a.d > a.near * 2) return;
    const v = (prev.d - a.d) / (step - prev.step);
    if (v < 0.4 || a.d / v > DRAMA_AHEAD * STEPS_PER_SEC) return;
    this.dramaRuns++;
    const user = isZoomed(this.r.view) || !!this.viewAnim;
    const vr = this.r.viewRect();
    Object.assign(this.cine.style, { left: `${vr.x}px`, top: `${vr.y}px`, width: `${vr.w}px`, height: `${vr.h}px` });
    this.cine.classList.add('on');
    this.drama = { t0: this.now, goal: g, min: a.d, cam: user ? null : { ...this.r.view }, home: user ? null : { ...this.r.view }, wonAt: 0 };
    audio.tension();
  }

  /** back to normal speed and, if the camera leaned in, back to where it was */
  private endDrama(animate: boolean) {
    const d = this.drama;
    this.drama = null;
    this.cine.classList.remove('on');
    if (!animate) this.dramaK = 1;
    if (d?.cam && d.home) this.setView(d.home, animate, 650);
  }

  private hitStop() {
    const left = this.hitStopUntil - this.now;
    return left > 0 ? 1 - 0.75 * Math.min(1, left / HIT_STOP) : 1;
  }

  /** A goal met for the first time in this run: a burst over it and a note that climbs with each one. */
  private cheerGoals() {
    if (this.o.mode !== 'puzzle' || !this.goalSeen.length || this.won) return;
    const status = this.sim.goalStatus();
    status.forEach((ok, i) => {
      if (!ok || this.goalSeen[i]) return;
      this.goalSeen[i] = true;
      this.lastGoal = i;
      const at = this.goalSpot(i);
      const e = { kind: 'goal' as const, x: at.x, y: at.y, power: this.goalSeen.filter(Boolean).length };
      audio.fx(e); this.r.fx(e);
      if (!status.every(Boolean)) this.haptic('link');
    });
  }

  /** Where goal i happens on the board: its basket, bell, lamp, zone... where it is right now */
  private goalSpot(i: number): { x: number; y: number } {
    const RECEIVERS = new Set(['basket', 'bell', 'lamp', 'bucket', 'plant', 'cannon', 'zone', 'balloon', 'pin', 'domino', 'puppy', 'hamster', 'bird', 'cat']);
    const t = this.goalTargets([this.o.level.goals[i]]);
    const pl = t.find((p) => RECEIVERS.has(p.t)) ?? t[0];
    if (!pl) return { x: BOARD_W / 2, y: BOARD_H / 3 };
    const live = this.sim.parts.find((sp) => sp.p === pl);
    return live?.main ? { x: live.main.position.x, y: live.main.position.y } : { x: pl.x, y: pl.y };
  }

  private goalTargets(goals = this.o.level.goals): Placement[] {
    const out: Placement[] = [];
    for (const g of goals) {
      if (g.type === 'inBasket') {
        out.push(...this.fixed.filter((p) => p.t === 'basket'));
        out.push(...this.fixed.filter((p) => (g.target ? p.t === g.target : CATALOG[p.t].dynamic)));
      }
      if (g.type === 'popBalloons') out.push(...this.fixed.filter((p) => p.t === 'balloon' || p.t === 'cactus'));
      if (g.type === 'lampOn') out.push(...this.fixed.filter((p) => p.t === 'lamp' || p.t === 'button'));
      if (g.type === 'dominoes') out.push(...this.fixed.filter((p) => p.t === 'domino').slice(0, 1));
      if (g.type === 'ringBell') out.push(...this.fixed.filter((p) => p.t === 'bell'));
      if (g.type === 'fillBucket') out.push(...this.fixed.filter((p) => p.t === 'bucket' || p.t === 'tap'));
      if (g.type === 'waterPlant') out.push(...this.fixed.filter((p) => p.t === 'plant' || p.t === 'tap'));
      if (g.type === 'fireConfetti') out.push(...this.fixed.filter((p) => p.t === 'cannon'));
      if (g.type === 'knockPins') out.push(...this.fixed.filter((p) => p.t === 'pin').slice(0, 1));
      if (g.type === 'reachZone') {
        out.push(...this.fixed.filter((p) => p.t === 'zone'));
        out.push(...this.fixed.filter((p) => (g.target ? p.t === g.target : CATALOG[p.t].dynamic)));
      }
      if (g.type === 'happy') {
        const with_ = g.who === 'puppy' ? 'bone' : g.who === 'bird' ? 'lamp' : null;
        out.push(...this.fixed.filter((p) => p.t === g.who || p.t === with_));
      }
    }
    return [...new Set(out)];
  }

  private checkStuck() {
    if (this.o.mode !== 'puzzle' || this.won || this.toldNotYet) return;
    // something is still on its way (a balloon resting under a plank or a slow swing does not count)
    const moving = this.sim.parts.some((p) => p.alive && CATALOG[p.type].dynamic && Math.hypot(p.main.velocity.x, p.main.velocity.y) > 0.08);
    this.restFrames = moving ? 0 : this.restFrames + 1;
    // the longest winning run takes ~12 s: after 14 s nothing new is going to happen (pendulums and
    // ropes can swing for much longer, and waiting half a minute for "not yet" feels broken)
    if ((this.restFrames > 90 && this.sim.time > 2) || this.sim.time > 14) {
      this.toldNotYet = true;
      this.updatePlayBtn();
      // adaptive help: after many tries Chispa shows the ghost part on her own
      // adaptive help: clues are offered from the 7th try, the ghost part only from the 10th
      const met = this.sim.goalStatus();
      const miss = this.approach?.nearMisses(met)[0];
      this.approach = null;
      const guess = this.judgePrediction(false, !!miss || met.some(Boolean));
      // adults get help only when they ask for it (the 💡 button): no automatic offers
      if (!isAdult() && this.tries >= 10 && this.hintBtn && this.hintStep < 2 && this.o.level.solution?.length) {
        // the adaptive help comes first: no "¡casi!" on top of it
        setTimeout(() => { if (!this.running) this.ghostHelp(); }, 1200);
        this.say(T('autoGhost'), 5000);
        return;
      }
      // nothing placed yet: the advice is the box of parts, which wiggles (not "watch it in slow motion")
      const firstTool = this.o.mode === 'puzzle' && !this.mine.length ? this.toolbox.querySelector<HTMLElement>('.tool:not(.used)') : null;
      if (firstTool && !met.some(Boolean)) {
        this.say(chispa('noPart'), 6000, false, 'oops');
        audio.react('oops');
        firstTool.classList.remove('pulse'); void firstTool.offsetWidth; firstTool.classList.add('pulse');
        firstTool.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        return;
      }
      // "¡Casi!": where the run passed closest to a goal (not the answer, just where it went)
      let line = chispa('notYet');
      if (miss) {
        const a = miss.a;
        this.nearMiss = { at: a.at, target: a.kind === 'dist' ? a.target : undefined, t0: this.now };
        line = a.kind === 'count' ? chispa('nearMissCount', { a: a.n, b: a.of }) : chispa('nearMiss');
        this.haptic('pick');
      }
      if (guess) line = miss ? `${guess} ${line}` : guess;
      // stuck for a while: the next level is open, this one can wait (said once)
      if (this.o.skipLine && !this.skipSaid && this.tries >= SKIP_TRIES) { this.skipSaid = true; line = `${line} ${this.o.skipLine}`; }
      // Chispa doesn't suggest asking for clues before the 7th try
      const offer = !isAdult() && this.tries >= 7 && this.hintBtn && this.hintStep < 2;
      // Chispa's bubble moves to the top when the marker is in the bottom half, so it doesn't cover it
      const top = !!this.nearMiss && this.r.toScreen(this.nearMiss.at.x, this.nearMiss.at.y).y > this.canvas.clientHeight * 0.45;
      // Chispa reacts like the player would: "¡casi!" amazed, a miss with a scratch of the head
      this.say(offer ? `${line} ${chispa('offerHint')}` : line, miss || offer ? 6500 : 5500, top, miss ? 'wow' : 'oops');
      if (!miss) audio.react('oops');
      if (offer) this.hintBtn!.classList.add('pulse');
    }
  }

  // ------------------------------------------------------------ editing
  private canEdit(p: Placement) {
    return this.o.mode !== 'puzzle' ? true : this.mine.includes(p);
  }

  private pick(x: number, y: number): Placement | null {
    // Generous touch target: a finger is ~30 CSS px wide, whatever the board zoom. Parts the
    // player can move win over fixed ones, then the closest, then small/dynamic ones.
    const tol = Math.max(20, 30 / this.r.scale);
    let best: Placement | null = null, bestScore = Infinity;
    for (const p of this.all) {
      if (p.t === 'spark') continue;
      const d = hitDistance(p, x, y);
      const editable = this.canEdit(p);
      if (d > (editable ? tol : 4)) continue;
      // links lose against the parts they hook (their ends sit on those parts)
      const score = (editable ? 0 : 1e6) + d * 10 + (p === this.selected ? -5 : 0) + (CATALOG[p.t].dynamic ? 0 : 1) + (isLink(p) ? 150 : 0);
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  /** Touch controls: 'menu' = floating buttons, 'gestures' = two-finger move / rotate / pinch-to-resize. */
  get gestureMode() { return store().controls === 'gestures'; }
  private pointers = new Map<number, { x: number; y: number }>();
  private gesture: { p: Placement; start: Placement; a0: number; d0: number; m0: { x: number; y: number }; isNew: boolean; att: Attachment[]; shownA?: number; shownW?: number } | null = null;
  /** the part that was already selected when the current touch began (two fingers on it move, turn and resize it in any control mode) */
  private selAtDown: Placement | null = null;

  private bindPointer(stage: HTMLElement) {
    const toBoard = (cx: number, cy: number) => {
      const r = this.canvas.getBoundingClientRect();
      return this.r.toBoard(cx - r.left, cy - r.top);
    };
    const pos = (e: PointerEvent) => toBoard(e.clientX, e.clientY);
    const overToolbox = (e: PointerEvent) => {
      const t = this.toolbox.getBoundingClientRect();
      return e.clientX >= t.left && e.clientX <= t.right && e.clientY >= t.top - 8 && e.clientY <= t.bottom;
    };
    const twoFinger = () => {
      const [a, b] = [...this.pointers.values()];
      const pa = toBoard(a.x, a.y), pb = toBoard(b.x, b.y);
      return { ang: Math.atan2(pb.y - pa.y, pb.x - pa.x) / DEG, dist: Math.hypot(pb.x - pa.x, pb.y - pa.y), mid: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } };
    };
    /** the two fingers (or their midpoint) are on the part, or right around it */
    const fingersOn = (p: Placement, pts: { x: number; y: number }[], both: boolean) => {
      const s = CATALOG[p.t].size(p), z = this.r.view.z;
      const near = (q: { x: number; y: number }) => this.pick(q.x, q.y) === p || Math.hypot(q.x - p.x, q.y - p.y) < Math.max(s.w, s.h) / 2 + 40 / z;
      return both ? pts.slice(0, 2).every(near) : pts.some(near);
    };
    /** a second finger turns the current drag/selection into a two-finger gesture */
    const maybeStartGesture = () => {
      if (this.running || this.linking || this.pointers.size !== 2) return false;
      const g = twoFinger();
      if (!this.gestureMode) {
        // floating-buttons mode: two fingers move, turn and resize the part they are on when it was
        // already selected (or when both fingers are on it); anywhere else they zoom the board
        const [fa, fb] = [...this.pointers.values()].map((q) => toBoard(q.x, q.y));
        const p = this.drag?.p ?? this.selAtDown;
        if (!p || !this.canEdit(p) || isLink(p)) return false;
        const pts = [g.mid, fa, fb];
        if (!(p === this.selAtDown ? fingersOn(p, pts, false) : fingersOn(p, [fa, fb], true))) return false;
        if (this.drag) { Object.assign(p, { x: this.drag.ox, y: this.drag.oy }); this.followLinks(p, this.drag.att); }
        this.select(p);
        this.gesture = { p, start: { ...p }, a0: g.ang, d0: Math.max(20, g.dist), m0: g.mid, isNew: !!this.drag?.isNew, att: this.attachedLinks(p) };
        this.drag = null;
        this.actionBar.classList.add('hidden');
        return true;
      }
      // fingers usually land around a part, not on it: use the part nearest to their midpoint.
      // "Near" is measured on screen (160 board units at 1×), so it means the same when zoomed in.
      // Two fingers far from every part zoom and pan the board instead (see startPinch).
      const [fa, fb] = [...this.pointers.values()].map((q) => toBoard(q.x, q.y));
      const z = this.r.view.z;
      let target = this.drag?.p ?? this.pick(g.mid.x, g.mid.y) ?? this.pick(fa.x, fa.y) ?? this.pick(fb.x, fb.y);
      if (!target) {
        let best = 160 / z;
        for (const q of this.all) {
          if (!this.canEdit(q)) continue;
          const d = Math.hypot(q.x - g.mid.x, q.y - g.mid.y);
          if (d < best) { best = d; target = q; }
        }
      }
      // the selected part still answers fingers placed loosely around it
      const sel = this.selected;
      if (!target && sel && this.canEdit(sel) && Math.hypot(sel.x - g.mid.x, sel.y - g.mid.y) < 320 / z) target = sel;
      if (!target || !this.canEdit(target) || isLink(target)) return false;
      if (this.drag) { Object.assign(target, { x: this.drag.ox, y: this.drag.oy }); this.followLinks(target, this.drag.att); }
      this.select(target);
      this.gesture = { p: target, start: { ...target }, a0: g.ang, d0: Math.max(20, g.dist), m0: g.mid, isNew: !!this.drag?.isNew, att: this.attachedLinks(target) };
      this.drag = null;
      this.actionBar.classList.add('hidden');
      return true;
    };
    const local = (q: { x: number; y: number }) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: q.x - r.left, y: q.y - r.top };
    };
    /** two fingers on the board (not on a part): pinch to zoom, move them to pan */
    const startPinch = () => {
      const ids = [...this.pointers.keys()].slice(0, 2);
      const [a, b] = ids.map((id) => local(this.pointers.get(id)!));
      this.viewAnim = null;
      this.cam = { kind: 'pinch', ids, v0: { ...this.r.view }, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d0: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), start: { x: 0, y: 0 }, moved: true, tap: false };
    };
    /** one finger on empty board: drags the board around (does nothing at 1×, where it all fits) */
    const startPan = (id: number, tap: boolean) => {
      const q = this.pointers.get(id)!;
      this.viewAnim = null;
      this.cam = { kind: 'pan', ids: [id], v0: { ...this.r.view }, m0: local(q), d0: 1, start: { ...q }, moved: false, tap };
    };
    /** a drag interrupted by a second finger (menu mode, or a link): the part goes back */
    const abortDrag = () => {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      this.toolbox.classList.remove('drop-remove');
      this.invalid = null;
      if (d.isNew) { this.removePart(d.p, false); return; }
      if (isLink(d.p)) Object.assign(d.p, d.orig);
      else { d.p.x = d.ox; d.p.y = d.oy; this.followLinks(d.p, d.att); }
      this.changed();
    };
    /** a finger landed while others are down: zoom/pan unless it became a part gesture */
    const extraFinger = () => {
      if (this.cam) {
        // a finger that was resting on empty board (not panning yet) plus one more near a part: part gesture
        if (this.cam.kind === 'pan' && !this.cam.moved && !this.running && !this.linking) {
          const was = this.cam;
          this.cam = null;
          if (maybeStartGesture()) return true;
          this.cam = was;
        }
        if (this.pointers.size >= 2 && this.cam.kind === 'pan') startPinch();
        return true;
      }
      if (this.gesture) return true;
      if (this.pointers.size !== 2) return false;
      if (this.linking) { this.linking.down = false; this.linking.hookedNow = false; startPinch(); return true; }
      if (maybeStartGesture()) return true;
      abortDrag();
      startPinch();
      return true;
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      if (this.pointers.size === 1) this.selAtDown = this.selected;
      if (this.pointers.size > 1 && extraFinger()) return;
      // watching the invention run: fingers only move the camera
      if (this.running) {
        // a tap on one of the player's own parts stops the run and picks it up to fix it
        // (no need to find the stop button first: try, look, fix, try again)
        if (this.pointers.size === 1 && !this.won && this.o.mode === 'puzzle') {
          const b = pos(e), p = this.pick(b.x, b.y);
          if (p && this.canEdit(p)) { this.stop(); this.select(p); audio.ui('pick'); this.haptic('pick'); return; }
        }
        if (this.pointers.size === 1 && this.r.zoomed) startPan(e.pointerId, false);
        return;
      }
      if (this.linking) { if (this.pointers.size === 1) this.linkDown(pos(e)); return; }
      if (this.pointers.size > 1) return;
      const b = pos(e);
      const p = this.pick(b.x, b.y);
      if (!p) {
        // empty board: a tap deselects (when the finger lifts, so a second finger can still grab
        // the selected part); when zoomed in, a drag pans
        startPan(e.pointerId, true);
        return;
      }
      if (!this.canEdit(p)) { this.select(null); toast(`${L(CATALOG[p.t].name)} · ${T('fixedPart')}`, 1800); return; }
      this.drag = { p, dx: b.x - p.x, dy: b.y - p.y, ox: p.x, oy: p.y, isNew: false, moved: false, startX: e.clientX, startY: e.clientY, att: isLink(p) ? [] : this.attachedLinks(p), orig: { ...p } };
      this.select(p);
      audio.ui('pick');
      this.haptic('pick');
    });
    const move = (e: PointerEvent) => {
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const gs = this.gesture;
      if (gs && this.pointers.size >= 2) {
        const g = twoFinger();
        const m = CATALOG[gs.p.t];
        const q = gs.p;
        q.x = snap(gs.start.x + (g.mid.x - gs.m0.x));
        // (links hooked to the part follow it: see followLinks below)
        q.y = snap(gs.start.y + (g.mid.y - gs.m0.y));
        if (m.rotStep) q.a = norm((gs.start.a ?? 0) + Math.round((g.ang - gs.a0) / m.rotStep) * m.rotStep);
        if (m.resizable) {
          const rz = m.resizable;
          const w = (gs.start.w ?? rz.def) * (g.dist / gs.d0);
          q.w = Math.max(rz.min, Math.min(rz.max, Math.round(w / rz.step) * rz.step));
        }
        this.followLinks(q, gs.att);
        this.invalid = placementValid(q, this.all) ? null : q;
        if ((q.a ?? 0) !== (gs.shownA ?? gs.start.a ?? 0) || q.w !== (gs.shownW ?? gs.start.w)) {
          this.showReadout(q, !!m.rotStep, !!m.resizable);
          gs.shownA = q.a ?? 0; gs.shownW = q.w;
        }
        this.rebuild();
        return;
      }
      const cam = this.cam;
      if (cam) {
        if (cam.kind === 'pinch') {
          const pa = this.pointers.get(cam.ids[0]), pb = this.pointers.get(cam.ids[1]);
          if (!pa || !pb) return;
          const a = local(pa), b = local(pb);
          this.applyView(pinchView(this.r.fit, cam.v0, cam.m0, cam.d0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, Math.hypot(b.x - a.x, b.y - a.y), BOARD_W, BOARD_H));
        } else if (e.pointerId === cam.ids[0]) {
          if (!cam.moved && Math.hypot(e.clientX - cam.start.x, e.clientY - cam.start.y) > 6) cam.moved = true;
          if (cam.moved) this.applyView(panBy(this.r.fit, cam.v0, e.clientX - cam.start.x, e.clientY - cam.start.y, BOARD_W, BOARD_H));
        }
        return;
      }
      if (this.linking) { this.linkMove(pos(e), overToolbox(e)); return; }
      if (!this.drag) return;
      if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 4) this.drag.moved = true;
      const b = pos(e);
      const d = this.drag;
      if (isLink(d.p)) {
        // a link is carried along as a whole (only to put it away in the toolbox)
        const ddx = snap(b.x - d.dx) - d.orig.x, ddy = snap(b.y - d.dy) - d.orig.y;
        shiftLink(d.p, d.orig, ddx, ddy);
      } else {
        d.p.x = snap(b.x - d.dx);
        d.p.y = snap(b.y - d.dy);
        this.followLinks(d.p, d.att);
      }
      const toBox = d.moved && overToolbox(e) && this.mine.includes(d.p);
      this.toolbox.classList.toggle('drop-remove', toBox);
      this.invalid = toBox || isLink(d.p) || placementValid(d.p, this.all) ? null : d.p;
      this.actionBar.classList.add('hidden');
      this.rebuild();
    };
    const up = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      const gs = this.gesture;
      if (gs) {
        if (this.pointers.size >= 2) return;
        this.gesture = null;
        // a part left overlapping something stays there, in red (it can't start until it's fixed)
        if (!placementValid(gs.p, this.all)) this.leftBad(gs.p);
        else { audio.ui('drop'); this.haptic('drop'); this.select(gs.p); }
        this.pointers.clear(); // the remaining finger doesn't start a new drag
        this.invalid = null;
        this.changed();
        return;
      }
      const cam = this.cam;
      if (cam) {
        if (!cam.ids.includes(e.pointerId)) return;
        const rest = [...this.pointers.keys()];
        if (cam.kind === 'pinch' && rest.length >= 2) { startPinch(); return; }
        // lifting one finger of a pinch: the other one keeps panning
        if (cam.kind === 'pinch' && rest.length === 1) { startPan(rest[0], false); return; }
        this.cam = null;
        if (cam.tap && !cam.moved) this.select(null);
        this.viewSettled();
        return;
      }
      if (this.linking) { this.linkUp(pos(e), overToolbox(e)); return; }
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      this.toolbox.classList.remove('drop-remove');
      const r = this.canvas.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (d.isNew && !d.moved) {
        this.removePart(d.p, false);
        this.partInfo(d.p.t);
      } else if (d.moved && overToolbox(e) && this.mine.includes(d.p)) {
        // dropping a part back on the toolbox puts it away
        this.removePart(d.p);
      } else if (isLink(d.p)) {
        // links stay hooked to their parts: dragging one elsewhere puts it back
        Object.assign(d.p, d.orig);
        if (d.moved) toast(T('linkMove'), 2200);
        this.select(d.p);
      } else if (!inside && d.isNew) {
        this.removePart(d.p, false);
      } else if (!inside && !placementValid(d.p, this.all)) {
        // let go off the board: the part goes back to where it was
        d.p.x = d.ox; d.p.y = d.oy; this.followLinks(d.p, d.att);
        audio.ui('error');
        this.haptic('invalid');
      } else if (!placementValid(d.p, this.all)) {
        // on top of another part: it stays there, in red, until it's moved somewhere free
        this.leftBad(d.p);
      } else {
        audio.ui('drop');
        if (d.moved) { this.haptic('drop'); this.r.land(d.p); }
        this.select(d.p);
        if (d.moved) this.maybePinchTip(d.p);
      }
      this.invalid = null;
      this.changed();
    };
    // mouse wheel on a computer: rotate, Shift+wheel: resize (gesture mode);
    // Ctrl/⌘+wheel (and a trackpad pinch, which arrives as one) zooms at the cursor, and so does
    // a plain wheel when no part is selected
    this.canvas.addEventListener('wheel', (e) => {
      const p = this.selected;
      const zoomKey = e.ctrlKey || e.metaKey;
      if (zoomKey || !p || this.running) {
        e.preventDefault();
        if (!e.deltaY) return;
        const q = local({ x: e.clientX, y: e.clientY });
        const base = this.viewAnim?.to ?? this.r.view;
        this.viewAnim = null;
        this.applyView(zoomAt(this.r.fit, base, q.x, q.y, base.z * wheelFactor(e.deltaY, e.deltaMode), BOARD_W, BOARD_H));
        clearTimeout(this.wheelTimer);
        this.wheelTimer = window.setTimeout(() => this.viewSettled(), 200);
        return;
      }
      if (!this.gestureMode || isLink(p)) return;
      e.preventDefault();
      const m = CATALOG[p.t];
      const dir = e.deltaY > 0 ? 1 : -1;
      if (e.shiftKey && m.resizable) { const rz = m.resizable; this.mutate(p, (q) => { q.w = Math.max(rz.min, Math.min(rz.max, (q.w ?? rz.def) + dir * rz.step)); }); }
      else if (m.rotStep) this.mutate(p, (q) => { q.a = norm((q.a ?? 0) + dir * m.rotStep); });
    }, { passive: false });
    // a second finger landing anywhere on the stage (not only on the canvas) also counts
    stage.addEventListener('pointerdown', (e) => {
      if (e.target === this.canvas) return;
      if ((e.target as HTMLElement).closest('.actionbar, .briefing, .bubble, .linkbar, .viewctl')) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size > 1) extraFinger();
    });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    this.cleanup.push(() => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); });
  }

  private cleanup: (() => void)[] = [];

  private startToolDrag(e: PointerEvent, t: PartType) {
    audio.unlock();
    e.preventDefault();
    if (this.running) this.stop();
    if (this.inventoryLeft(t) <= 0) {
      if (this.mine.length >= partsLimit(this.o.challenge) && (this.o.level.inventory[t] ?? 0) > this.mine.filter((p) => p.t === t).length) { this.say(T('chBudgetFull', { n: String(partsLimit(this.o.challenge)) }), 4000); return; }
      this.partInfo(t); return;
    }
    if (CATALOG[t].link) { this.startLink(t); return; }
    this.cancelLink(false);
    const r = this.canvas.getBoundingClientRect();
    const b = this.r.toBoard(e.clientX - r.left, e.clientY - r.top);
    const meta = CATALOG[t];
    const p: Placement = { t, x: snap(Math.min(BOARD_W - 60, Math.max(60, b.x))), y: snap(Math.min(FLOOR_Y - 60, b.y)) };
    if (meta.resizable) p.w = meta.resizable.def;
    if (this.o.mode === 'editor') p.lock = true;
    this.mine.push(p);
    this.drag = { p, dx: 0, dy: 0, ox: p.x, oy: p.y, isNew: true, moved: false, startX: e.clientX, startY: e.clientY, att: [], orig: { ...p } };
    this.select(p);
    this.rebuild();
    this.renderToolbox();
    audio.ui('pick');
    this.haptic('pick');
  }

  // ------------------------------------------------------------ keyboard and gamepad (no mouse, no touch)
  /**
   * A part from the toolbox, without a pointer: it lands on a free spot in the middle of what the
   * board shows, selected, so the arrows (or the gamepad's stick) move it and Q / E turn it.
   */
  placeFromKeys(t: PartType) {
    audio.unlock();
    if (this.running) this.stop();
    if (this.inventoryLeft(t) <= 0) { this.partInfo(t); return; }
    if (CATALOG[t].link) { this.startLink(t); this.keyLinkFocus(1); return; }
    this.cancelLink(false);
    const meta = CATALOG[t];
    const mid = this.r.toBoard(this.canvas.clientWidth / 2, this.canvas.clientHeight / 2);
    const p: Placement = { t, x: snap(Math.min(BOARD_W - 60, Math.max(60, mid.x))), y: snap(Math.min(FLOOR_Y - 60, Math.max(60, mid.y))) };
    if (meta.resizable) p.w = meta.resizable.def;
    if (this.o.mode === 'editor') p.lock = true;
    // the first free spot around the middle (rings of 40 px)
    search: for (let ring = 0; ring <= 8; ring++) {
      for (let k = 0; k < Math.max(1, ring * 8); k++) {
        const ang = (k / Math.max(1, ring * 8)) * Math.PI * 2;
        const q = { ...p, x: snap(p.x + Math.cos(ang) * ring * 40), y: snap(p.y + Math.sin(ang) * ring * 40) };
        if (q.x < 40 || q.x > BOARD_W - 40 || q.y < 40 || q.y > FLOOR_Y - 20) continue;
        if (placementValid(q, this.all)) { p.x = q.x; p.y = q.y; break search; }
      }
    }
    this.mine.push(p);
    if (placementValid(p, this.all)) { audio.ui('drop'); this.r.land(p); } else this.leftBad(p);
    this.select(p);
    this.changed();
    // the keys now go to the part (Enter lets go of it instead of taking another one)
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (!store().stats.keysTip) { store().stats.keysTip = 1; save(); this.say(mt('keysTip'), 7000); }
  }

  /** the parts the keys go through with [ and ] (the player's own, in reading order) */
  private keyParts() {
    return this.mine.filter((p) => this.canEdit(p) && p.t !== 'spark').sort((a, b) => a.y - b.y || a.x - b.x);
  }

  private keySelect(dir: 1 | -1) {
    const list = this.keyParts();
    if (!list.length) { this.say(mt('keysNothing'), 3000); return; }
    const i = this.selected ? list.indexOf(this.selected) : -1;
    const p = list[(i + dir + list.length) % list.length] ?? list[0];
    this.select(p);
    audio.ui('click');
    this.ensureVisible(p);
  }

  /** while hooking a link with keys: the suitable part the next Enter hooks */
  private linkKeyTarget: Placement | null = null;
  private keyLinkFocus(dir: 1 | -1) {
    const lk = this.linking;
    if (!lk) return;
    const list = this.linkTargets().filter((q) => !isLink(q)).sort((a, b) => a.x - b.x || a.y - b.y);
    if (!list.length) return;
    const i = this.linkKeyTarget ? list.indexOf(this.linkKeyTarget) : -1;
    this.linkKeyTarget = list[(i + dir + list.length) % list.length] ?? list[0];
    const b = { x: this.linkKeyTarget.x, y: this.linkKeyTarget.y };
    lk.finger = b;
    lk.ok = this.linkVerdict(this.linkPartAt(b), b).ok;
    this.ensureVisible(this.linkKeyTarget);
  }

  /** Enter while hooking a link: the same as tapping the part the keys are on */
  private keyLinkHook() {
    const q = this.linkKeyTarget;
    if (!this.linking || !q) return;
    const b = { x: q.x, y: q.y };
    this.linkDown(b);
    this.linkUp(b, false);
    if (this.linking) { this.linkKeyTarget = null; this.keyLinkFocus(1); } else this.linkKeyTarget = null;
  }

  /** a part chosen with the keys that is out of view: the board moves to show it */
  private ensureVisible(p: Placement) {
    const vr = this.r.viewRect(), c = this.r.toScreen(p.x, p.y);
    if (c.x < vr.x || c.x > vr.x + vr.w || c.y < vr.y || c.y > vr.y + vr.h) this.resetView(true);
  }

  // ------------------------------------------------------------ links (belt, cord)
  /**
   * Hooking up a link: drag it from the toolbox onto the first part (or tap the tool and
   * then tap the part), then tap/release on the second part. A cord may pass over a wheel
   * first. Suitable parts glow; a stretchy line follows the finger.
   */
  private startLink(t: PartType) {
    const kind = linkKind(t)!;
    this.cancelLink(false);
    this.select(null);
    this.bubble.classList.add('hidden');
    this.closeLinkTutorial();
    this.linking = { t, kind, pts: [], hooked: [], finger: null, ok: null, down: true, hookedNow: false };
    audio.ui('pick');
    this.renderLinkBar();
  }

  private cancelLink(tell = true) {
    if (!this.linking) return;
    this.linking = null;
    this.linkBar.classList.add('hidden');
    if (tell) { toast(T('linkCancel'), 1400); audio.ui('click'); }
  }

  private renderLinkBar() {
    const lk = this.linking;
    if (!lk) { this.linkBar.classList.add('hidden'); return; }
    const msg = lk.kind === 'belt' ? (lk.pts.length ? T('beltSecond') : T('beltFirst'))
      : lk.kind === 'cable' ? (lk.pts.length ? T('cableSecond') : T('cableFirst'))
      : lk.hooked.some((q) => q.t === 'wheel') && lk.hooked.length > 1 ? T('cordOver') : lk.pts.length ? T('cordSecond') : T('cordFirst');
    this.linkBar.innerHTML = '';
    this.linkBar.append(h('p', {}, msg), h('button', { class: 'btn small', onclick: () => this.cancelLink() }, `✕ ${T('cancel')}`));
    this.linkBar.classList.remove('hidden');
  }

  /** the link being hooked, as a placement, with its last end at `end` */
  private linkCandidate(end: { x: number; y: number }): Placement {
    const lk = this.linking!;
    const c: Placement = { t: lk.t, x: lk.pts[0].x, y: lk.pts[0].y, x2: end.x, y2: end.y };
    if (lk.pts[1]) { c.px = lk.pts[1].x; c.py = lk.pts[1].y; }
    return c;
  }

  /** parts that can take the link being hooked */
  private linkTargets(): Placement[] {
    const lk = this.linking;
    if (!lk) return [];
    return this.all.filter((q) => linkEligible(lk.kind, q) && !lk.hooked.includes(q));
  }

  /** the suitable part under the finger (generous, like pick()) */
  private linkPartAt(b: { x: number; y: number }): Placement | null {
    const lk = this.linking!;
    const tol = Math.max(16, 26 / this.r.scale);
    let best: Placement | null = null, bs = Infinity;
    for (const q of this.all) {
      if (isLink(q) || q.t === 'spark') continue;
      const d = hitDistance(q, b.x, b.y);
      if (d > tol) continue;
      // suitable parts first, then the closest outline, then the closest centre
      const score = (linkEligible(lk.kind, q) ? 0 : 1e6) + d * 100 + Math.hypot(q.x - b.x, q.y - b.y);
      if (score < bs) { bs = score; best = q; }
    }
    return best;
  }

  /** would the part under the finger take the link? */
  private linkVerdict(q: Placement | null, b: { x: number; y: number }): { ok: boolean | null; problem?: LinkProblem | 'no'; via?: boolean } {
    const lk = this.linking!;
    if (!q) return { ok: null };
    if (!linkEligible(lk.kind, q)) return { ok: false, problem: 'no' };
    if (!lk.pts.length) return { ok: true };
    if (lk.hooked.includes(q)) return { ok: null };
    // a cord's second tap on a wheel runs it over the wheel (once)
    if (lk.kind === 'cord' && q.t === 'wheel' && lk.pts.length === 1) return { ok: true, via: true };
    const problem = linkProblem(this.linkCandidate(snapEnd(lk.kind, q, b)), this.all);
    return problem ? { ok: false, problem } : { ok: true };
  }

  private linkHook(q: Placement, b: { x: number; y: number }) {
    const lk = this.linking!;
    lk.pts.push(snapEnd(lk.kind, q, b));
    lk.hooked.push(q);
    lk.hookedNow = true;
    audio.ui('pick');
    this.haptic('link');
    this.renderLinkBar();
  }

  private linkDown(b: { x: number; y: number }) {
    const lk = this.linking!;
    lk.down = true;
    lk.hookedNow = false;
    lk.finger = b;
    const q = this.linkPartAt(b);
    // pressing on the first part hooks it at once, so the finger can drag on to the second one
    if (!lk.pts.length && q && linkEligible(lk.kind, q)) this.linkHook(q, b);
    lk.ok = this.linkVerdict(this.linkPartAt(b), b).ok;
  }

  private linkMove(b: { x: number; y: number }, toBox: boolean) {
    const lk = this.linking!;
    lk.finger = b;
    lk.ok = toBox ? false : this.linkVerdict(this.linkPartAt(b), b).ok;
    this.toolbox.classList.toggle('drop-remove', lk.down && toBox);
  }

  private linkUp(b: { x: number; y: number }, toBox: boolean) {
    const lk = this.linking!;
    const wasDown = lk.down;
    lk.down = false;
    this.toolbox.classList.remove('drop-remove');
    if (!wasDown) return;
    if (toBox) {
      // a tap on the tool (no drag) explains it and waits for the first part
      // (the bar above says what to do; the fun fact comes once the link is made)
      if (!lk.pts.length) return;
      this.cancelLink();
      return;
    }
    const q = this.linkPartAt(b);
    const v = this.linkVerdict(q, b);
    if (!q || v.ok === null) {
      // lifting the finger where the first end was just hooked keeps waiting for the second one
      // (a near miss while waiting for the second part keeps waiting too: the bar has a Cancel button)
      lk.hookedNow = false;
      if (!q && !lk.pts.length) this.cancelLink();
      return;
    }
    lk.hookedNow = false;
    if (!v.ok) {
      audio.ui('error');
      this.haptic('invalid');
      const no = lk.kind === 'belt' ? 'beltNo' : lk.kind === 'cable' ? 'cableNo' : 'cordNo';
      const msg = { no, ends: no, same: 'linkSame', close: 'linkClose', still: 'linkStill', short: 'linkShort' } as const;
      toast(T(msg[v.problem ?? 'no']), 1800);
      return;
    }
    if (!lk.pts.length || v.via) { this.linkHook(q, b); lk.hookedNow = false; return; }
    // second end: the link is done
    const p = this.linkCandidate(snapEnd(lk.kind, q, b));
    if (this.o.mode === 'editor') p.lock = true;
    this.mine.push(p);
    this.linking = null;
    this.linkBar.classList.add('hidden');
    audio.ui('drop');
    this.haptic('link');
    this.select(p);
    this.changed();
    if (!GameView.toldLink.has(p.t)) { GameView.toldLink.add(p.t); this.partInfo(p.t); }
  }
  /** link kinds whose fun fact was already shown this session */
  private static toldLink = new Set<PartType>();

  /** links whose ends sit on `p`, with each end in p's own frame (so they can follow it) */
  private attachedLinks(p: Placement): Attachment[] {
    const out: Attachment[] = [];
    if (isLink(p)) return out;
    for (const l of this.all) {
      if (!isLink(l)) continue;
      const r = resolveLink(l, this.all);
      if (!r) continue;
      const ends: [Attachment['k'], Placement | undefined][] = [['', r.a], ['2', r.b], ['p', r.via]];
      for (const [k, q] of ends) {
        if (q !== p) continue;
        const [kx, ky] = END_KEYS[k];
        const loc = toLocal(p, l[kx]!, l[ky]!);
        out.push({ l, k, lx: loc.x, ly: loc.y });
      }
    }
    return out;
  }

  /** moves/turns link ends along with the part they are hooked to */
  private followLinks(p: Placement, att: Attachment[]) {
    for (const a of att) {
      // re-snapped, so a resized or turned part keeps the end on it (e.g. on the conveyor's end roller)
      const w = snapEnd(linkKind(a.l.t)!, p, toWorld(p, a.lx, a.ly));
      const [kx, ky] = END_KEYS[a.k];
      a.l[kx] = Math.round(w.x);
      a.l[ky] = Math.round(w.y);
    }
  }

  /** a link whose parts were removed or no longer reach comes off cleanly */
  private pruneLinks() {
    const bad = this.mine.filter((l) => isLink(l) && !linkValid(l, this.all));
    if (!bad.length) return;
    for (const l of bad) this.mine.splice(this.mine.indexOf(l), 1);
    if (this.selected && bad.includes(this.selected)) this.select(null);
    toast(T('linkLoose'), 2200);
  }

  private partInfo(t: PartType) {
    const m = CATALOG[t];
    this.say(`${L(m.name)}: ${L(m.fact)}`, 7000);
  }

  private removePart(p: Placement, sound = true) {
    const i = this.mine.indexOf(p);
    if (i >= 0) this.mine.splice(i, 1);
    if (this.selected === p) this.select(null);
    // taken away by the player: a cartoon "puf" where it was
    if (sound && i >= 0) { this.r.poof(p); audio.ui('poof'); } else if (sound) audio.ui('drop');
    this.changed();
  }

  private clearMine() {
    if (this.running) this.stop();
    this.mine.length = 0;
    this.select(null);
    this.changed();
  }

  private changed() {
    this.pruneLinks();
    // a finished edit is one step back for undo (drags in progress don't call this)
    this.hist.commit(snapshot(this.mine));
    this.updateUndo();
    this.rebuild();
    this.renderToolbox();
    this.o.onChange?.(this.mine);
    this.placeActionBar();
  }

  private select(p: Placement | null) {
    this.selected = p;
    this.renderActionBar();
  }

  private mutate(p: Placement, fn: (q: Placement) => void) {
    const backup = { ...p };
    const att = this.attachedLinks(p);
    fn(p);
    this.followLinks(p, att);
    // growing or turning a part onto another one is allowed: it turns red (see blockedByBad)
    const wasOk = placementValid({ ...backup }, this.all.map((q) => (q === p ? { ...backup } : q)));
    if (wasOk && !placementValid(p, this.all)) { this.haptic('invalid'); toast(T('misplacedDrop'), 2200); }
    this.changed();
    const turned = (p.a ?? 0) !== (backup.a ?? 0), stretched = p.w !== backup.w;
    if (turned || stretched) this.showReadout(p, turned, stretched);
    this.renderActionBar();
  }

  private renderActionBar() {
    const p = this.selected;
    const bar = this.actionBar;
    bar.innerHTML = '';
    bar.classList.remove('has-lab');
    if (!p || this.running) { bar.classList.add('hidden'); return; }
    const m = CATALOG[p.t];
    const btn = (ic: string, label: string, fn: () => void, cls = '') =>
      h('button', { class: `btn icon ${cls}`, title: label, 'aria-label': label, html: icon(ic), onclick: fn });
    if (isLink(p)) {
      // a belt or cord only needs a way to take it off (in both control modes)
      bar.append(btn('trash', T('remove'), () => this.removePart(p), 'danger'));
      bar.classList.remove('hidden');
      this.placeActionBar();
      return;
    }
    const lab = this.labPanel(p);
    bar.classList.toggle('has-lab', !!lab);
    if (this.gestureMode) {
      // gestures cover moving, rotating, resizing and removing (drag to the toolbox);
      // the menu only appears for actions a gesture can't do
      if (m.flippable) bar.append(btn('flip', T('flip'), () => this.mutate(p, (q) => { q.f = !q.f; })));
      if (m.switchable && this.o.mode !== 'puzzle') bar.append(btn('power', T('power'), () => this.mutate(p, (q) => { q.off = !q.off; }), p.off ? '' : 'on'));
      if (lab) bar.append(lab);
      if (!bar.childElementCount) { bar.classList.add('hidden'); return; }
      bar.classList.remove('hidden');
      this.placeActionBar();
      return;
    }
    if (m.rotStep) {
      bar.append(btn('rotL', T('rotateL'), () => this.mutate(p, (q) => { q.a = norm((q.a ?? 0) - m.rotStep); })));
      bar.append(btn('rotR', T('rotateR'), () => this.mutate(p, (q) => { q.a = norm((q.a ?? 0) + m.rotStep); })));
    }
    if (m.flippable) bar.append(btn('flip', T('flip'), () => this.mutate(p, (q) => { q.f = !q.f; })));
    if (m.resizable) {
      const rz = m.resizable;
      bar.append(btn('minus', T('shorter'), () => this.mutate(p, (q) => { q.w = Math.max(rz.min, (q.w ?? rz.def) - rz.step); })));
      bar.append(btn('plus', T('longer'), () => this.mutate(p, (q) => { q.w = Math.min(rz.max, (q.w ?? rz.def) + rz.step); })));
    }
    if (m.switchable && this.o.mode !== 'puzzle') bar.append(btn('power', T('power'), () => this.mutate(p, (q) => { q.off = !q.off; }), p.off ? '' : 'on'));
    bar.append(btn('trash', T('remove'), () => this.removePart(p), 'danger'));
    if (lab) bar.append(lab);
    bar.classList.remove('hidden');
    this.placeActionBar();
  }

  /**
   * Ball lab (free workshop and editor): big steps for the weight and the bounce of a ball,
   * steel ball or balloon. Stored on the placement (wt / bo), so it travels in share codes.
   */
  private labPanel(p: Placement): HTMLElement | null {
    if (this.o.mode === 'puzzle' || !BALL_LAB.parts.has(p.t)) return null;
    if (!store().stats.labTip) { store().stats.labTip = 1; save(); setTimeout(() => this.say(`🧪 ${T('labTip')}`, 11000, true), 300); }
    const group = (title: string, key: 'wt' | 'bo', list: typeof BALL_LAB.weight | typeof BALL_LAB.bounce) =>
      h('div', { class: 'lab-g', role: 'group', 'aria-label': title },
        h('span', { class: 'lab-k' }, title),
        h('div', { class: 'chips' }, ...list.map((st) => {
          const on = (p[key] ?? 0) === st.v;
          const b = h('button', { class: `chip ${on ? 'on' : ''}`, title: L(st.label), 'aria-label': `${title}: ${L(st.label)}`, 'aria-pressed': String(on) }, st.icon);
          b.addEventListener('click', () => {
            if (on) return;
            audio.ui('click');
            this.mutate(p, (q) => { if (st.v) q[key] = st.v; else delete q[key]; });
            toast(`${st.icon} ${T(key === 'wt' ? 'labWeight' : 'labBounce')}: ${L(st.label)}`, 1300);
          });
          return b;
        })));
    return h('div', { class: 'lab' }, group(T('labWeight'), 'wt', BALL_LAB.weight), group(T('labBounce'), 'bo', BALL_LAB.bounce));
  }

  private placeActionBar() {
    const p = this.selected;
    if (!p || this.running) return;
    const s = CATALOG[p.t].size(p);
    const ext = Math.max(s.w, s.h) / 2 + (s.oy ?? 0);
    let sc = this.r.toScreen(p.x, p.y - Math.min(ext, 120) - 30);
    if (isLink(p)) {
      // well above the link (or below it near the top), out of reach of the finger that tapped it
      const pts = linkPoints(p), a = pts[0], b = pts[pts.length - 1];
      const top = this.r.toScreen((a.x + b.x) / 2, Math.min(...pts.map((q) => q.y)));
      const bottom = this.r.toScreen(0, Math.max(...pts.map((q) => q.y))).y;
      const bh = this.actionBar.offsetHeight || 56;
      sc = { x: top.x, y: top.y - 36 - bh + 40 };
      if (sc.y - 40 < 8) sc.y = bottom + 36 + 40;
    }
    if (this.r.zoomed) {
      // zoomed in: the menu goes away while its part is panned out of view
      const vr = this.r.viewRect(), c = this.r.toScreen(p.x, p.y);
      const out = c.x < vr.x - 10 || c.x > vr.x + vr.w + 10 || c.y < vr.y - 10 || c.y > vr.y + vr.h + 10;
      this.actionBar.classList.toggle('offview', out);
      if (out) return;
    } else this.actionBar.classList.remove('offview');
    const stageW = this.canvas.clientWidth;
    const bw = this.actionBar.offsetWidth || 200;
    const x = Math.max(bw / 2 + 6, Math.min(stageW - bw / 2 - 6, sc.x));
    let y = Math.max(8, sc.y - 40);
    if (!isLink(p)) {
      // a tall bar (ball lab) that would cover the part goes below it instead, if there's room
      const bh = this.actionBar.offsetHeight || 56;
      const partTop = this.r.toScreen(p.x, p.y - ext).y, partBottom = this.r.toScreen(p.x, p.y + Math.max(s.w, s.h) / 2 + (s.oy ?? 0)).y;
      if (y + bh > partTop - 4 && partBottom + 10 + bh < this.canvas.clientHeight - 4) y = partBottom + 10;
    }
    this.actionBar.style.transform = `translate(${x - bw / 2}px, ${y}px)`;
    if (this.actionBar.childElementCount) this.actionBar.classList.remove('hidden');
  }

  private keyHandler(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement)?.tagName;
    // (the time bar's slider keeps its arrows, but P and the space still work on it)
    if (tag === 'SELECT' || (tag === 'INPUT' && !(e.target as HTMLElement).classList.contains('tl-slider'))) return;
    if (tag === 'INPUT' && e.key !== 'p' && e.key !== 'P' && e.key !== ' ') return;
    const onButton = (e.target as HTMLElement)?.tagName === 'BUTTON';
    // P (a gamepad's View button): pause the run on the time bar, or go on; , and . move it one moment
    if (this.running && this.timeline && !e.ctrlKey && !e.metaKey) {
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); this.timeline.setPaused(!this.timeline.paused); return; }
      if (this.timeline.paused && (e.key === ',' || e.key === '.')) { e.preventDefault(); this.timeline.go(this.timeline.at.i + (e.key === ',' ? -1 : 1)); return; }
    }
    if (e.key === ' ') { e.preventDefault(); this.toggleRun(); return; }
    if (e.key === 'Escape' && this.linking) { e.preventDefault(); this.cancelLink(); this.linkKeyTarget = null; return; }
    if (e.key === 'Escape' && (this.linkTutEl || this.infoCard)) { e.preventDefault(); this.closeLinkTutorial(); this.closeInfoCard(); return; }
    // hooking a link with the keys: arrows or [ ] go through the parts that take it, Enter hooks
    if (this.linking && !this.running) {
      if (e.key.startsWith('Arrow') || e.key === '[' || e.key === ']') { e.preventDefault(); this.keyLinkFocus(e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === '[' ? -1 : 1); return; }
      if (e.key === 'Enter' && !onButton) { e.preventDefault(); this.keyLinkHook(); return; }
    }
    if (!this.running && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // [ and ] (a gamepad's triggers): the previous / next of the player's parts
      if (e.key === '[' || e.key === ']') { e.preventDefault(); this.keySelect(e.key === '[' ? -1 : 1); return; }
      // the arrows with nothing selected pick a part first
      if (e.key.startsWith('Arrow') && !this.selected && !onButton) { e.preventDefault(); this.keySelect(1); return; }
      if (this.selected && (e.key === 'Escape' || (e.key === 'Enter' && !onButton))) { e.preventDefault(); audio.ui('drop'); this.select(null); return; }
    }
    // undo / redo: Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, Ctrl+Y
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z') { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return; }
      if (k === 'y') { e.preventDefault(); this.redo(); return; }
    }
    // board zoom: + / − / 0 (also while the invention runs); Ctrl/⌘ combos stay the browser's own
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === '+' || e.key === '=') { e.preventDefault(); this.zoomStep(1); return; }
      if (e.key === '-' || e.key === '−' || e.key === '_') { e.preventDefault(); this.zoomStep(-1); return; }
      if (e.key === '0') { e.preventDefault(); this.resetView(true); return; }
    }
    const p = this.selected;
    if (!p || this.running) return;
    if (isLink(p) && e.key !== 'Delete' && e.key !== 'Backspace') return;
    const m = CATALOG[p.t];
    if ((e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); this.removePart(p); }
    else if ((e.key === 'r' || e.key === 'R') && m.rotStep) this.mutate(p, (q) => { q.a = norm((q.a ?? 0) + (e.shiftKey ? -m.rotStep : m.rotStep)); });
    // Q / E (a gamepad's shoulder buttons): turn left / right
    else if ((e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') && m.rotStep) this.mutate(p, (q) => { q.a = norm((q.a ?? 0) + (e.key.toLowerCase() === 'q' ? -m.rotStep : m.rotStep)); });
    // Shift + ← / → (a gamepad's right stick): shorter / longer
    else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && m.resizable) {
      e.preventDefault();
      const r = m.resizable;
      this.mutate(p, (q) => { q.w = Math.max(r.min, Math.min(r.max, (q.w ?? r.def) + (e.key === 'ArrowRight' ? r.step : -r.step))); });
    }
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault();
      const d = { ArrowLeft: [-SNAP, 0], ArrowRight: [SNAP, 0], ArrowUp: [0, -SNAP], ArrowDown: [0, SNAP] }[e.key]!;
      this.mutate(p, (q) => { q.x += d[0]; q.y += d[1]; });
    }
  }

  exit() {
    this.destroy();
    this.o.onExit();
  }

  destroy() {
    this.destroyed = true;
    if (this.o.holiday) { if (this.giftWas) partSkins.crate = this.giftWas; else delete partSkins.crate; }
    if (chispaScene.owner === this) { chispaScene.astro = false; chispaScene.owner = null; }
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    window.removeEventListener('keydown', this.keyHandler);
    clearTimeout(this.wheelTimer);
    clearTimeout(this.readoutTimer);
    this.closeLinkTutorial();
    this.closeInfoCard();
    this.measure?.destroy();
    this.cleanup.forEach((f) => f());
  }

  /** replay the run (used by the win dialog) */
  replay() { this.stop(); this.start(); }

  /** the theme of this board (backgrounds, frame colours): the world's, or the place off Earth its gravity says */
  get theme() { return this.boardTheme; }
  private get boardTheme() { return gravityTheme(this.gravity) ?? this.o.theme; }
  /** Chispa wears the space suit while this board is off Earth */
  private offEarth() { chispaScene.astro = gravityTheme(this.gravity) !== null; chispaScene.owner = this; }

  /**
   * Paths of the moving parts in the winning run (or the last run) for the postcard. Read-only:
   * the recorder keeps sampling while the win dialog is open.
   */
  runPaths(): Path[] {
    const now = this.running && this.recorder ? this.recorder.result() : [];
    return now.length ? now : this.prevPaths;
  }

  /**
   * A picture of the board as it is right now (the final state of the winning run), drawn at
   * `w` CSS px wide (1280×800 board, so the height is w / 1.6) on a fresh canvas. Nothing is stored.
   */
  boardPicture(w: number, dpr = 1): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = Math.round(w * dpr);
    cv.height = Math.round((w / 1.6) * dpr);
    const r = new Renderer(cv, this.boardTheme);
    r.dpr = dpr; r.scale = w / BOARD_W; r.ox = 0; r.oy = 0;
    r.draw(this.sim, this.now, { thumb: true }, false);
    return cv;
  }

  /** adds this frame's movement of every moving part to `travel` (cheap: a few dozen parts) */
  private measureTravel() {
    this.sim.parts.forEach((inst, i) => {
      if (!CATALOG[inst.type].dynamic || !inst.alive || !inst.main) return;
      const q = inst.main.position, last = this.lastPos[i];
      if (last) this.travel[i] = (this.travel[i] ?? 0) + Math.hypot(q.x - last.x, q.y - last.y);
      this.lastPos[i] = { x: q.x, y: q.y };
      // a part joins the chain reaction once it has really moved (not a settling wobble)
      if (!this.chain.has(i)) {
        const turned = Math.abs(inst.main.angle - (this.angle0[i] ??= inst.main.angle)) > CHAIN_TURN_RAD;
        if ((this.travel[i] ?? 0) > CHAIN_MOVE_PX || turned) this.joinChain(i, q.x, q.y);
      }
    });
  }

  /** Each new part in the chain plays the next note of a rising scale and shows its number:
   *  long chain reactions sound (and feel) like music. */
  private joinChain(i: number | string, x: number, y: number) {
    this.chain.add(i);
    const n = this.chain.size;
    if (n < 2) return;
    audio.chainNote(n);
    // numbers only when they don't pile up (one every ~0.18 s)
    if (store().a11y.calm || this.now - this.chainAt < 0.18) return;
    this.chainAt = this.now;
    const cr = this.canvas.getBoundingClientRect();
    const sp = this.r.toScreen(x, y);
    const vr = this.r.viewRect();
    if (sp.x < vr.x || sp.y < vr.y || sp.x > vr.x + vr.w || sp.y > vr.y + vr.h) return;
    const tag = h('div', { class: `chain-pop${n >= 8 ? ' big' : ''}`, 'aria-hidden': 'true' }, `×${n}`);
    tag.style.left = `${cr.left + sp.x}px`;
    tag.style.top = `${cr.top + sp.y}px`;
    document.body.append(tag);
    setTimeout(() => tag.remove(), 900);
  }

  /** the part that travelled most in the last run (index in sim.parts), or -1 */
  private mainMover() {
    let best = -1, far = 60;
    this.travel.forEach((d, i) => { if (d > far) { far = d; best = i; } });
    return best;
  }

  /** Replays the run and waits until it is over (won a moment ago, stopped, or too long). */
  private async watchRun(maxMs: number, each?: () => void, started?: () => void) {
    this.replay();
    started?.();
    const t0 = performance.now();
    await new Promise<void>((res) => {
      const tick = () => {
        const wonFor = this.sim.won ? (this.sim.steps - this.sim.wonAt) / STEPS_PER_SEC : 0;
        if (wonFor > 1.6 || !this.running || performance.now() - t0 > maxMs || this.destroyed) return res();
        each?.();
        requestAnimationFrame(tick);
      };
      tick();
    });
  }

  /**
   * Records the board as a video while `run` plays. The video only lives in memory (a Blob):
   * nothing is written to the device unless the family taps "Save" or "Share" afterwards.
   */
  private async capture(run: () => Promise<void>, format: VideoFormat = 'wide', square = false): Promise<Blob | null> {
    this.capturing = true;
    try { return await this.captureRun(run, format, square); } finally { this.capturing = false; }
  }

  private async captureRun(run: () => Promise<void>, format: VideoFormat, square: boolean): Promise<Blob | null> {
    // where a video can't be recorded (no captureStream or MediaRecorder, or one that fails), the
    // run still plays and no video comes out: the buttons are then hidden (src/videoSupport.ts)
    const MR = recorderClass();
    const type = MR ? videoType(MR) : null;
    if (!MR || type === null || typeof this.canvas.captureStream !== 'function') { markVideoBroken(); await run(); return null; }
    let brand: BrandedRecording | null = null;
    let stream: MediaStream | null = null;
    let rec: MediaRecorder | null = null;
    let failed = false;
    const chunks: BlobPart[] = [];
    let done: Promise<void> = Promise.resolve();
    try {
      // the shared video carries the game's logo and a closing card (src/render/videoBrand.ts)
      brand = await brandedRecording(this.canvas, format, L(this.o.level.title), () => {
        // only the board: from its top-left to its bottom-right corner, in canvas pixels
        const k = this.canvas.width / Math.max(1, this.canvas.clientWidth);
        const a = this.r.toScreen(0, 0), b = this.r.toScreen(BOARD_W, BOARD_H);
        // zoomed in, the board is bigger than its window: only the window (not the frame around it)
        const vr = this.r.viewRect();
        const x0 = Math.max(a.x, vr.x, 0), y0 = Math.max(a.y, vr.y, 0);
        const x1 = Math.min(b.x, vr.x + vr.w), y1 = Math.min(b.y, vr.y + vr.h);
        const x = x0 * k, y = y0 * k;
        return { x, y, w: Math.min(this.canvas.width - x, (x1 - x0) * k), h: Math.min(this.canvas.height - y, (y1 - y0) * k) };
      }, square).catch(() => null);
      stream = brand?.stream ?? this.canvas.captureStream(30);
      const r = new MR(stream, type ? { mimeType: type, videoBitsPerSecond: 3_000_000 } : undefined);
      rec = r;
      r.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
      done = new Promise<void>((res) => {
        r.onstop = () => res();
        r.onerror = () => { failed = true; res(); };
      });
      this.el.classList.add('recording');
      r.start(250);
    } catch {
      // could not even start: play the run anyway, without a video
      this.stopCapture(brand, stream);
      this.el.classList.remove('recording');
      markVideoBroken();
      await run();
      return null;
    }
    try { await run(); } finally {
      try { if (brand && !this.destroyed) await brand.finish(); } catch { /* the closing card is optional */ }
      try { if (rec.state !== 'inactive') rec.stop(); } catch { failed = true; }
      // a recorder that never says it stopped must not leave the game waiting
      await Promise.race([done, new Promise<void>((res) => setTimeout(res, 3000))]);
      this.stopCapture(brand, stream);
      this.el.classList.remove('recording');
    }
    // nothing recorded although the run played to the end: this device can't record after all
    if (failed || (!chunks.length && !this.destroyed)) { markVideoBroken(); return null; }
    if (!chunks.length) return null;
    return new Blob(chunks, { type: (type || rec.mimeType || 'video/webm').split(';')[0] });
  }

  private stopCapture(brand: BrandedRecording | null, stream: MediaStream | null) {
    try { if (brand) brand.stop(); else stream?.getTracks().forEach((t) => t.stop()); } catch { /* already stopped */ }
  }

  /** Replays the invention while recording the board as a video (stays on the device). */
  async record(format: VideoFormat = 'wide'): Promise<Blob | null> {
    // the video shows the whole invention
    const view = { ...this.r.view };
    this.resetView();
    const blob = await this.capture(() => this.watchRun(14000), format);
    if (!this.destroyed) this.setView(view);
    return blob;
  }

  /** whether there is a won run to cut a clip of the decisive moment from */
  get canClip() { return !!this.lastWin && this.o.mode === 'puzzle'; }

  /**
   * The decisive moment as a short clip (vertical by default, for WhatsApp statuses and Reels):
   * the replay jumps, unseen and silent, to a few seconds before the win (the physics are the same
   * steps every time, so the same win comes), then the camera leans in until the part that met
   * the last goal is centred, the last second goes in slow motion, it holds on it, and the
   * closing card follows. Memory only, like record(). With less motion: the whole board, no slow motion.
   */
  async clip(format: VideoFormat = 'tall'): Promise<Blob | null> {
    const win = this.lastWin;
    if (!win) return this.record(format);
    const view = { ...this.r.view }, speed = this.speed;
    this.resetView();
    const lead = CLIP_LEAD * STEPS_PER_SEC;
    const jump = () => {
      // fast-forward to a few seconds before the win, not drawn and not heard
      const to = Math.max(0, win.step - lead);
      while (this.sim.steps < to && !this.sim.won) this.sim.step();
      this.sim.fx.length = 0;
    };
    const cam = { ...homeView(BOARD_W, BOARD_H) };
    const each = () => {
      if (this.calm) return;
      const left = (win.step - this.sim.steps) / STEPS_PER_SEC;
      // 0 when the clip starts, 1 at the win: closer and closer to the part that decides it
      const k = Math.min(1, Math.max(0, 1 - left / CLIP_LEAD));
      const spot = this.goalSpot(win.goal);
      const z = 1.15 + (CLIP_ZOOM - 1.15) * k * k * (3 - 2 * k);
      cam.z += (z - cam.z) * 0.12;
      cam.cx += (spot.x - cam.cx) * 0.12;
      cam.cy += (spot.y - cam.cy) * 0.12;
      this.setView({ ...cam });
      const slow = this.sim.won || left < CLIP_SLOW_AT ? 0.35 : 1;
      if (this.speed !== slow) { this.speed = slow; this.refreshSpeed(); }
    };
    track('clips', 1);
    // a tall clip of a close-up: cut square around the middle, where the camera keeps the part
    const blob = await this.capture(() => this.watchRun(20000, each, jump), format, format === 'tall' && !this.calm);
    if (!this.destroyed) { this.speed = speed; this.refreshSpeed(); this.setView(view); }
    return blob;
  }

  // ------------------------------------------------------------ "¿Por qué funcionó?"
  /**
   * The winning run again, slowly, with the arrows on (where each thing goes and how fast, and its
   * weight) and one short sentence at each thing that happens: the level's key idea first, then
   * "¡Boing! el resorte guarda la energía…", "el botón cerró el circuito…", and at the end the
   * level's wow fact. Only how we watch changes.
   */
  private why: { card: HTMLElement; said: Set<string>; queue: string[]; showing: number } | null = null;

  async whyReplay() {
    const card = h('div', { class: 'why-card', role: 'status', 'aria-live': 'polite' },
      h('p', { class: 'why-say' }), h('small', { class: 'why-legend' }, ft('whyLegend')));
    this.stageEl.append(card);
    this.why = { card, said: new Set(), queue: [], showing: 0 };
    const idea = this.o.brief ? L(this.o.brief.idea) : '';
    this.whySay(idea ? ft('whyStart', { x: personalize(idea) }) : ft('whyGravity'));
    if (idea) this.whyQueue(ft('whyGravity'), 'gravity');
    try { await this.slowReplay({ follow: true }); } finally {
      card.remove();
      this.why = null;
    }
  }

  private static WHY: Partial<Record<string, FtKey>> = { boing: 'whyBoing', launch: 'whyLaunch', pop: 'whyPop', press: 'whyPress', switch: 'whySwitch', splash: 'whySplash', ding: 'whyDing', snip: 'whySnip', fill: 'whyFill', bloom: 'whyBloom', confetti: 'whyConfetti', win: 'whyWin' };

  private whyEvent(kind: string, power: number) {
    if (kind === 'hit' && power < 8) return;
    const key = kind === 'hit' ? 'whyHit' : GameView.WHY[kind];
    if (!key || !this.why || this.why.said.has(key)) return;
    if (key === 'whyWin') {
      const fact = this.o.brief ? personalize(L(this.o.brief.fact)) : '';
      this.why.queue = [];
      this.whySay(ft('whyWin', { x: fact }).trim(), true);
      this.why.said.add(key);
      return;
    }
    this.whyQueue(ft(key), key);
  }

  /** one sentence after the other: each stays at least 1.8 s, so it can be read */
  private whyQueue(text: string, key: string) {
    const w = this.why;
    if (!w || w.said.has(key)) return;
    w.said.add(key);
    if (performance.now() - w.showing > 1800 && !w.queue.length) this.whySay(text);
    else {
      w.queue.push(text);
      const next = () => {
        if (!this.why || this.why !== w) return;
        if (performance.now() - w.showing < 1800) { setTimeout(next, 200); return; }
        const t = w.queue.shift();
        if (t) this.whySay(t);
      };
      setTimeout(next, 200);
    }
  }

  private whySay(text: string, last = false) {
    const w = this.why;
    if (!w) return;
    w.showing = performance.now();
    const p = w.card.querySelector('.why-say')!;
    p.textContent = text;
    w.card.classList.toggle('last', last);
    w.card.classList.remove('pop'); void w.card.offsetWidth; w.card.classList.add('pop');
    speak(text);
  }

  /**
   * Slow-motion replay of the winning run: 0.3× with the trails on, optionally with the camera
   * following the part that travelled most (zoomed in, gently), and optionally recorded as a
   * video (same rule as record(): memory only until the family saves or shares it).
   * Only how we WATCH changes: the physics are the same steps, just shown slower.
   */
  async slowReplay(opts: { follow?: boolean; record?: boolean; format?: VideoFormat } = {}): Promise<Blob | null> {
    const before = { speed: this.speed, trails: this.trails, view: { ...this.r.view } };
    const target = opts.follow && !this.calm ? this.mainMover() : -1;
    this.speed = 0.3;
    this.trails = true;
    this.refreshSpeed();
    track('slowmo', 1, 'max');
    this.holdWin = true;
    this.resetView();
    const cam = { ...homeView(BOARD_W, BOARD_H) };
    const follow = target < 0 ? undefined : () => {
      const inst = this.sim.parts[target];
      if (!inst?.alive || !inst.main) return;
      const q = inst.main.position;
      // ease the zoom in and glide after the part, so the video doesn't jerk around
      cam.z += (1.9 - cam.z) * 0.05;
      cam.cx += (q.x - cam.cx) * 0.08;
      cam.cy += (q.y - cam.cy) * 0.08;
      this.setView({ ...cam });
    };
    const run = () => this.watchRun(60000, follow);
    let blob: Blob | null = null;
    if (opts.record) blob = await this.capture(run, opts.format); else await run();
    if (!this.destroyed) {
      this.speed = before.speed;
      this.trails = before.trails;
      this.refreshSpeed();
      if (!before.trails) this.r.resetFx();
      this.setView(before.view);
    }
    this.holdWin = false;
    const win = this.heldWin;
    this.heldWin = null;
    win?.();
    return blob;
  }
}

const norm = (a: number) => ((a % 360) + 360) % 360;

/** a link end hooked to a part: which end ('' first, '2' second, 'p' the wheel) and where on the part */
interface Attachment { l: Placement; k: '' | '2' | 'p'; lx: number; ly: number }
const END_KEYS = { '': ['x', 'y'], '2': ['x2', 'y2'], p: ['px', 'py'] } as const;

/** a whole link moved by (dx, dy) from its original placement */
function shiftLink(p: Placement, orig: Placement, dx: number, dy: number) {
  p.x = orig.x + dx; p.y = orig.y + dy;
  if (orig.x2 !== undefined) p.x2 = orig.x2 + dx;
  if (orig.y2 !== undefined) p.y2 = orig.y2 + dy;
  if (orig.px !== undefined) p.px = orig.px + dx;
  if (orig.py !== undefined) p.py = orig.py + dy;
}

/** toolbox icons: closer for parts that only fill part of their board box (measured by eye on the icon sheet) */
const ICON_ZOOM: Partial<Record<PartType, number>> = { windmill: 1.75, seesaw: 1.3, solar: 1.15, button: 1.35, pipe: 1.15 };

/** Small canvas icon of a part for toolboxes and cards. */
export function partIcon(t: PartType, size = 56): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = size * dpr;
  cv.style.width = cv.style.height = `${size}px`;
  cv.className = 'picon';
  const c = cv.getContext('2d')!;
  const m = CATALOG[t];
  if (m.link) {
    const k = (size * 0.82) / 84;
    c.scale(dpr, dpr); c.translate(size / 2, size / 2); c.scale(k, k);
    drawLinkIcon(c, m.link);
    return cv;
  }
  // parts that look like a line on the board get an icon that says what they are
  if (t === 'rope' || t === 'pulley') {
    // the rope hangs from its nail; the pulley from its bracket, with both ends of its rope
    const L = t === 'rope' ? 62 : 46;
    const top = t === 'rope' ? 8 : 42, bottom = L + 9, ext = Math.max(top + bottom, t === 'rope' ? 0 : 64);
    const k = (size * 0.82) / ext;
    c.scale(dpr, dpr); c.translate(size / 2, size / 2 + ((top - bottom) / 2) * k); c.scale(k, k);
    const p: Placement = { t, x: 0, y: 0, w: L };
    if (t === 'rope') drawTie(c, p, [{ x: Math.sin(0.35) * L, y: Math.cos(0.35) * L }], 0);
    else drawTie(c, p, [{ x: -26, y: L }, { x: 26, y: L }], 0);
    return cv;
  }
  if (t === 'pendulum') {
    // a short rod, swung to one side: the board's long rod would make the weight a dot
    const k = (size * 0.82) / 96;
    c.scale(dpr, dpr); c.translate(size / 2, size / 2); c.scale(k, k);
    drawPendulum(c, -14, -40, 16, 22);
    return cv;
  }
  if (t === 'lens') {
    // the board shows the lens side-on (thin); the icon shows the magnifying glass from the front
    const k = (size * 0.82) / 100;
    c.scale(dpr, dpr); c.translate(size / 2, size / 2); c.scale(k, k);
    drawMagnifier(c);
    return cv;
  }
  const p: Placement = { t, x: 0, y: 0, w: m.resizable ? Math.min(m.resizable.def, 140) : undefined };
  const s = m.size(p);
  const ext = Math.max(s.w, s.h + Math.abs(s.oy ?? 0) * 2, t === 'fan' ? 90 : 0, t === 'basket' ? 150 : 0, t === 'puppy' ? 92 : 0, t === 'bird' ? 62 : 0, t === 'cannon' ? 104 : 0, t === 'bucket' ? 86 : 0, t === 'plant' ? 104 : 0);
  const k = (size * 0.82) / ext;
  c.scale(dpr, dpr);
  c.translate(size / 2, size / 2 - (s.oy ?? 0) * k);
  c.scale(k, k);
  // parts whose drawing is much smaller than their board box get closer, so the icon fills its tile
  const zoom = ICON_ZOOM[t];
  if (zoom) { c.translate(0, (s.oy ?? 0) * (1 - 1 / zoom)); c.scale(zoom, zoom); }
  if (t === 'seesaw') drawSeesaw(c, p, -0.2);
  else if (t === 'basket') { c.translate(-10, 14); drawPart(c, p, { x: 0, y: 0, angle: 0 }, 0); }
  else if (t === 'puppy') { c.translate(-4, 4); drawPart(c, p, { x: 0, y: 0, angle: 0 }, 0); }
  else if (t === 'bird') { c.translate(2, 6); drawPart(c, p, { x: 0, y: 0, angle: 0 }, 0); }
  else if (t === 'cannon') { c.translate(0, -8); drawPart(c, p, { x: 0, y: 0, angle: 0 }, 0); }
  else if (t === 'bucket') { c.translate(0, 6); drawPart(c, p, { x: 0, y: 0, angle: 0 }, 0); }
  else if (t === 'fan') { c.translate(-10, 0); drawPart(c, { ...p, off: true }, { x: 0, y: 0, angle: 0 }, 0); }
  // the mirror tilted, as it's used to send light around (flat it's just a line)
  else if (t === 'mirror') { c.scale(1.35, 1.35); drawPart(c, p, { x: 0, y: 0, angle: -Math.PI / 4 }, 0); }
  else drawPart(c, p, { x: 0, y: 0, angle: t === 'plank' || t === 'ice' || t === 'mat' ? -0.35 : t === 'solar' ? -0.4 : 0 }, 0);
  return cv;
}

/** a magnifying glass seen from the front, in the game's style (the lens part's icon) */
function drawMagnifier(c: CanvasRenderingContext2D) {
  const INK = '#2d2347';
  c.save();
  c.lineCap = 'round';
  // handle, down to the right
  c.beginPath(); c.moveTo(18, 18); c.lineTo(42, 42);
  c.strokeStyle = INK; c.lineWidth = 17; c.stroke();
  c.strokeStyle = '#a0522d'; c.lineWidth = 10; c.stroke();
  c.beginPath(); c.moveTo(24, 21); c.lineTo(39, 36); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.stroke();
  // frame and glass
  c.beginPath(); c.arc(-8, -8, 34, 0, Math.PI * 2);
  c.fillStyle = '#5b5f97'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  const g = c.createRadialGradient(-16, -16, 4, -8, -8, 28);
  g.addColorStop(0, 'rgba(255,255,255,.98)'); g.addColorStop(1, 'rgba(144,224,239,.95)');
  c.beginPath(); c.arc(-8, -8, 26, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(45,35,71,.55)'; c.lineWidth = 2.5; c.stroke();
  // glints
  c.beginPath(); c.arc(-8, -8, 18, Math.PI * 1.05, Math.PI * 1.45); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke();
  c.beginPath(); c.arc(4, 4, 2.6, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  c.restore();
}
