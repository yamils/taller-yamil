import { predictionGap, predictionVerdict } from '../core/measure';
import { audio } from '../audio';
import { h } from './dom';
import { mt } from './moreText';
import type { MeasureHost } from './measureTools';

type Pt = { x: number; y: number };
const SVGNS = 'http://www.w3.org/2000/svg';

/**
 * "Dibujá tu predicción": before starting, the player draws with a finger where they think the ball
 * (or whatever moves) will go. The drawing stays on the board during the run, next to the real path
 * (the "previous attempt" ghost), and Chispa says how close it was. It deepens the game's own
 * Predict → Observe → Explain.
 */
export class PredictDraw {
  readonly el: HTMLButtonElement;
  private on = false;
  private layer: HTMLElement;
  private svg: SVGSVGElement;
  private line: SVGPolylineElement;
  private pts: Pt[] = [];
  private dragId: number | null = null;

  constructor(private host: MeasureHost & { say(text: string, ms?: number): void; busy(): boolean }) {
    this.el = h('button', { class: 'btn icon round draw-btn', title: mt('drawBtn'), 'aria-label': mt('drawBtn'), 'aria-pressed': 'false', onclick: () => this.toggle() }, '✏️') as HTMLButtonElement;
    this.layer = h('div', { class: 'draw-layer hidden', 'aria-hidden': 'true' });
    this.svg = document.createElementNS(SVGNS, 'svg') as SVGSVGElement;
    this.svg.setAttribute('class', 'draw-svg hidden');
    this.line = document.createElementNS(SVGNS, 'polyline') as SVGPolylineElement;
    this.svg.append(this.line);
    host.stage.append(this.layer, this.svg);
    this.layer.addEventListener('pointerdown', (e) => this.down(e));
    this.layer.addEventListener('pointermove', (e) => this.move(e));
    this.layer.addEventListener('pointerup', (e) => this.up(e));
    this.layer.addEventListener('pointercancel', (e) => this.up(e));
  }

  /** the drawing, in board units (empty with none) */
  get prediction() { return this.pts.map((p) => ({ ...p })); }
  get drawing() { return this.on; }

  toggle(v = !this.on) {
    if (v && this.host.busy()) return;
    this.on = v;
    audio.ui('click');
    this.el.setAttribute('aria-pressed', String(v));
    this.el.classList.toggle('on', v);
    this.layer.classList.toggle('hidden', !v);
    if (v) { this.pts = []; this.draw(); this.host.say(mt('drawHint'), 5000); }
  }

  private local(e: PointerEvent) {
    const r = this.host.canvas.getBoundingClientRect();
    return this.host.toBoard(e.clientX - r.left, e.clientY - r.top);
  }

  private down(e: PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    this.dragId = e.pointerId;
    this.layer.setPointerCapture?.(e.pointerId);
    this.pts = [this.local(e)];
    this.draw();
  }

  private move(e: PointerEvent) {
    if (this.dragId !== e.pointerId) return;
    const b = this.local(e), last = this.pts[this.pts.length - 1];
    if (Math.hypot(b.x - last.x, b.y - last.y) < 8) return;
    if (this.pts.length < 400) this.pts.push(b);
    this.draw();
  }

  private up(e: PointerEvent) {
    if (this.dragId !== e.pointerId) return;
    this.dragId = null;
    if (this.pts.length < 3) { this.pts = []; this.draw(); return; }
    this.toggle(false);
    this.host.say(mt('drawGo'), 4000);
  }

  /** for keyboard-free tests: a drawing given in board units */
  set(pts: Pt[]) { this.pts = pts.map((p) => ({ ...p })); this.draw(); }

  /** Chispa's line on how close the drawing was to what really moved (empty with no drawing) */
  verdict(paths: { pts: Pt[] }[]): string {
    if (this.pts.length < 3) return '';
    const gap = predictionGap(this.pts, paths);
    if (gap === null) return '';
    const v = predictionVerdict(gap);
    return mt(v === 'exact' ? 'drawExact' : v === 'close' ? 'drawClose' : 'drawOther');
  }

  /** every frame (the board may have zoomed or moved) */
  frame() { if (this.pts.length) this.draw(); }

  private draw() {
    const show = this.pts.length > 1;
    this.svg.classList.toggle('hidden', !show);
    if (!show) return;
    const cr = this.host.canvas.getBoundingClientRect(), sr = this.host.stage.getBoundingClientRect();
    const ox = cr.left - sr.left, oy = cr.top - sr.top;
    this.line.setAttribute('points', this.pts.map((p) => { const q = this.host.toScreen(p.x, p.y); return `${Math.round(q.x + ox)},${Math.round(q.y + oy)}`; }).join(' '));
  }
}
