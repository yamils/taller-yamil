/**
 * Device helpers for the title screen: installing the app (Android Chrome's own install prompt,
 * nothing is downloaded from elsewhere) and toggling fullscreen when playing in the browser.
 * Inside the Android app neither applies (it is installed and always full screen), so both are hidden.
 */
import { desktopFullScreen, isDesktop } from '../desktop';
import { isNative } from '../native';

let deferred: any = null;
const listeners: (() => void)[] = [];

window.addEventListener('beforeinstallprompt', (e) => {
  // keep Chrome's prompt for our own "Install" button instead of the mini-infobar
  e.preventDefault();
  deferred = e;
  listeners.forEach((f) => f());
});
window.addEventListener('appinstalled', () => { deferred = null; listeners.forEach((f) => f()); });

/** Already running as an installed app (no browser bars), or inside the Android app (Capacitor). */
export const isInstalled = () => isNative() || isDesktop() || window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as any).standalone === true;
export const canInstall = () => !!deferred && !isInstalled();
export const onInstallChange = (f: () => void) => { listeners.push(f); };

export async function install(): Promise<boolean> {
  if (!deferred) return false;
  deferred.prompt();
  const choice = await deferred.userChoice.catch(() => null);
  deferred = null;
  listeners.forEach((f) => f());
  return choice?.outcome === 'accepted';
}

export const canFullscreen = () => desktopFullScreen.available() || !isInstalled() && !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
export const isFullscreen = () => (desktopFullScreen.available() ? desktopFullScreen.isOn() : !!document.fullscreenElement);
export async function toggleFullscreen() {
  if (desktopFullScreen.available()) { desktopFullScreen.toggle(); return; }
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' } as any);
      // landscape is how the game is meant to be played; ignore if the device refuses
      await (screen.orientation as any)?.lock?.('landscape').catch(() => {});
    }
  } catch { /* the browser said no: nothing to do */ }
}
