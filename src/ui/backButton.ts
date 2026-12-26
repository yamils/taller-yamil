// Android's Back button (app only). Without this, Back closes the game at once, which is easy to
// do by accident on a small phone. Here it does what the on-screen controls do: it closes the
// dialog on top (if it can be closed), or presses the screen's own back button. On the home
// screen it sends the app to the background instead of closing it, so nothing is lost.
import { T } from '../i18n';

const shown = (el: HTMLElement) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);

/** Does what Back should do on the current screen. Returns false when there is nothing to go back to. */
export function handleBack(doc: Document = document): boolean {
  const dialogs = [...doc.querySelectorAll<HTMLElement>('.modal-back:not(.out)')];
  const top = dialogs[dialogs.length - 1];
  if (top) {
    const x = top.querySelector<HTMLElement>('.modal-x, .bk-x');
    x?.click();
    return true; // a dialog that can't be dismissed (the win screen) waits for its own buttons
  }
  const story = doc.querySelector<HTMLElement>('body > .story .story-skip');
  if (story && shown(story)) { story.click(); return true; }
  const back = [...doc.querySelectorAll<HTMLElement>(`button[aria-label="${T('back')}"]`)].find(shown);
  if (back) { back.click(); return true; }
  return false;
}

export async function initBackButton() {
  try {
    const { App } = await import('@capacitor/app');
    await App.addListener('backButton', () => { if (!handleBack()) void App.minimizeApp(); });
  } catch { /* not in the app */ }
}

/**
 * The keyboard without a mouse: Escape works like Android's Back (and a gamepad's B) when the
 * screen didn't use it, and Tab shows a big focus ring until the mouse or a finger takes over.
 */
export function initKeys() {
  addEventListener('pointerdown', () => document.body.classList.remove('pad'), { capture: true, passive: true });
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') document.body.classList.add('pad');
    if (e.key !== 'Escape' || e.defaultPrevented || !e.isTrusted) return;
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // after every other listener (the game screen uses Escape to let go of a part first)
    setTimeout(() => { if (!e.defaultPrevented) handleBack(); }, 0);
  });
}
