import Matter from 'matter-js';
import type { Simulation } from '../core/simulation';
import { STEPS_PER_SEC } from '../core/simulation';
import { audio } from '../audio';
import { h } from './dom';
import { mt } from './moreText';
import { dec } from './measureTools';

const { Body, Composite } = Matter;

/** a moment of the run: where every moving body was, and which parts were still there */
interface Frame { step: number; bodies: Map<number, [number, number, number]>; alive: boolean[] }

/** one moment every this many physics steps (120 per second): 30 per second, enough to find the moment it went wrong */
const EVERY = 4;
/** at most this many moments (40 s of run): the run stops by itself well before */
const MAX_FRAMES = 1200;

/**
 * "Barra de tiempo": pause the invention while it runs, and move it back and forth to see the exact
 * moment it went wrong. The physics doesn't move back: the board shows the moments it recorded,
 * and "Seguir" goes on from where the run really was. Stop it to fix the parts, as always.
 */
export class RunTimeline {
  readonly pauseBtn: HTMLButtonElement;
  private bar: HTMLElement;
  private slider: HTMLInputElement;
  private clock: HTMLElement;
  private frames: Frame[] = [];
  private idx = 0;
  paused = false;

  constructor(stage: HTMLElement, private onPause: (paused: boolean) => void) {
    this.pauseBtn = h('button', { class: 'btn icon round tl-pause', title: mt('tlPause'), 'aria-label': mt('tlPause'), onclick: () => this.setPaused(!this.paused) }, '⏸️') as HTMLButtonElement;
    this.slider = h('input', { type: 'range', min: '0', max: '0', step: '1', value: '0', class: 'tl-slider', 'aria-label': mt('tlSlider') }) as HTMLInputElement;
    this.slider.addEventListener('input', () => this.go(Number(this.slider.value)));
    this.clock = h('span', { class: 'tl-clock', 'aria-live': 'polite' }, '0,0 s');
    const step = (d: number, label: string, icon: string) => h('button', { class: 'btn icon tl-step', title: label, 'aria-label': label, onclick: () => this.go(this.idx + d) }, icon);
    this.bar = h('div', { class: 'tl-bar hidden', role: 'group', 'aria-label': mt('tlTitle') },
      step(-1, mt('tlBack'), '⏪'), this.slider, step(1, mt('tlFwd'), '⏩'), this.clock,
      h('button', { class: 'btn primary tl-go', onclick: () => this.setPaused(false) }, `▶ ${mt('tlGo')}`));
    // the bar is not part of the board: no part gestures or pans start on it
    this.bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    stage.append(this.bar);
  }

  /** a new run */
  start() {
    this.frames = [];
    this.idx = 0;
    this.setPaused(false, true);
  }

  /** the run ended (stopped): nothing to look back at */
  stop() {
    this.frames = [];
    this.setPaused(false, true);
  }

  /** every physics step of the run */
  record(sim: Simulation) {
    if (sim.steps % EVERY || this.frames.length >= MAX_FRAMES) return;
    const bodies = new Map<number, [number, number, number]>();
    for (const b of Composite.allBodies(sim.engine.world)) if (!b.isStatic) bodies.set(b.id, [b.position.x, b.position.y, b.angle]);
    this.frames.push({ step: sim.steps, bodies, alive: sim.parts.map((p) => p.alive) });
  }

  setPaused(v: boolean, quiet = false) {
    if (v && !this.frames.length) return;
    this.paused = v;
    if (!quiet) audio.ui('click');
    this.bar.classList.toggle('hidden', !v);
    this.pauseBtn.textContent = v ? '▶️' : '⏸️';
    this.pauseBtn.setAttribute('aria-label', v ? mt('tlGo') : mt('tlPause'));
    this.pauseBtn.title = v ? mt('tlGo') : mt('tlPause');
    if (v) {
      this.slider.max = String(this.frames.length - 1);
      this.go(this.frames.length - 1);
      setTimeout(() => this.slider.focus({ preventScroll: true }), 30);
    }
    this.onPause(v);
  }

  /** shows the moment `i` of the run */
  go(i: number) {
    if (!this.frames.length) return;
    this.idx = Math.max(0, Math.min(this.frames.length - 1, i));
    this.slider.value = String(this.idx);
    this.clock.textContent = `${dec(this.frames[this.idx].step / STEPS_PER_SEC, 1)} s`;
  }

  /** the moment shown (for tests): its index, how many there are, and its time in seconds */
  get at() { return { i: this.idx, n: this.frames.length, t: this.frames[this.idx] ? this.frames[this.idx].step / STEPS_PER_SEC : 0 }; }

  /**
   * Draws the board at the chosen moment: the bodies are put where they were, drawn, and put back
   * exactly where the run really is (the physics never sees it).
   */
  show(sim: Simulation, draw: () => void) {
    const f = this.frames[this.idx];
    if (!this.paused || !f || this.idx === this.frames.length - 1 && f.step === sim.steps) { draw(); return; }
    const saved: [Matter.Body, number, number, number][] = [];
    for (const b of Composite.allBodies(sim.engine.world)) {
      const at = f.bodies.get(b.id);
      if (!at || b.isStatic) continue;
      saved.push([b, b.position.x, b.position.y, b.angle]);
      Body.setPosition(b, { x: at[0], y: at[1] });
      Body.setAngle(b, at[2]);
    }
    const alive = sim.parts.map((p) => p.alive);
    sim.parts.forEach((p, k) => { if (f.alive[k] !== undefined) p.alive = f.alive[k]; });
    try { draw(); } finally {
      for (const [b, x, y, a] of saved) { Body.setPosition(b, { x, y }); Body.setAngle(b, a); }
      sim.parts.forEach((p, k) => { p.alive = alive[k]; });
    }
  }
}
