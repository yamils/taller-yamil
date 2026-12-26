import { CATALOG } from '../core/catalog';
import { toMeters } from '../core/measure';
import type { Simulation } from '../core/simulation';
import { T } from '../i18n';
import { audio } from '../audio';
import { mt } from './moreText';
import { h } from './dom';

/**
 * The measuring tools of the free workshop (a lab for class): a ruler to measure distances on the
 * board, a stopwatch that runs with the invention (and stops by itself when a button is pressed or a
 * bell rings, or with a tap), and a speedometer with the speed of what moves fastest, in m/s.
 * Board units become meters with PX_PER_M (src/core/measure.ts), so the numbers fit real physics.
 */
export interface MeasureHost {
  stage: HTMLElement;
  /** the row of tool buttons in the board's corner (shared with "Dibujá tu predicción") */
  tools?: HTMLElement;
  canvas: HTMLCanvasElement;
  toScreen(x: number, y: number): { x: number; y: number };
  toBoard(x: number, y: number): { x: number; y: number };
}

type Pt = { x: number; y: number };
const SVGNS = 'http://www.w3.org/2000/svg';
/** effects that stop the stopwatch by themselves: the invention's "sensors" */
const SENSORS: Record<string, string> = { press: '🔘', ding: '🔔' };

export const dec = (n: number, digits = 2) => n.toFixed(digits).replace('.', T('decimal'));

export class MeasureTools {
  readonly el: HTMLElement;
  private open = false;
  private ruler = false;
  private speedo = false;
  private rulerBtn: HTMLButtonElement;
  private speedBtn: HTMLButtonElement;
  private clockBtn: HTMLButtonElement;
  private rulerLayer: HTMLElement;
  private svg: SVGSVGElement;
  private line: SVGLineElement;
  private ends: SVGCircleElement[];
  private label: HTMLElement;
  private a: Pt | null = null;
  private b: Pt | null = null;
  private dragId: number | null = null;
  /** stopwatch: seconds shown, and why it stopped (a sensor's icon, or ✋ for a tap) */
  private t = 0;
  private frozen: { t: number; by: string } | null = null;
  private runningNow = false;
  private speedTags: HTMLElement[] = [];
  private last = new Map<number, Pt>();
  private lastT = 0;
  private shown = new Map<number, number>();

  constructor(private host: MeasureHost) {
    const toggle = (label: string, emoji: string, onclick: () => void) =>
      h('button', { class: 'btn icon mt-btn', title: label, 'aria-label': label, 'aria-pressed': 'false', onclick }, emoji) as HTMLButtonElement;
    const main = h('button', { class: 'btn icon round mt-open', title: mt('measureTools'), 'aria-label': mt('measureTools'), 'aria-expanded': 'false', onclick: () => this.setOpen(!this.open) }, '📏');
    this.rulerBtn = toggle(mt('measureRuler'), '📐', () => this.setRuler(!this.ruler));
    this.speedBtn = toggle(mt('measureSpeed'), '🏎️', () => this.setSpeedo(!this.speedo));
    this.clockBtn = h('button', { class: 'btn mt-clock', title: mt('measureClock'), 'aria-label': mt('measureClock'), onclick: () => this.tapClock() }, '⏱️ 0,00 s') as HTMLButtonElement;
    const tools = h('div', { class: 'mt-tools hidden' }, this.rulerBtn, this.clockBtn, this.speedBtn);
    this.el = h('div', { class: 'measure-tools' }, main, tools);

    this.rulerLayer = h('div', { class: 'ruler-layer hidden', 'aria-hidden': 'true' });
    this.svg = document.createElementNS(SVGNS, 'svg') as SVGSVGElement;
    this.svg.setAttribute('class', 'ruler-svg');
    this.line = document.createElementNS(SVGNS, 'line') as SVGLineElement;
    this.ends = [0, 1].map(() => document.createElementNS(SVGNS, 'circle') as SVGCircleElement);
    this.ends.forEach((c) => c.setAttribute('r', '7'));
    this.svg.append(this.line, ...this.ends);
    this.label = h('div', { class: 'ruler-label hidden', role: 'status', 'aria-live': 'polite' });
    (host.tools ?? host.stage).append(this.el);
    host.stage.append(this.rulerLayer, this.svg, this.label);
    // the tools are not part of the board: no part gestures or pans start on them
    for (const el of [this.el, this.rulerLayer]) el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.bindRuler();
    this.renderClock();
  }

  private setOpen(v: boolean) {
    this.open = v;
    audio.ui('click');
    this.el.querySelector('.mt-tools')!.classList.toggle('hidden', !v);
    this.el.querySelector('.mt-open')!.setAttribute('aria-expanded', String(v));
    if (!v) { this.setRuler(false); this.setSpeedo(false); }
  }

  get rulerOn() { return this.ruler; }
  get speedoOn() { return this.speedo; }
  /** the stopwatch's reading (seconds) and whether something stopped it */
  get clock() { return { t: this.frozen?.t ?? this.t, stopped: !!this.frozen, by: this.frozen?.by ?? '' }; }
  /** the ruler's length in meters, or null with nothing measured */
  get distance() { return this.a && this.b ? toMeters(Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y)) : null; }

  setRuler(v: boolean) {
    this.ruler = v;
    this.rulerBtn.setAttribute('aria-pressed', String(v));
    this.rulerBtn.classList.toggle('on', v);
    this.rulerLayer.classList.toggle('hidden', !v);
    if (!v) { this.a = this.b = null; this.dragId = null; }
    this.drawRuler();
  }

  setSpeedo(v: boolean) {
    this.speedo = v;
    this.speedBtn.setAttribute('aria-pressed', String(v));
    this.speedBtn.classList.toggle('on', v);
    if (!v) this.clearSpeed();
  }

  /** a tap on the stopwatch: stop it (a lap) while the invention runs, or let it go on */
  private tapClock() {
    if (!this.runningNow) return;
    this.frozen = this.frozen ? null : { t: this.t, by: '✋' };
    audio.ui('click');
    this.renderClock();
  }

  private renderClock() {
    const c = this.clock;
    this.clockBtn.textContent = `⏱️ ${dec(c.t)} s${c.by ? ` ${c.by}` : ''}`;
    this.clockBtn.classList.toggle('stopped', c.stopped);
  }

  /** a new run: the stopwatch starts from zero */
  start() {
    this.t = 0; this.frozen = null; this.runningNow = true;
    this.last.clear(); this.shown.clear(); this.lastT = 0;
    this.renderClock();
  }

  stop() {
    this.runningNow = false;
    this.clearSpeed();
    this.renderClock();
  }

  /** an effect of the run: a button pressed or a bell that rang stops the stopwatch (the first one) */
  fx(kind: string) {
    if (!this.runningNow || this.frozen || !SENSORS[kind]) return;
    this.frozen = { t: this.t, by: SENSORS[kind] };
    this.renderClock();
  }

  /** every frame: the stopwatch, the speedometer and the ruler (the board may have zoomed) */
  frame(sim: Simulation | undefined, running: boolean) {
    if (running && sim) {
      this.t = sim.time;
      this.renderClock();
      if (this.speedo) this.measureSpeed(sim);
    }
    if (this.a && this.b) this.drawRuler();
  }

  private measureSpeed(sim: Simulation) {
    const dt = sim.time - this.lastT;
    if (dt <= 0) return;
    const speeds: { i: number; v: number; p: Pt }[] = [];
    sim.parts.forEach((inst, i) => {
      if (!CATALOG[inst.type].dynamic || !inst.alive || !inst.main) return;
      const p = { x: inst.main.position.x, y: inst.main.position.y };
      const q = this.last.get(i);
      this.last.set(i, p);
      if (!q) return;
      // m/s, smoothed a little so the number can be read
      const v = toMeters(Math.hypot(p.x - q.x, p.y - q.y)) / dt;
      const s = 0.7 * (this.shown.get(i) ?? v) + 0.3 * v;
      this.shown.set(i, s);
      if (s > 0.05) speeds.push({ i, v: s, p });
    });
    this.lastT = sim.time;
    speeds.sort((x, y) => y.v - x.v);
    const top = speeds.slice(0, 3);
    while (this.speedTags.length < top.length) { const t = h('div', { class: 'speed-tag', 'aria-hidden': 'true' }); this.host.stage.append(t); this.speedTags.push(t); }
    this.speedTags.forEach((tag, k) => {
      const s = top[k];
      tag.classList.toggle('hidden', !s);
      if (!s) return;
      const sc = this.host.toScreen(s.p.x, s.p.y);
      tag.textContent = `${dec(s.v, 1)} m/s`;
      tag.style.transform = `translate(${Math.round(sc.x)}px, ${Math.round(sc.y - 34)}px) translateX(-50%)`;
    });
  }

  /** the speed shown for the fastest part right now (m/s), for tests */
  get topSpeed() { return Math.max(0, ...this.shown.values()); }

  private clearSpeed() {
    this.speedTags.forEach((t) => t.remove());
    this.speedTags = [];
  }

  private bindRuler() {
    const local = (e: PointerEvent) => {
      const r = this.host.canvas.getBoundingClientRect();
      return this.host.toBoard(e.clientX - r.left, e.clientY - r.top);
    };
    this.rulerLayer.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dragId = e.pointerId;
      this.rulerLayer.setPointerCapture?.(e.pointerId);
      this.a = local(e); this.b = { ...this.a };
      this.drawRuler();
    });
    this.rulerLayer.addEventListener('pointermove', (e) => {
      if (this.dragId !== e.pointerId || !this.a) return;
      this.b = local(e);
      this.drawRuler();
    });
    const up = (e: PointerEvent) => {
      if (this.dragId !== e.pointerId) return;
      this.dragId = null;
      if (this.a && this.b && Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y) < 4) { this.a = this.b = null; }
      else audio.ui('drop');
      this.drawRuler();
    };
    this.rulerLayer.addEventListener('pointerup', up);
    this.rulerLayer.addEventListener('pointercancel', up);
  }

  /** for keyboard and tests: measure from one board point to another */
  measure(a: Pt, b: Pt) { this.a = { ...a }; this.b = { ...b }; this.drawRuler(); }

  private drawRuler() {
    const on = !!(this.ruler && this.a && this.b);
    this.svg.classList.toggle('hidden', !on);
    this.label.classList.toggle('hidden', !on);
    if (!on) return;
    const cr = this.host.canvas.getBoundingClientRect(), sr = this.host.stage.getBoundingClientRect();
    const off = { x: cr.left - sr.left, y: cr.top - sr.top };
    const p = this.host.toScreen(this.a!.x, this.a!.y), q = this.host.toScreen(this.b!.x, this.b!.y);
    const P = { x: p.x + off.x, y: p.y + off.y }, Q = { x: q.x + off.x, y: q.y + off.y };
    this.line.setAttribute('x1', String(P.x)); this.line.setAttribute('y1', String(P.y));
    this.line.setAttribute('x2', String(Q.x)); this.line.setAttribute('y2', String(Q.y));
    this.ends[0].setAttribute('cx', String(P.x)); this.ends[0].setAttribute('cy', String(P.y));
    this.ends[1].setAttribute('cx', String(Q.x)); this.ends[1].setAttribute('cy', String(Q.y));
    const m = this.distance ?? 0;
    const text = m < 1 ? `${Math.round(m * 100)} cm` : `${dec(m)} m`;
    if (this.label.textContent !== text) this.label.textContent = text;
    this.label.style.transform = `translate(${Math.round((P.x + Q.x) / 2)}px, ${Math.round((P.y + Q.y) / 2 - 30)}px) translateX(-50%)`;
  }

  destroy() {
    this.clearSpeed();
  }
}
