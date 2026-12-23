import { isDesktop } from '../desktop';
import { WORLDS } from '../levels/worlds';
import { getLang } from '../i18n';
import { nativePlatform } from '../native';
import { isAdult, store } from '../storage';
import { adultGate } from './gate';
import { tx } from './extraText';

/** where families' comments go: the address published in the privacy policy (see vite.config.ts) */
export const CONTACT = __CONTACT__;

/** a world rating (1 = ☹️ … 3 = 😀) */
export const RATING_FACE = ['', '☹️', '😐', '😀'];

/** the world ratings as one line: "🌳😀 🧸😐", or '' if none */
export function ratingsLine(ratings = store().ratings ?? {}) {
  return WORLDS.filter((w) => ratings[w.n]).map((w) => `${w.emoji}${RATING_FACE[ratings[w.n]]}`).join(' ');
}

/**
 * The comments e-mail ("Contanos algo"): the grown-up's mail app opens with what helps to understand
 * a report already written (version, kind of device, language, profile, progress, the worlds' ratings)
 * and room to write. Nothing is sent by the game: the grown-up reads it, writes and decides.
 */
export function feedbackBody(nextLevel = '') {
  const s = store();
  const stars = Object.values(s.stars).reduce((a, b) => a + b, 0);
  const solved = Object.keys(s.stars).filter((k) => s.stars[k] > 0).length;
  const ua = navigator.userAgent.replace(/\s+/g, ' ').slice(0, 160);
  const facts = [
    `${tx('fbVersion')}: ${__APP_VERSION__} · ${(isDesktop() ? 'desktop (Steam)' : { android: 'Android app', ios: 'iOS app', web: 'web' }[nativePlatform()])}`,
    `${tx('fbDevice')}: ${screen.width}×${screen.height} · ${ua}`,
    `${tx('fbProfile')}: ${isAdult() ? tx('fbAdult') : tx('fbKid')} · ${getLang()}${s.classroom ? ` · ${tx('fbClass')}` : ''}`,
    `${tx('fbProgress')}: ${solved} · ⭐ ${stars}${nextLevel ? ` · ${tx('fbNext')} ${nextLevel}` : ''}`,
    ratingsLine() ? `${tx('fbRatings')}: ${ratingsLine()}` : '',
  ].filter(Boolean);
  return `${tx('fbWrite')}\n\n\n\n— — —\n${facts.join('\n')}\n`;
}

export const feedbackUrl = (nextLevel = '') =>
  `mailto:${CONTACT}?subject=${encodeURIComponent(`${tx('fbSubject')} · ${__APP_VERSION__}`)}&body=${encodeURIComponent(feedbackBody(nextLevel))}`;

export async function sendFeedback(nextLevel = '') {
  if (!(await adultGate('mail'))) return;
  // a mailto link opens the mail app (in the Android app too: the web view hands it over)
  location.href = feedbackUrl(nextLevel);
}
