// "Girá el celular": the game is made for landscape. On phones and tablets held upright a full-screen
// card asks to turn the device, on every screen.
// - In the Android app the activity is locked to landscape (AndroidManifest.xml), so this only
//   shows in odd cases (split screen, pop-up window). There it is mandatory and goes away by itself
//   as soon as the window is wider than tall.
// - On the web, orientation reporting is unreliable on some browsers (a desktop-site mode, some
//   tablets and in-app browsers), so the card also goes away by itself, has a "¡Listo!" button
//   to carry on whatever the browser says, and carries on by itself after a few seconds (a kid
//   who can't or won't turn the phone is never stuck). Once gone it stays away for the session.
import { isNative } from '../native';
import { chispaSVG } from '../render/mascot';
import { T } from '../i18n';
import { h } from './dom';
import { tx } from './extraText';

const OK_KEY = 'taller.rotate.ok';

/** Upright touch screen? Judged by the window's shape only: some browsers report the screen
 *  orientation wrong, and any width counts (big phones, "desktop site" mode, tablets). Computers
 *  with a mouse are left alone. */
export function isUpright(win: { innerWidth: number; innerHeight: number; matchMedia?: (q: string) => { matches: boolean } }): boolean {
  if (!win.matchMedia?.('(pointer: coarse)').matches) return false;
  return win.innerHeight > win.innerWidth;
}

let card: HTMLElement | null = null;
let timer = 0;
/** seconds the web card waits before letting the player carry on by itself */
export const ROTATE_WAIT_S = 8;

const dismissed = () => { try { return sessionStorage.getItem(OK_KEY) === '1'; } catch { return false; } };

function update() {
  const native = isNative();
  const want = isUpright(window) && (native || !dismissed());
  if (want && !card) {
    card = h('div', { class: 'rotate-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('rotatePhone') },
      h('div', { class: 'rotate-body' },
        h('div', { class: 'mascot', html: chispaSVG(120) }),
        h('div', { class: 'rotate-phone', 'aria-hidden': 'true' }, '📱'),
        h('p', {}, T('rotatePhone')),
        native ? null : h('button', { class: 'btn primary big rotate-ok', onclick: carryOn },
          tx('rotateOk'), h('span', { class: 'rotate-count', 'aria-hidden': 'true' }, ` · ${ROTATE_WAIT_S}`)),
        native ? null : h('small', {}, tx('rotateOkHelp'))));
    document.body.append(card);
    if (!native) {
      let left = ROTATE_WAIT_S;
      clearInterval(timer);
      timer = window.setInterval(() => {
        left -= 1;
        const c = card?.querySelector('.rotate-count');
        if (c) c.textContent = ` · ${left}`;
        if (left <= 0) carryOn();
      }, 1000);
    }
  } else if (!want && card) hide();
}
function carryOn() {
  try { sessionStorage.setItem(OK_KEY, '1'); } catch { /* ignore */ }
  hide();
}
function hide() { clearInterval(timer); card?.remove(); card = null; }

export function initRotate() {
  update();
  addEventListener('resize', update);
  addEventListener('orientationchange', () => { update(); setTimeout(update, 300); });
  screen.orientation?.addEventListener?.('change', update);
  // some browsers miss the events above: look again every second while the card is up
  setInterval(() => { if (card) update(); }, 1000);
}
