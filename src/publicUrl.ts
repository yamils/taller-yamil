/**
 * The game's public addresses. A tiny module on purpose: the title screen and the settings need
 * them at start-up, and importing them from share.ts used to pull the whole parts catalogue
 * (src/core/catalog.ts, which share.ts needs to check shared levels) into the first download.
 */

/** The public web version: shared links open there (the Android app can open them too). */
export const PUBLIC_URL = 'https://yamils.github.io/taller-yamil/';

/** the start of a link's hash that carries a shared level (https://…/#nivel=…) */
export const LEVEL_HASH = '#nivel=';

/** Where printed QR codes point: a page of ours that forwards to the store or the presentation
 *  (public/app.html), so printed codes keep working whatever the game's final address is. */
export const QR_URL = `${PUBLIC_URL}app.html`;
