import { getLang } from '../i18n';
import type { LStr } from '../core/types';

/**
 * Texts of the parts that load later (the game screen, the level editor, the win screen's
 * "Tu invento y el de Chispa"), kept out of the first download. Five languages from the start,
 * {x} placeholders, no ¡ ¿ outside Spanish (tests/texts.test.ts checks it).
 */
export const MT = {
  winFirstTitle: { es: '¡Primero ganalo vos!', en: 'Win it yourself first!', pt: 'Primeiro vença você!', fr: 'Réussis-le d’abord toi-même !', it: 'Prima vincilo tu!' },
  winFirstText: {
    es: 'Así nos aseguramos de que se puede resolver. Probalo y, cuando funcione, lo compartís.',
    en: 'That way we know it can be solved. Test it and, once it works, share it.',
    pt: 'Assim a gente sabe que dá para resolver. Teste e, quando funcionar, compartilhe.',
    fr: 'Comme ça, on sait qu’il est possible de le réussir. Teste-le et, quand ça marche, partage-le.',
    it: 'Così sappiamo che si può risolvere. Provalo e, quando funziona, condividilo.',
  },
  measuresTitle: { es: 'Tu invento y el de Chispa', en: 'Your invention and Chispa’s', pt: 'Sua invenção e a da Faísca', fr: 'Ton invention et celle d’Étincelle', it: 'La tua invenzione e quella di Scintilla' },
  measuresYou: { es: 'Vos', en: 'You', pt: 'Você', fr: 'Toi', it: 'Tu' },
  measuresChispa: { es: 'Chispa', en: 'Chispa', pt: 'Faísca', fr: 'Étincelle', it: 'Scintilla' },
  measuresBest: { es: 'Tu mejor', en: 'Your best', pt: 'Seu melhor', fr: 'Ton record', it: 'Il tuo record' },
  measuresParts: { es: 'Piezas', en: 'Parts', pt: 'Peças', fr: 'Pièces', it: 'Pezzi' },
  measuresTime: { es: 'Tiempo', en: 'Time', pt: 'Tempo', fr: 'Temps', it: 'Tempo' },
  measuresChain: { es: 'Cadena', en: 'Chain', pt: 'Corrente', fr: 'Chaîne', it: 'Catena' },
  measuresFewer: { es: '🏅 ¡Usaste menos piezas que Chispa!', en: '🏅 You used fewer parts than Chispa!', pt: '🏅 Você usou menos peças que a Faísca!', fr: '🏅 Tu as utilisé moins de pièces qu’Étincelle !', it: '🏅 Hai usato meno pezzi di Scintilla!' },
  measuresFaster: { es: '⚡ ¡Tu invento es más rápido que el de Chispa!', en: '⚡ Your invention is faster than Chispa’s!', pt: '⚡ Sua invenção é mais rápida que a da Faísca!', fr: '⚡ Ton invention est plus rapide que celle d’Étincelle !', it: '⚡ La tua invenzione è più veloce di quella di Scintilla!' },
  measuresLonger: { es: '⛓️ ¡Tu reacción en cadena es más larga que la de Chispa!', en: '⛓️ Your chain reaction is longer than Chispa’s!', pt: '⛓️ Sua reação em cadeia é mais longa que a da Faísca!', fr: '⛓️ Ta réaction en chaîne est plus longue que celle d’Étincelle !', it: '⛓️ La tua reazione a catena è più lunga di quella di Scintilla!' },
  measuresTry: { es: '¿Lo hacés con menos piezas o más rápido? Jugalo de nuevo cuando quieras.', en: 'Can you do it with fewer parts or faster? Play it again whenever you like.', pt: 'Consegue com menos peças ou mais rápido? Jogue de novo quando quiser.', fr: 'Tu peux le faire avec moins de pièces ou plus vite ? Rejoue quand tu veux.', it: 'Ci riesci con meno pezzi o più in fretta? Rigiocalo quando vuoi.' },
  measureTools: { es: 'Herramientas para medir', en: 'Measuring tools', pt: 'Ferramentas de medir', fr: 'Outils de mesure', it: 'Strumenti di misura' },
  measureRuler: { es: 'Regla: arrastrá sobre el tablero para medir', en: 'Ruler: drag on the board to measure', pt: 'Régua: arraste no tabuleiro para medir', fr: 'Règle : fais glisser sur le plateau pour mesurer', it: 'Righello: trascina sul tavolo per misurare' },
  measureClock: { es: 'Cronómetro: arranca con el invento; tocalo para pararlo', en: 'Stopwatch: starts with the invention; tap it to stop it', pt: 'Cronômetro: começa com a invenção; toque para parar', fr: 'Chronomètre : il démarre avec l’invention ; touche-le pour l’arrêter', it: 'Cronometro: parte con l’invenzione; toccalo per fermarlo' },
  measureSpeed: { es: 'Velocímetro: la velocidad de lo que se mueve', en: 'Speedometer: how fast things move', pt: 'Velocímetro: a velocidade do que se move', fr: 'Compteur de vitesse : la vitesse de ce qui bouge', it: 'Tachimetro: la velocità di ciò che si muove' },
  keysTip: {
    es: '⌨️ Movela con las flechas, girala con Q y E, y soltala con Enter. Con [ y ] pasás de una pieza a otra.',
    en: '⌨️ Move it with the arrows, turn it with Q and E, and let go with Enter. [ and ] go from one part to another.',
    pt: '⌨️ Mova com as setas, gire com Q e E e solte com Enter. Com [ e ] você passa de uma peça para outra.',
    fr: '⌨️ Déplace-la avec les flèches, tourne-la avec Q et E, et lâche-la avec Entrée. Avec [ et ] tu passes d’une pièce à l’autre.',
    it: '⌨️ Spostalo con le frecce, giralo con Q ed E e lascialo con Invio. Con [ e ] passi da un pezzo all’altro.',
  },
  keysNothing: { es: 'Todavía no pusiste piezas: elegí una de la caja.', en: 'You haven’t placed any parts yet: pick one from the box.', pt: 'Você ainda não colocou peças: escolha uma da caixa.', fr: 'Tu n’as pas encore posé de pièces : choisis-en une dans la boîte.', it: 'Non hai ancora messo pezzi: scegline uno dalla scatola.' },
} satisfies Record<string, LStr>;

export type MtKey = keyof typeof MT;
/** a text in the player's language (Spanish if missing), with {x} style values filled in */
export const mt = (k: MtKey, vars?: Record<string, string | number>) => {
  const e: LStr = MT[k];
  let s = e[getLang()] ?? e.es;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
};
