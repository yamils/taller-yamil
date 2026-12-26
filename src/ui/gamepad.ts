import { handleBack } from './backButton';

/**
 * Playing with a gamepad (the Steam Deck's controls, or any controller with the standard layout).
 * It works by doing what the keyboard and the screen's own buttons already do, so every screen
 * works the same way:
 *
 *   stick / cross   in menus: moves the focus to the next button that way · on the board: moves the selected part
 *   A               presses the button that has the focus (a part of the toolbox goes on the board) · on the board: lets go of the part
 *   B               back: closes the dialog on top, or the screen's own back button · on the board: lets go of the part
 *   X               takes the selected part away
 *   Y / Start       starts and stops the invention
 *   LB / RB         turns the selected part left / right
 *   LT / RT         the previous / next of the player's parts
 *   right stick     shorter / longer (planks, walls…)
 *   View / Back     pauses the run on the time bar (the cross moves it back and forth) and goes on
 *
 * This file loads only when a gamepad shows up (main.ts). The keyboard's own Escape and Tab are in
 * initKeys (src/ui/backButton.ts).
 */

/** standard mapping (https://w3c.github.io/gamepad/#remapping) */
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
type Dir = 'up' | 'down' | 'left' | 'right';
const DEAD = 0.5;
/** held directions repeat: first after this long, then this often (ms) */
const FIRST = 380, EVERY = 140;

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const visible = (el: HTMLElement) => {
  if ((el as HTMLButtonElement).disabled || el.closest('.hidden, [aria-hidden="true"], [inert]')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
};

/** where the focus can go: inside the dialog on top, or the screen under no dialog */
export function focusables(doc: Document = document): HTMLElement[] {
  const dialogs = [...doc.querySelectorAll<HTMLElement>('.modal-back:not(.out)')];
  const scope: ParentNode = dialogs[dialogs.length - 1] ?? doc;
  return [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => visible(el) && (dialogs.length || !el.closest('.modal-back')));
}

/** The nearest focusable element in a direction (what a TV remote does), or null. */
export function nextInDirection(from: DOMRect | null, dir: Dir, list: HTMLElement[]): HTMLElement | null {
  if (!list.length) return null;
  if (!from) return list[0];
  const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
  let best: HTMLElement | null = null, bestScore = Infinity;
  for (const el of list) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const dx = x - cx, dy = y - cy;
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 4) continue;
    // straight ahead wins over diagonals: sideways distance counts more
    const score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  return best;
}

function moveFocus(dir: Dir) {
  const list = focusables();
  const cur = document.activeElement as HTMLElement | null;
  const inList = cur && list.includes(cur);
  const next = nextInDirection(inList ? cur!.getBoundingClientRect() : null, dir, list);
  if (next) {
    next.focus({ preventScroll: false });
    next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
}

const key = (k: string, extra: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
  window.dispatchEvent(e);
  return e;
};

/** a part on the board is selected (or a link is being hooked): the stick moves it */
const boardHasPart = () => !document.querySelector('.modal-back:not(.out)') && !!document.querySelector('main.game.kb-sel');
const inGame = () => !document.querySelector('.modal-back:not(.out)') && !!document.querySelector('main.game');

function press(b: keyof typeof BTN) {
  document.body.classList.add('pad');
  switch (b) {
    case 'a': {
      if (boardHasPart()) { key('Enter'); return; }
      const cur = document.activeElement as HTMLElement | null;
      if (cur && cur !== document.body && focusables().includes(cur)) cur.click();
      else focusables()[0]?.focus();
      return;
    }
    case 'b': {
      if (inGame() && key('Escape').defaultPrevented) return;
      handleBack();
      return;
    }
    case 'x': if (boardHasPart()) key('Delete'); return;
    case 'y': case 'start': if (inGame()) key(' '); return;
    case 'back': if (inGame()) key('p'); return;
    case 'lb': if (boardHasPart()) key('q'); return;
    case 'rb': if (boardHasPart()) key('e'); return;
    case 'lt': if (inGame()) key('['); return;
    case 'rt': if (inGame()) key(']'); return;
    default: return;
  }
}

function direction(dir: Dir) {
  document.body.classList.add('pad');
  // paused on the time bar: left and right move the run back and forth
  if (inGame() && document.querySelector('main.game.paused') && (dir === 'left' || dir === 'right')) { key(dir === 'left' ? ',' : '.'); return; }
  if (boardHasPart()) key({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]);
  else moveFocus(dir);
}

const held = new Map<string, number>();
/** press once, then repeat while held (directions only) */
function edge(id: string, on: boolean, now: number, fire: () => void, repeat = false) {
  const since = held.get(id);
  if (!on) { held.delete(id); return; }
  if (since === undefined) { held.set(id, now); fire(); return; }
  if (repeat && now - since >= FIRST) { held.set(id, now - FIRST + EVERY); fire(); }
}

let raf = 0;
export function pollPads(now = performance.now()) {
  const pads = navigator.getGamepads?.() ?? [];
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    const btn = (i: number) => !!gp.buttons[i]?.pressed;
    const ax = (i: number) => gp.axes[i] ?? 0;
    const p = `${gp.index}:`;
    edge(`${p}up`, btn(BTN.up) || ax(1) < -DEAD, now, () => direction('up'), true);
    edge(`${p}down`, btn(BTN.down) || ax(1) > DEAD, now, () => direction('down'), true);
    edge(`${p}left`, btn(BTN.left) || ax(0) < -DEAD, now, () => direction('left'), true);
    edge(`${p}right`, btn(BTN.right) || ax(0) > DEAD, now, () => direction('right'), true);
    for (const b of ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start'] as const) edge(`${p}${b}`, btn(BTN[b]), now, () => press(b));
    // right stick, sideways: shorter / longer
    edge(`${p}shorter`, ax(2) < -DEAD && boardHasPart(), now, () => key('ArrowLeft', { shiftKey: true }), true);
    edge(`${p}longer`, ax(2) > DEAD && boardHasPart(), now, () => key('ArrowRight', { shiftKey: true }), true);
  }
}

function loop(t: number) {
  pollPads(t);
  raf = (navigator.getGamepads?.() ?? []).some((g) => g?.connected) ? requestAnimationFrame(loop) : 0;
}

let started = false;
/** Called (once) when a gamepad shows up: polls it while one is connected. See main.ts. */
export function initGamepad() {
  if (started || !('getGamepads' in navigator)) return;
  started = true;
  const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener('gamepadconnected', go);
  go();
}
