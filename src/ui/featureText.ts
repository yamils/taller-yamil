import { getLang } from '../i18n';
import type { LStr } from '../core/types';

/**
 * Texts of the newer features (why it worked, the holiday season, playing in pairs), in the five
 * languages from the start. Same rules as the other tables: {x} placeholders, no ¡ ¿ outside
 * Spanish (tests/languages.test.ts and tests/portuguese.test.ts check it).
 */
export const FT = {
  // ---------------------------------------------------------------- back to a half-built machine
  clipMoment: { es: 'El momento clave', en: 'The big moment', pt: 'O momento decisivo', fr: 'Le moment décisif', it: 'Il momento decisivo' },
  videoCantRecord: { es: 'Este dispositivo no puede grabar videos. ¡Pero la postal sí se puede compartir!', en: 'This device can’t record videos. But you can still share the postcard!', pt: 'Este aparelho não consegue gravar vídeos. Mas o cartão-postal dá para compartilhar!', fr: 'Cet appareil ne peut pas enregistrer de vidéos. Mais tu peux partager la carte postale !', it: 'Questo dispositivo non può registrare video. Ma la cartolina si può condividere!' },
  clipMomentSub: { es: 'Vertical, 8 segundos, con zoom al final', en: 'Vertical, 8 seconds, zooming in at the end', pt: 'Vertical, 8 segundos, com zoom no final', fr: 'Vertical, 8 secondes, zoom à la fin', it: 'Verticale, 8 secondi, con zoom alla fine' },
  resumeBuild: { es: 'Seguí armando', en: 'Keep building', pt: 'Continue montando', fr: 'Continue ta machine', it: 'Continua a costruire' },
  // ---------------------------------------------------------------- "¿Por qué funcionó?"
  whyBtn: { es: '¿Por qué funcionó?', en: 'Why did it work?', pt: 'Por que funcionou?', fr: 'Pourquoi ça a marché ?', it: 'Perché ha funzionato?' },
  whyLegend: {
    es: 'Flecha rosa: hacia dónde va y qué tan rápido · Flecha azul: su peso',
    en: 'Pink arrow: where it goes and how fast · Blue arrow: its weight',
    pt: 'Seta rosa: para onde vai e com que rapidez · Seta azul: o peso',
    fr: 'Flèche rose : où ça va et à quelle vitesse · Flèche bleue : son poids',
    it: 'Freccia rosa: dove va e quanto veloce · Freccia blu: il suo peso',
  },
  whyStart: { es: '💡 La idea: {x}', en: '💡 The idea: {x}', pt: '💡 A ideia: {x}', fr: '💡 L’idée : {x}', it: '💡 L’idea: {x}' },
  whyGravity: {
    es: '⬇️ La gravedad tira todo hacia abajo: por eso las cosas caen y ruedan.',
    en: '⬇️ Gravity pulls everything down: that’s why things fall and roll.',
    pt: '⬇️ A gravidade puxa tudo para baixo: por isso as coisas caem e rolam.',
    fr: '⬇️ La gravité tire tout vers le bas : c’est pour ça que les choses tombent et roulent.',
    it: '⬇️ La gravità tira tutto verso il basso: per questo le cose cadono e rotolano.',
  },
  whyBoing: {
    es: '🌀 ¡Boing! El resorte se aplasta, guarda la energía del golpe y la devuelve hacia arriba.',
    en: '🌀 Boing! The spring squashes, stores the energy of the hit and gives it back upwards.',
    pt: '🌀 Boing! A mola se amassa, guarda a energia do impacto e devolve para cima.',
    fr: '🌀 Boing ! Le ressort s’écrase, garde l’énergie du choc et la renvoie vers le haut.',
    it: '🌀 Boing! La molla si schiaccia, conserva l’energia del colpo e la restituisce verso l’alto.',
  },
  whyHit: {
    es: '💥 Al chocar, una cosa le pasa su movimiento a la otra.',
    en: '💥 When they bump, one thing passes its motion on to the other.',
    pt: '💥 Quando batem, uma coisa passa o movimento para a outra.',
    fr: '💥 Quand ils se cognent, l’un donne son mouvement à l’autre.',
    it: '💥 Quando si scontrano, una cosa passa il suo movimento all’altra.',
  },
  whyLaunch: {
    es: '🚀 El cohete empuja gases hacia atrás… y eso lo empuja a él hacia adelante.',
    en: '🚀 The rocket pushes gas backwards… and that pushes it forwards.',
    pt: '🚀 O foguete empurra gases para trás… e isso empurra ele para frente.',
    fr: '🚀 La fusée pousse des gaz vers l’arrière… et ça la pousse vers l’avant.',
    it: '🚀 Il razzo spinge i gas all’indietro… e questo spinge lui in avanti.',
  },
  whyPop: {
    es: '🎈 ¡Pum! El cactus pinchó el globo y el aire salió de golpe.',
    en: '🎈 Pop! The cactus pricked the balloon and the air rushed out.',
    pt: '🎈 Pum! O cacto furou o balão e o ar saiu de uma vez.',
    fr: '🎈 Pan ! Le cactus a piqué le ballon et l’air est sorti d’un coup.',
    it: '🎈 Bum! Il cactus ha bucato il palloncino e l’aria è uscita tutta insieme.',
  },
  whyPress: {
    es: '🔘 El peso apretó el botón: el circuito se cerró y pasó la electricidad.',
    en: '🔘 The weight pressed the button: the circuit closed and electricity flowed.',
    pt: '🔘 O peso apertou o botão: o circuito fechou e a eletricidade passou.',
    fr: '🔘 Le poids a appuyé sur le bouton : le circuit s’est fermé et l’électricité est passée.',
    it: '🔘 Il peso ha premuto il pulsante: il circuito si è chiuso e l’elettricità è passata.',
  },
  whySwitch: {
    es: '⚡ ¡Se prendió! La electricidad llegó por los cables.',
    en: '⚡ It switched on! The electricity came through the cables.',
    pt: '⚡ Ligou! A eletricidade chegou pelos cabos.',
    fr: '⚡ Ça s’allume ! L’électricité est arrivée par les câbles.',
    it: '⚡ Si è acceso! L’elettricità è arrivata dai cavi.',
  },
  whySplash: {
    es: '💧 El agua empuja hacia arriba lo que entra: por eso frena, flota o se hunde despacio.',
    en: '💧 Water pushes up on whatever goes in: that’s why things slow down, float or sink slowly.',
    pt: '💧 A água empurra para cima o que entra: por isso freia, flutua ou afunda devagar.',
    fr: '💧 L’eau pousse vers le haut ce qui y entre : ça freine, ça flotte ou ça coule doucement.',
    it: '💧 L’acqua spinge verso l’alto ciò che ci entra: per questo frena, galleggia o affonda piano.',
  },
  whyDing: {
    es: '🔔 ¡Ding! El golpe hizo vibrar la campana, y esa vibración es el sonido.',
    en: '🔔 Ding! The hit made the bell vibrate, and that vibration is the sound.',
    pt: '🔔 Blém! O impacto fez o sino vibrar, e essa vibração é o som.',
    fr: '🔔 Ding ! Le choc a fait vibrer la cloche, et cette vibration, c’est le son.',
    it: '🔔 Din don! Il colpo ha fatto vibrare la campana, e quella vibrazione è il suono.',
  },
  whySnip: {
    es: '✂️ La tijera cortó la soga: ya nada lo sostiene, ¡y la gravedad hace el resto!',
    en: '✂️ The scissors cut the rope: nothing holds it now, and gravity does the rest!',
    pt: '✂️ A tesoura cortou a corda: nada segura mais, e a gravidade faz o resto!',
    fr: '✂️ Les ciseaux ont coupé la corde : plus rien ne le retient, et la gravité fait le reste !',
    it: '✂️ Le forbici hanno tagliato la corda: niente lo tiene più, e la gravità fa il resto!',
  },
  whyFill: {
    es: '💧 El agua cae por su peso y llena lo que encuentra abajo.',
    en: '💧 Water falls by its own weight and fills whatever is below.',
    pt: '💧 A água cai pelo próprio peso e enche o que encontra embaixo.',
    fr: '💧 L’eau tombe sous son propre poids et remplit ce qu’elle trouve en dessous.',
    it: '💧 L’acqua cade per il suo peso e riempie quello che trova sotto.',
  },
  whyBloom: {
    es: '🌷 La planta recibió agua… ¡y floreció!',
    en: '🌷 The plant got water… and it bloomed!',
    pt: '🌷 A planta recebeu água… e floresceu!',
    fr: '🌷 La plante a reçu de l’eau… et elle a fleuri !',
    it: '🌷 La pianta ha ricevuto l’acqua… ed è fiorita!',
  },
  whyConfetti: {
    es: '🎉 El cañón se disparó: algo le dio el empujón justo.',
    en: '🎉 The cannon fired: something gave it just the right push.',
    pt: '🎉 O canhão disparou: alguma coisa deu o empurrão certo.',
    fr: '🎉 Le canon a tiré : quelque chose lui a donné la bonne poussée.',
    it: '🎉 Il cannone ha sparato: qualcosa gli ha dato la spinta giusta.',
  },
  // ---------------------------------------------------------------- playing in pairs (src/ui/duo.ts)
  duoItem: { es: 'Jugar de a dos', en: 'Play in pairs', pt: 'Jogar em dupla', fr: 'Jouer à deux', it: 'Giocare in due' },
  duoBlue: { es: '🔵 Azul', en: '🔵 Blue', pt: '🔵 Azul', fr: '🔵 Bleu', it: '🔵 Blu' },
  duoOrange: { es: '🟠 Naranja', en: '🟠 Orange', pt: '🟠 Laranja', fr: '🟠 Orange', it: '🟠 Arancio' },
  duoHelp: {
    es: 'Dos en el mismo dispositivo: uno arma el invento y el otro adivina si va a funcionar antes de arrancar. Si funciona, suma quien armó; si adivina, suma quien predijo. ¡Y después cambian!',
    en: 'Two on the same device: one builds the invention and the other guesses whether it will work before it starts. If it works, the builder scores; if the guess is right, the guesser scores. Then you swap!',
    pt: 'Duas pessoas no mesmo aparelho: uma monta a invenção e a outra adivinha se vai funcionar antes de começar. Se funcionar, ponto para quem montou; se acertar, ponto para quem adivinhou. Depois vocês trocam!',
    fr: 'À deux sur le même appareil : l’un construit l’invention et l’autre devine si elle va marcher avant de lancer. Si ça marche, celui qui a construit marque ; si c’est bien deviné, celui qui a deviné marque. Puis on échange !',
    it: 'In due sullo stesso dispositivo: uno costruisce l’invenzione e l’altro indovina se funzionerà prima di partire. Se funziona, segna chi ha costruito; se indovina, segna chi ha indovinato. Poi vi scambiate!',
  },
  duoStart: { es: '¡Empezar de a dos!', en: 'Start playing in pairs!', pt: 'Começar em dupla!', fr: 'On joue à deux !', it: 'Si gioca in due!' },
  duoStop: { es: 'Volver a jugar solo', en: 'Back to playing alone', pt: 'Voltar a jogar sozinho', fr: 'Revenir au jeu en solo', it: 'Tornare a giocare da soli' },
  duoScore: { es: 'Puntos de a dos', en: 'Pair points', pt: 'Pontos em dupla', fr: 'Points à deux', it: 'Punti in due' },
  duoBuilds: { es: 'Arma {who}', en: '{who} builds', pt: '{who} monta', fr: '{who} construit', it: 'Costruisce {who}' },
  duoAsk: { es: '{who}, ¿va a funcionar?', en: '{who}, will it work?', pt: '{who}, vai funcionar?', fr: '{who}, ça va marcher ?', it: '{who}, funzionerà?' },
  duoAskSub: { es: 'Decidilo antes de que arranque: si acertás, sumás un punto.', en: 'Decide before it starts: guess right and you score a point.', pt: 'Decida antes de começar: se acertar, ganha um ponto.', fr: 'Décide avant le départ : si tu devines juste, tu marques un point.', it: 'Decidi prima che parta: se indovini, guadagni un punto.' },
  duoBuildPoint: { es: '{who} +1: ¡el invento funcionó!', en: '{who} +1: the invention worked!', pt: '{who} +1: a invenção funcionou!', fr: '{who} +1 : l’invention a marché !', it: '{who} +1: l’invenzione ha funzionato!' },
  duoGuessPoint: { es: '{who} +1: ¡adivinó!', en: '{who} +1: good guess!', pt: '{who} +1: acertou!', fr: '{who} +1 : bien deviné !', it: '{who} +1: indovinato!' },
  duoSwap: { es: '¡Cambio! Ahora arma {who}.', en: 'Swap! Now {who} builds.', pt: 'Troca! Agora {who} monta.', fr: 'On échange ! Maintenant, {who} construit.', it: 'Cambio! Ora costruisce {who}.' },
  // ---------------------------------------------------------------- the holiday season (src/season.ts)
  holidayTag: { es: 'Fiestas', en: 'Holidays', pt: 'Festas', fr: 'Fêtes', it: 'Feste' },
  holidayTitle: { es: 'Fiestas en el taller', en: 'Holidays at the workshop', pt: 'Festas na oficina', fr: 'Les fêtes à l’atelier', it: 'Feste in bottega' },
  holidayTopic: { es: 'Regalos, luces y trineo · hasta el 6 de enero', en: 'Presents, lights and a sled · until January 6', pt: 'Presentes, luzes e trenó · até 6 de janeiro', fr: 'Cadeaux, lumières et luge · jusqu’au 6 janvier', it: 'Regali, luci e slitta · fino al 6 gennaio' },
  holidayText: {
    es: 'Tres inventos de fiesta que están solo hasta el 6 de enero. ¡Y Chispa ya se puso el gorro!',
    en: 'Three holiday inventions, here only until January 6. And Chispa already put on her hat!',
    pt: 'Três invenções de festa que ficam só até 6 de janeiro. E a Faísca já colocou o gorro!',
    fr: 'Trois inventions de fête, ici seulement jusqu’au 6 janvier. Et Étincelle a déjà mis son bonnet !',
    it: 'Tre invenzioni di festa, solo fino al 6 gennaio. E Scintilla si è già messa il cappello!',
  },
  // ---------------------------------------------------------------- win before sharing, your invention and Chispa's, community levels
  winFirstDone: { es: '🔗 ¡Ya lo podés compartir!', en: '🔗 Now you can share it!', pt: '🔗 Agora você pode compartilhar!', fr: '🔗 Maintenant tu peux le partager !', it: '🔗 Ora puoi condividerlo!' },
  measuresBtn: { es: 'Tu invento y el de Chispa', en: 'Your invention and Chispa’s', pt: 'Sua invenção e a da Faísca', fr: 'Ton invention et celle d’Étincelle', it: 'La tua invenzione e quella di Scintilla' },
  communityTitle: { es: 'Inventos de la comunidad', en: 'Community inventions', pt: 'Invenções da comunidade', fr: 'Inventions de la communauté', it: 'Invenzioni della comunità' },
  communityName: { es: 'Niveles de otras familias', en: 'Levels from other families', pt: 'Fases de outras famílias', fr: 'Des niveaux d’autres familles', it: 'Livelli di altre famiglie' },
  communityTopic: { es: 'Los eligió Yamil, uno por uno', en: 'Hand-picked by Yamil', pt: 'Escolhidas pelo Yamil, uma por uma', fr: 'Choisis un par un par Yamil', it: 'Scelti da Yamil, uno per uno' },
  whyWin: { es: '✨ ¡Por eso funcionó! {x}', en: '✨ That’s why it worked! {x}', pt: '✨ Por isso funcionou! {x}', fr: '✨ Voilà pourquoi ça a marché ! {x}', it: '✨ Ecco perché ha funzionato! {x}' },
} satisfies Record<string, LStr>;

export type FtKey = keyof typeof FT;
/** a feature text in the player's language (Spanish if missing), with {x} style values filled in */
export const ft = (k: FtKey, vars?: Record<string, string | number>) => {
  const e: LStr = FT[k];
  let s = e[getLang()] ?? e.es;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
};
