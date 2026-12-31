import { getLang, T, type Key } from './i18n';
import { playerName, isAdult, isExpert, store } from './storage';

/**
 * Chispa's voice. Lines have several variants so the mascot doesn't repeat
 * itself (repetition makes kids tune out), and use the player's name when known.
 * {n} = name (or a friendly fallback), {n,} = ", name" or nothing.
 */
type Lines = { es: string[]; en: string[]; pt?: string[]; fr?: string[]; it?: string[] };

export const LINES = {
  hello: {
    es: ['¡Hola, {inv} {n}! ¿Armamos algún invento loco hoy?', '¡Volviste, {n}! El taller te estaba esperando.', '¡{n}! Tengo un montón de inventos para probar.'],
    en: ['Hi, {n}! Shall we build a wacky invention today?', 'You’re back, {n}! The workshop missed you.', '{n}! I’ve got loads of inventions to try.'],
    pt: ['Oi, {inv} {n}! Vamos montar uma invenção maluca hoje?', 'Você voltou, {n}! A oficina estava esperando por você.', '{n}! Tenho um montão de invenções para testar.'],
    fr: ['Salut, {inv} {n} ! On construit une invention farfelue aujourd’hui ?', 'Te revoilà, {n} ! L’atelier t’attendait.', '{n} ! J’ai plein d’inventions à essayer.'],
    it: ['Ciao, {inv} {n}! Costruiamo un’invenzione pazza oggi?', 'Eccoti di nuovo, {n}! La bottega ti stava aspettando.', '{n}! Ho un sacco di invenzioni da provare.'],
  },
  briefGo: {
    es: ['¡A inventar!', '¡Vamos!', '¡Manos a la obra!'],
    en: ['Let’s invent!', 'Let’s go!', 'Let’s build!'],
    pt: ['Bora inventar!', 'Vamos lá!', 'Mãos à obra!'],
    fr: ['On invente !', 'C’est parti !', 'Au boulot !'],
    it: ['Inventiamo!', 'Via!', 'Al lavoro!'],
  },
  notYet: {
    es: ['Casi{n,}. Mirá qué pasó y cambiá una sola cosa.', 'Los inventores se equivocan un montón. ¿Qué probamos ahora{n,}?', 'Interesante… no salió, pero aprendimos algo. ¿Movemos una pieza?', 'Probá con la cámara lenta para ver bien qué pasa{n,}.'],
    en: ['Close{n,}. Look at what happened and change just one thing.', 'Inventors get things wrong all the time. What shall we try next{n,}?', 'Interesting… it didn’t work, but we learned something. Shall we move a part?', 'Try slow motion to see exactly what happens{n,}.'],
    pt: ['Quase{n,}. Veja o que aconteceu e mude uma coisa só.', 'Os inventores erram um montão. O que vamos tentar agora{n,}?', 'Interessante… não deu certo, mas aprendemos alguma coisa. Vamos mexer uma peça?', 'Experimente a câmera lenta para ver direitinho o que acontece{n,}.'],
    fr: ['Presque{n,}. Regarde ce qui s’est passé et change une seule chose.', 'Les inventeurs se trompent tout le temps. On essaie quoi maintenant{n,} ?', 'Intéressant… ça n’a pas marché, mais on a appris quelque chose. On déplace une pièce ?', 'Essaie le ralenti pour bien voir ce qui se passe{n,}.'],
    it: ['Quasi{n,}. Guarda cosa è successo e cambia una cosa sola.', 'Gli inventori sbagliano un sacco di volte. Cosa proviamo adesso{n,}?', 'Interessante… non è andata, ma abbiamo imparato qualcosa. Spostiamo un pezzo?', 'Prova il rallentatore per vedere bene cosa succede{n,}.'],
  },
  // the run failed and the player hadn't placed any part yet: the box of parts is where to start
  noPart: {
    es: ['¡Falta tu pieza{n,}! Arrastrá una de la caja al tablero 👈', '¡Primero poné una pieza{n,}! Agarrala de la caja 👈'],
    en: ['Your part is missing{n,}! Drag one from the box onto the board 👈', 'Put a part in first{n,}! Grab it from the box 👈'],
    pt: ['Falta a sua peça{n,}! Arraste uma da caixa para o tabuleiro 👈', 'Primeiro coloque uma peça{n,}! Pegue na caixa 👈'],
    fr: ['Il manque ta pièce{n,} ! Fais-en glisser une de la boîte vers le plateau 👈', 'Pose d’abord une pièce{n,} ! Prends-la dans la boîte 👈'],
    it: ['Manca il tuo pezzo{n,}! Trascinane uno dalla scatola al tavolo 👈', 'Prima metti un pezzo{n,}! Prendilo dalla scatola 👈'],
  },
  // the run failed but something got really close to a goal (see core/learn.ts): where it passed, not the answer
  nearMiss: {
    es: ['¡Uy, estuvo cerquita! Pasó por acá 👀', '¡Casi, casi{n,}! Mirá por dónde pasó 👀', '¡Faltó un poquito nomás! Fijate por dónde pasó 👀', '¡Cerquísima{n,}! Un cambio chiquito y capaz que sale 👀'],
    en: ['Ooh, so close! It went right here 👀', 'Almost, almost{n,}! Look where it went 👀', 'Just a tiny bit short! See where it went 👀', 'So close{n,}! A small change and it might work 👀'],
    pt: ['Opa, foi por pouquinho! Passou por aqui 👀', 'Quase, quase{n,}! Veja por onde passou 👀', 'Faltou só um tiquinho! Repare por onde passou 👀', 'Pertinho demais{n,}! Uma mudancinha e pode dar certo 👀'],
    fr: ['Oh, c’était tout près ! C’est passé par ici 👀', 'Presque, presque{n,} ! Regarde par où c’est passé 👀', 'Il manquait un tout petit peu ! Regarde par où c’est passé 👀', 'Tout près{n,} ! Un petit changement et ça peut marcher 👀'],
    it: ['Uh, c’era quasi! È passato di qui 👀', 'Quasi, quasi{n,}! Guarda dove è passato 👀', 'È mancato pochissimo! Guarda da dove è passato 👀', 'Vicinissimo{n,}! Un piccolo cambiamento e magari funziona 👀'],
  },
  nearMissCount: {
    es: ['¡Casi{n,}! Salieron {a} de {b}. Mirá dónde se frenó 👀', '¡Uy, faltó poquito! {a} de {b}. Fijate acá 👀'],
    en: ['Almost{n,}! {a} out of {b}. Look where it stopped 👀', 'Ooh, so close! {a} out of {b}. Check here 👀'],
    pt: ['Quase{n,}! Foram {a} de {b}. Veja onde parou 👀', 'Opa, faltou pouquinho! {a} de {b}. Repare aqui 👀'],
    fr: ['Presque{n,} ! {a} sur {b}. Regarde où ça s’est arrêté 👀', 'Oh, il manquait un petit peu ! {a} sur {b}. Regarde ici 👀'],
    it: ['Quasi{n,}! {a} su {b}. Guarda dove si è fermato 👀', 'Uh, è mancato poco! {a} su {b}. Guarda qui 👀'],
  },
  // "¿Va a funcionar?": the player guessed right
  predictRight: {
    es: ['¡Lo predijiste! Así piensan los científicos 🔬', '¡Buen ojo{n,}! Adivinaste lo que iba a pasar.', '¡Predicción correcta! Pensar antes de probar es de {inv} 🧠'],
    en: ['You predicted it! That’s how scientists think 🔬', 'Good eye{n,}! You guessed what would happen.', 'Right prediction! Thinking before trying is what inventors do 🧠'],
    pt: ['Você previu! É assim que os cientistas pensam 🔬', 'Olho bom{n,}! Você adivinhou o que ia acontecer.', 'Previsão certa! Pensar antes de testar é coisa de {inv} 🧠'],
    fr: ['Tu l’avais prédit ! C’est comme ça que pensent les scientifiques 🔬', 'Bien vu{n,} ! Tu as deviné ce qui allait se passer.', 'Bonne prédiction ! Réfléchir avant d’essayer, c’est un truc d’{inv} 🧠'],
    it: ['L’avevi previsto! È così che pensano gli scienziati 🔬', 'Buon occhio{n,}! Hai indovinato cosa sarebbe successo.', 'Previsione giusta! Pensare prima di provare è da {inv} 🧠'],
  },
  predictWrong: {
    es: ['¡Uh, no era lo que pensabas! Eso también enseña: ¿qué te sorprendió?', 'La máquina te sorprendió{n,}. ¡Las sorpresas son pistas!'],
    en: ['Huh, not what you expected! That teaches us too: what surprised you?', 'The machine surprised you{n,}. Surprises are clues!'],
    pt: ['Ué, não era o que você pensava! Isso também ensina: o que surpreendeu você?', 'A máquina surpreendeu você{n,}. Surpresas são dicas!'],
    fr: ['Oh, ce n’est pas ce que tu pensais ! Ça aussi, ça apprend des choses : qu’est-ce qui était surprenant ?', 'La machine t’a fait une surprise{n,}. Les surprises, ce sont des indices !'],
    it: ['Uh, non era quello che pensavi! Anche questo insegna: qual è stata la sorpresa?', 'La macchina ti ha fatto una sorpresa{n,}. Le sorprese sono indizi!'],
  },
  win: {
    es: ['¡Lo lograste, {n}!', '¡Genial, {n}!', '¡Qué invento, {n}!', '¡Funcionó, {n}!'],
    en: ['You did it, {n}!', 'Brilliant, {n}!', 'What an invention, {n}!', 'It worked, {n}!'],
    pt: ['Você conseguiu, {n}!', 'Genial, {n}!', 'Que invenção, {n}!', 'Funcionou, {n}!'],
    fr: ['Tu as réussi, {n} !', 'Génial, {n} !', 'Quelle invention, {n} !', 'Ça marche, {n} !'],
    it: ['Ce l’hai fatta, {n}!', 'Geniale, {n}!', 'Che invenzione, {n}!', 'Funziona, {n}!'],
  },
  winFast: {
    es: ['¡Al primer intento! ¡Qué {inv}!', '¡De una! Eso es pensar como {inv}.'],
    en: ['First try! You’re a genius.', 'Nailed it! That’s inventor thinking.'],
    pt: ['Na primeira tentativa! Que {inv}!', 'De primeira! Isso é pensar como {inv}.'],
    fr: ['Du premier coup ! Chapeau, {inv} !', 'Direct ! Ça, c’est penser en {inv}.'],
    it: ['Al primo tentativo! Che {inv}!', 'Al primo colpo! Questo è pensare da {inv}.'],
  },
  winPersist: {
    es: ['¡No te rendiste y salió! Eso hacen los buenos inventores.', '¡Tantos intentos y lo lograste! La paciencia es un superpoder.'],
    en: ['You didn’t give up and it worked! That’s what scientists do.', 'So many tries and you made it! Patience is a superpower.'],
    pt: ['Você não desistiu e deu certo! É isso que os bons inventores fazem.', 'Tantas tentativas e você conseguiu! A paciência é um superpoder.'],
    fr: ['Tu n’as pas abandonné et ça a marché ! C’est ce que font les bons inventeurs.', 'Tant d’essais, et tu as réussi ! La patience, c’est un super-pouvoir.'],
    it: ['Non hai mollato e ha funzionato! È questo che fanno i bravi inventori.', 'Quanti tentativi, e ce l’hai fatta! La pazienza è un superpotere.'],
  },
  offerHint: {
    es: ['¿Querés que te dé una pista{n,}? Tocá la lamparita 💡', 'Si te trabaste{n,}, pedime una pista con la lamparita 💡. No te digo la respuesta, ¡pero te ayudo a pensar!'],
    en: ['Want me to give you a clue{n,}? Tap the light bulb 💡', 'If you’re stuck{n,}, ask me for a clue with the light bulb 💡. I won’t tell you the answer, but I’ll help you think!'],
    pt: ['Quer que eu dê uma dica{n,}? Toque na lâmpada 💡', 'Se você empacou{n,}, peça uma dica na lâmpada 💡. Eu não conto a resposta, mas ajudo você a pensar!'],
    fr: ['Tu veux un indice{n,} ? Touche l’ampoule 💡', 'Si tu bloques{n,}, demande-moi un indice avec l’ampoule 💡. Je ne te donne pas la réponse, mais je t’aide à réfléchir !'],
    it: ['Vuoi un indizio{n,}? Tocca la lampadina 💡', 'Se non sai come andare avanti{n,}, chiedimi un indizio con la lampadina 💡. Non ti dico la risposta, ma ti aiuto a pensare!'],
  },
  ghostHint: {
    es: ['Mirá: una pieza podría ir más o menos ahí 👻', 'Te muestro una pista: ¡fijate la pieza fantasma!'],
    en: ['Look: a part could go roughly there 👻', 'Here’s a clue: check out the ghost part!'],
    pt: ['Olha: uma peça poderia ficar mais ou menos ali 👻', 'Vou mostrar uma dica: repare na peça fantasma!'],
    fr: ['Regarde : une pièce pourrait aller à peu près là 👻', 'Je te montre un indice : regarde la pièce fantôme !'],
    it: ['Guarda: un pezzo potrebbe andare più o meno lì 👻', 'Ti mostro un indizio: guarda il pezzo fantasma!'],
  },
  worldDone: {
    es: ['¡Terminaste el mundo, {n}! Se abrió uno nuevo.'],
    en: ['You finished the world, {n}! A new one has opened.'],
    pt: ['Você terminou o mundo, {n}! Um novo mundo se abriu.'],
    fr: ['Tu as fini le monde, {n} ! Un nouveau monde s’est ouvert.'],
    it: ['Hai finito il mondo, {n}! Se n’è aperto uno nuovo.'],
  },
  // the title screen host: a line chosen from where the player is ({k}, {piece}, {item}, {home}, {world})
  hostTutorial: {
    es: ['¡Hola{n,}! Soy Chispa. ¿Arrancamos con el tutorial? Es cortito.', 'Te enseño a inventar en un ratito{n,}. ¡Tocá el botón grande!'],
    en: ['Hi{n,}! I’m Spark. Shall we start with the tutorial? It’s short.', 'I’ll teach you to invent in no time{n,}. Tap the big button!'],
    pt: ['Oi{n,}! Eu sou a Faísca. Vamos começar pelo tutorial? É rapidinho.', 'Eu ensino você a inventar num instante{n,}. Toque no botão grande!'],
    fr: ['Salut{n,} ! Moi, c’est Étincelle. On commence par le tutoriel ? Il est tout court.', 'Je t’apprends à inventer en un rien de temps{n,}. Touche le gros bouton !'],
    it: ['Ciao{n,}! Sono Scintilla. Cominciamo con il tutorial? È cortissimo.', 'Ti insegno a inventare in un attimo{n,}. Tocca il pulsante grande!'],
  },
  hostPieceOne: {
    es: ['¡Te falta 1 nivel para {piece}!', '¡Un nivel más y encontramos {piece}{n,}!'],
    en: ['Just 1 level left to find {piece}!', 'One more level and we find {piece}{n,}!'],
    pt: ['Falta 1 fase para {piece}!', 'Mais uma fase e a gente encontra {piece}{n,}!'],
    fr: ['Plus qu’un niveau pour trouver {piece} !', 'Encore un niveau et on trouve {piece}{n,} !'],
    it: ['Manca 1 livello per trovare {piece}!', 'Ancora un livello e troviamo {piece}{n,}!'],
  },
  hostPieceMany: {
    es: ['¡Te faltan {k} niveles para {piece}!', '{k} niveles más y encontramos {piece}{n,}.'],
    en: ['{k} levels left to find {piece}!', '{k} more levels and we find {piece}{n,}.'],
    pt: ['Faltam {k} fases para {piece}!', 'Mais {k} fases e a gente encontra {piece}{n,}.'],
    fr: ['Encore {k} niveaux pour trouver {piece} !', 'Encore {k} niveaux et on trouve {piece}{n,}.'],
    it: ['Mancano {k} livelli per trovare {piece}!', 'Ancora {k} livelli e troviamo {piece}{n,}.'],
  },
  hostWorldOne: {
    es: ['¡Te falta 1 nivel para terminar {world}!'],
    en: ['Just 1 level left to finish {world}!'],
    pt: ['Falta 1 fase para terminar {world}!'],
    fr: ['Plus qu’un niveau pour finir {world} !'],
    it: ['Manca 1 livello per finire {world}!'],
  },
  hostWorldMany: {
    es: ['¡Te faltan {k} niveles para terminar {world}!'],
    en: ['{k} levels left to finish {world}!'],
    pt: ['Faltam {k} fases para terminar {world}!'],
    fr: ['Encore {k} niveaux pour finir {world} !'],
    it: ['Mancano {k} livelli per finire {world}!'],
  },
  hostNotebookOne: {
    es: ['¡Hay algo nuevo en tu Cuaderno{n,}! ¿Lo miramos?'],
    en: ['There’s something new in your Notebook{n,}! Shall we look?'],
    pt: ['Tem uma novidade no seu Caderno{n,}! Vamos ver?'],
    fr: ['Il y a du nouveau dans ton Carnet{n,} ! On regarde ?'],
    it: ['C’è qualcosa di nuovo nel tuo Quaderno{n,}! Diamo un’occhiata?'],
  },
  hostNotebookMany: {
    es: ['¡Hay {k} cosas nuevas en tu Cuaderno{n,}! ¿Las miramos?'],
    en: ['There are {k} new things in your Notebook{n,}! Shall we look?'],
    pt: ['Tem {k} novidades no seu Caderno{n,}! Vamos ver?'],
    fr: ['Il y a {k} nouveautés dans ton Carnet{n,} ! On regarde ?'],
    it: ['Ci sono {k} novità nel tuo Quaderno{n,}! Diamo un’occhiata?'],
  },
  hostShop: {
    es: ['¡Ya te alcanzan las estrellas para «{item}»! Está en la Tienda.', '¡Juntaste estrellas para «{item}»{n,}! Pasá por la Tienda.'],
    en: ['You have enough stars for “{item}”! It’s in the Shop.', 'You saved up stars for “{item}”{n,}! Visit the Shop.'],
    pt: ['Você já tem estrelas para “{item}”! Está na Loja.', 'Você juntou estrelas para “{item}”{n,}! Passe na Loja.'],
    fr: ['Tu as assez d’étoiles pour « {item} » ! C’est dans la Boutique.', 'Tu as réuni assez d’étoiles pour « {item} »{n,} ! Passe à la Boutique.'],
    it: ['Hai abbastanza stelle per “{item}”! È nel Negozio.', 'Hai raccolto abbastanza stelle per “{item}”{n,}! Passa dal Negozio.'],
  },
  hostHome: {
    es: ['¿Probamos algo en casa? {home}', 'Experimento para casa: {home}'],
    en: ['Shall we try something at home? {home}', 'Home experiment: {home}'],
    pt: ['Vamos testar algo em casa? {home}', 'Experimento para fazer em casa: {home}'],
    fr: ['On essaie quelque chose à la maison ? {home}', 'Expérience à faire à la maison : {home}'],
    it: ['Proviamo qualcosa a casa? {home}', 'Esperimento da fare a casa: {home}'],
  },
  hostHomeShort: {
    es: ['Tengo un experimento de «{home}» para hacer en casa. ¡Está en el Cuaderno!'],
    en: ['I have a “{home}” experiment to try at home. It’s in the Notebook!'],
    pt: ['Tenho um experimento de “{home}” para fazer em casa. Está no Caderno!'],
    fr: ['J’ai une expérience sur « {home} » à faire à la maison. Elle est dans le Carnet !'],
    it: ['Ho un esperimento su “{home}” da fare a casa. È nel Quaderno!'],
  },
  hostAllDone: {
    es: ['¡Terminaste todos los niveles, {inv} {n}! Ahora inventá lo que quieras en el Taller libre.', '¡Sos {inv} de verdad{n,}! ¿Buscamos más estrellas en los mundos?'],
    en: ['You finished every level, {n}! Now invent anything you like in the Free workshop.', 'You’re a real inventor{n,}! Shall we hunt for more stars?'],
    pt: ['Você terminou todas as fases, {inv} {n}! Agora invente o que quiser na Oficina livre.', 'Você é {inv} de verdade{n,}! Vamos buscar mais estrelas nos mundos?'],
    fr: ['Tu as fini tous les niveaux, {inv} {n} ! Maintenant, invente tout ce que tu veux dans l’Atelier libre.', 'Tu es {inv} pour de vrai{n,} ! On cherche encore des étoiles dans les mondes ?'],
    it: ['Hai finito tutti i livelli, {inv} {n}! Ora inventa quello che vuoi nella Bottega libera.', 'Sei {inv} davvero{n,}! Cerchiamo altre stelle nei mondi?'],
  },
  hostDizzy: {
    es: ['¡Uyuyuy, me mareo! Todo da vueltas...', '¡Bip... bup... bip! ¡Demasiadas cosquillas!'],
    en: ['Whoa, I’m dizzy! Everything’s spinning...', 'Beep... boop... beep! Too many tickles!'],
    pt: ['Uiuiui, fiquei tonta! Tudo está girando...', 'Bip... bup... bip! Cócegas demais!'],
    fr: ['Ouh là là, j’ai le tournis ! Tout tourne...', 'Bip... boup... bip ! Trop de chatouilles !'],
    it: ['Ahiahiai, mi gira la testa! Tutto gira...', 'Bip... bup... bip! Troppo solletico!'],
  },
  hostSleep: {
    es: ['Zzz... soñando con inventos... zzz'],
    en: ['Zzz... dreaming of inventions... zzz'],
    pt: ['Zzz... sonhando com invenções... zzz'],
    fr: ['Zzz... je rêve d’inventions... zzz'],
    it: ['Zzz... sogno invenzioni... zzz'],
  },
  hostWake: {
    es: ['¡Ah! ¡Me quedé dormida! Soñé con una máquina gigante. ¿La armamos{n,}?', '¡Uy, me dormí! ¿Seguimos inventando{n,}?'],
    en: ['Oh! I fell asleep! I dreamt of a giant machine. Shall we build it{n,}?', 'Oops, I dozed off! Shall we keep inventing{n,}?'],
    pt: ['Ah! Eu peguei no sono! Sonhei com uma máquina gigante. Vamos montar{n,}?', 'Opa, cochilei! Vamos continuar inventando{n,}?'],
    fr: ['Oh ! Je me suis endormie ! J’ai rêvé d’une machine géante. On la construit{n,} ?', 'Oups, je me suis assoupie ! On continue d’inventer{n,} ?'],
    it: ['Oh! Mi sono addormentata! Ho sognato una macchina gigante. La costruiamo{n,}?', 'Ops, mi sono appisolata! Continuiamo a inventare{n,}?'],
  },
  hostTap: {
    es: ['¡Ji ji, me hacés cosquillas!', '¡Bip bup! Listo para inventar.', '¿Viste la máquina de atrás? ¡Tocala y arranca!', '¡Chispas! ¿Qué inventamos hoy{n,}?'],
    en: ['Hee hee, that tickles!', 'Beep boop! Ready to invent.', 'See the machine behind me? Tap it and it starts!', 'Sparks! What shall we invent today{n,}?'],
    pt: ['Hi hi, que cócegas!', 'Bip bup! Pronta para inventar.', 'Viu a máquina aqui atrás? Toque nela e ela começa!', 'Faíscas! O que vamos inventar hoje{n,}?'],
    fr: ['Hi hi, ça chatouille !', 'Bip boup ! Prête à inventer.', 'Tu vois la machine derrière moi ? Touche-la et elle démarre !', 'Mille étincelles ! Qu’est-ce qu’on invente aujourd’hui{n,} ?'],
    it: ['Ih ih, mi fai il solletico!', 'Bip bup! Pronta a inventare.', 'Hai visto la macchina qui dietro? Toccala e parte!', 'Scintille! Cosa inventiamo oggi{n,}?'],
  },
} satisfies Record<string, Lines>;

export type LineKey = keyof typeof LINES;
const lastPick = new Map<string, number>();

/** Grown-up profiles hear calmer versions of the lines they meet most (fewer exclamations, no
 *  "inventor" pep talk). They live with the interface texts (src/lang/*.ts), variants separated by |,
 *  so each language's file carries its own and only Spanish ships in the first download. */
export const ADULT_LINES: Partial<Record<LineKey, Key>> = {
  hello: 'adL_hello', briefGo: 'adL_briefGo', notYet: 'adL_notYet', noPart: 'adL_noPart', nearMiss: 'adL_nearMiss',
  nearMissCount: 'adL_nearMissCount', predictRight: 'adL_predictRight', predictWrong: 'adL_predictWrong', win: 'adL_win',
  winFast: 'adL_winFast', winPersist: 'adL_winPersist', hostTutorial: 'adL_hostTutorial', hostAllDone: 'adL_hostAllDone',
};

export function chispa(key: LineKey, vars?: Record<string, string | number>): string {
  const set = LINES[key] as Record<string, string[] | undefined>;
  const grown = isAdult() ? ADULT_LINES[key] : undefined;
  const list = grown ? T(grown).split('|') : set[getLang()] ?? set.es!;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === lastPick.get(key)) i = (i + 1) % list.length;
  lastPick.set(key, i);
  let s = list[i];
  // fill the values first: personalize() then handles {n} / {inv}
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return personalize(s);
}

/** "inventor" / "inventora" (English: inventor) */
export function inventorWord(cap = false) {
  const lang = getLang(), a = store().profile.g === 'a';
  const w = lang === 'fr' ? (a ? 'inventrice' : 'inventeur') : lang === 'it' ? (a ? 'inventrice' : 'inventore') : lang !== 'en' && a ? 'inventora' : 'inventor';
  return cap ? w[0].toUpperCase() + w.slice(1) : w;
}

export function personalize(s: string) {
  const name = playerName();
  const fallback = inventorWord();
  return s
    .replace(/\{inv\} \{n\}/g, name ? `${inventorWord()} ${name}` : inventorWord())
    .replace(/\{Inv\} \{n\}/g, name ? `${inventorWord(true)} ${name}` : inventorWord(true))
    .replace(/\{inv\}/g, inventorWord())
    .replace(/\{Inv\}/g, inventorWord(true))
    .replace(/\{n,\}/g, name ? `, ${name}` : '')
    .replace(/\{n\}/g, name || fallback);
}

/** Experts get less chatter: only essential lines. */
export const chatty = () => !isExpert();
