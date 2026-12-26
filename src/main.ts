// first of all: the desktop (Steam) version brings back its save file before anything reads storage
import { desktopAfterSave, isDesktop } from './desktop';
// fonts are bundled with the game (offline, nothing requested from third parties); both are SIL OFL
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './style.css';
import './ui/theme.css';
import { audio } from './audio';
import { L, T, setLang } from './i18n';
import { h, toast } from './ui/dom';
import { tx } from './ui/extraText';

const SAVE_FAIL = { es: 'No se pudo guardar el progreso: el dispositivo se quedó sin espacio.', en: 'Progress could not be saved: the device is out of space.', pt: 'Não deu para salvar o progresso: o aparelho está sem espaço.', fr: 'Impossible d’enregistrer la progression : l’appareil n’a plus d’espace.', it: 'Impossibile salvare i progressi: il dispositivo non ha più spazio.' };
import { chispaSVG } from './render/mascot';
import { LEVEL_HASH } from './publicUrl';
import { editorModule } from './ui/lazy';
import { load, saveFailure, saveHooks, store } from './storage';
import { loadLevels } from './levels/load';
import { playChallenge, playLevel, titleScreen } from './ui/screens';
import { challengeDraftKey } from './core/challenge';
import { applyLook, celebrate } from './ui/look';
import { onUnlock } from './achievements';
import { playIntro } from './ui/intro';
import './ui/device';
import { isNative, nativePlatform } from './native';
import { startWellbeing } from './ui/breaks';
import { initViewport } from './ui/viewport';
import { handleBack, initBackButton, initKeys } from './ui/backButton';
import { initRotate } from './ui/rotate';

const s = load();
// the device ran out of room (or blocks storage): say it once instead of silently losing progress
saveFailure.notify = () => toast(`⚠️ ${L(SAVE_FAIL)}`, 6000);
// the texts of the player's language (Spanish is already here; the others load in a blink, also offline)
const langReady = setLang(s.lang);
audio.soundOn = s.sound;
audio.musicOn = s.music;
document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
applyLook();
// the first screen waits for the language's texts (src/i18n.ts)
function boot() {
  // the app's height is the space really visible: on some phones 100dvh also counts the area under
  // the navigation bar, and the bottom of the board ended up hidden there
  const setAppHeight = () => document.documentElement.style.setProperty('--app-h', `${Math.round(window.visualViewport?.height ?? window.innerHeight)}px`);
  initViewport(); // before measuring: on small phones it changes the layout size
  initRotate(); // upright phones and tablets: "turn your phone" card (mandatory in the app)
  setAppHeight();
  window.addEventListener('resize', setAppHeight);
  window.visualViewport?.addEventListener('resize', setAppHeight);
  window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 250));
  // phones held upright: every screen asks to turn the phone (the game needs a landscape board)
  document.body.append(h('div', { class: 'rotate-all', role: 'status', 'aria-live': 'polite' },
    h('div', { class: 'mascot', html: chispaSVG(110) }), h('p', {}, `🔄 ${T('rotatePhone')}`)));
  onUnlock(celebrate);
  // healthy breaks: play time per day (on this device only), break suggestions, optional daily limit
  startWellbeing();

  // Deep links (also used by automated screenshot checks): ?level=w1-1[&solution=1], ?level=w1-1&challenge=moon[&solution=1], ?level=g1 / ?level=f1-1
  const params = new URLSearchParams(location.search);
  // a level shared as a challenge by another family: ?reto=w1-3 (see challengeLink in ui/screens.ts)
  const dare = params.get('reto');
  if (dare) { try { sessionStorage.setItem('taller.reto', '1'); sessionStorage.setItem('chispa.intro', '1'); } catch { /* fine */ } }
  const id = params.get('level') ?? dare;
  // the opening animation plays once per launch (not for deep links used by tests)
  if (id) {
    // the level data is not part of the first download (see levels/load.ts)
    void loadLevels().then(({ levelById, CHALLENGES, FINALES, flashById, holidayById }) => {
      // the special levels too: ?level=g1 (grand finale), ?level=f1-1 (lightning)
      const special = FINALES.find((f) => f.id === id) ?? flashById(id) ?? holidayById(id);
      if (special) {
        if (params.get('solution')) store().drafts[special.id] = special.solution ?? [];
        return playLevel(special, { special: { kind: special.id.startsWith('g') ? 'finale' : special.id.startsWith('x') ? 'holiday' : 'flash', next: null } });
      }
      const lv = levelById(id);
      if (!lv) return titleScreen();
      // an extra challenge of the level: ?level=w1-1&challenge=moon[&solution=1]
      const ch = CHALLENGES[lv.id]?.find((c) => c.id === params.get('challenge'));
      if (ch) {
        if (params.get('solution')) store().drafts[challengeDraftKey(lv.id, ch)] = ch.solution;
        return playChallenge(lv, ch);
      }
      if (params.get('solution')) store().drafts[lv.id] = lv.solution ?? [];
      playLevel(lv);
      if (dare) setTimeout(() => toast(tx('dareWelcome'), 4500), 600);
    });
  } else {
    // a level shared as a link (https://…/#nivel=…): offered once the title is up, then the hash is cleared.
    // The code that reads it (share.ts and the parts catalogue) loads only when there is one.
    const hash = location.hash;
    const shared = hash.startsWith(LEVEL_HASH) ? import('./share').then((m) => m.levelFromHash(hash)) : null;
    if (shared) history.replaceState(null, '', location.pathname + location.search);
    playIntro(() => {
      titleScreen();
      if (shared) void shared.then((lv) => editorModule().then((m) => m.receiveSharedLevel(lv ?? null)));
    });
  }
}
void langReady.then(boot);

// the Android app already has every file inside it: no service worker there
if (nativePlatform() === 'android') {
  void initBackButton();
  // optional Play Games cloud save (only if a grown-up turned it on, see src/cloud.ts)
  void import('./cloud').then((c) => { saveHooks.after = c.cloudAfterSave; void c.initCloud(); });
}
// the desktop (Steam) version: every save also goes to the file Steam Cloud syncs (src/desktop.ts)
if (isDesktop()) saveHooks.after = desktopAfterSave;
(window as any).__back = handleBack; // the e2e tests press Android's Back through this
// the keyboard's Escape and Tab, and gamepads (Steam Deck): every screen without touch or mouse.
// The gamepad's code loads only when one shows up (src/ui/gamepad.ts).
initKeys();
if ('getGamepads' in navigator) {
  const pad = () => void import('./ui/gamepad').then((m) => m.initGamepad());
  addEventListener('gamepadconnected', pad, { once: true });
  try { if ([...(navigator.getGamepads() ?? [])].some((g) => g?.connected)) pad(); } catch { /* no gamepads here */ }
}
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative() && !isDesktop()) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
