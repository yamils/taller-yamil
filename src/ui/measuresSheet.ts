import { measureSolution } from '../core/measure';
import type { LevelData } from '../core/types';
import { T } from '../i18n';
import { h, modal } from './dom';
import { mt } from './moreText';

/** this run's numbers and the player's best ones before it */
export interface WinMeasures { parts: number; chain: number; time: number; best: { parts?: number; chain?: number; time?: number } }

/**
 * "Tu invento y el de Chispa": three numbers of the winning invention (parts used, seconds until the
 * mission was done, links in the chain reaction) next to Chispa's own solution and the player's best.
 * Only the player and Chispa: never a ranking against other people.
 */
export function measuresSheet(lv: LevelData, m: WinMeasures) {
  const ref = lv.solution?.length ? measureSolution(lv) : null;
  const dec = (n: number) => n.toFixed(1).replace('.', T('decimal'));
  const sec = (n: number | undefined) => (n === undefined ? '—' : `${dec(n)} s`);
  const num = (n: number | undefined) => (n === undefined ? '—' : String(n));
  const bestParts = m.best.parts === undefined ? m.parts : Math.min(m.best.parts, m.parts);
  const bestChain = m.best.chain === undefined ? m.chain : Math.max(m.best.chain, m.chain);
  const bestTime = m.best.time === undefined ? m.time : Math.min(m.best.time, m.time);
  const row = (icon: string, label: string, mine: string, chispa: string, best: string) =>
    h('tr', {}, h('th', { scope: 'row' }, `${icon} ${label}`), h('td', { class: 'ms-mine' }, mine), h('td', {}, chispa), h('td', {}, best));
  const table = h('table', { class: 'measures' },
    h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { scope: 'col' }, mt('measuresYou')), h('th', { scope: 'col' }, mt('measuresChispa')), h('th', { scope: 'col' }, mt('measuresBest')))),
    h('tbody', {},
      row('🧩', mt('measuresParts'), num(m.parts), num(ref?.parts), num(bestParts)),
      row('⏱️', mt('measuresTime'), sec(m.time), sec(ref?.time), sec(bestTime)),
      row('⛓️', mt('measuresChain'), num(m.chain), num(ref?.chain), num(bestChain))));
  // one friendly line: what the player did differently from Chispa (fewer parts, faster, a longer chain)
  const line = !ref ? '' : m.parts < ref.parts ? mt('measuresFewer') : ref.time - m.time > 0.3 ? mt('measuresFaster') : m.chain > ref.chain ? mt('measuresLonger') : mt('measuresTry');
  modal(h('div', { class: 'panel measures-sheet' },
    h('h3', {}, `📏 ${mt('measuresTitle')}`),
    table,
    line ? h('p', { class: 'ms-line' }, line) : null));
}

