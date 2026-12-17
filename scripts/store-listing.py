#!/usr/bin/env python3
"""Builds docs/store/FICHA.md from the texts below, checking Google Play's length limits.
Run: python3 scripts/store-listing.py docs/store/FICHA.md"""
import sys

LIM = {'title': 30, 'short': 80, 'full': 4000, 'news': 500}

# 'What's new' comes from src/news.json, the same notes the game shows to returning players:
# the newest release's `store` text, or else its item titles.
import json, os
_rel = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'src', 'news.json'), encoding='utf-8'))['releases'][0]
def news(lang):
    if _rel.get('store'): return _rel['store'][lang]
    return '\n'.join(f"{it['icon']} {it['title'][lang]}" for it in _rel['items'])

T = {
 'es': {
  'name': 'Español (Latinoamérica) · es-419',
  'title': 'El Taller de Yamil: Física',
  'short': 'Armá inventos en cadena y aprendé física jugando. Gratis y sin anuncios.',
  'full': """¡Ayudá a Chispa a terminar el Gran Invento del Abuelo Yamil! En cada nivel armás un invento en cadena con rampas, pelotas, trampolines, ventiladores, imanes, poleas, engranajes, espejos y mucho más, apretás «¡Arrancar!» y mirás qué pasa. Sin darte cuenta, aprendés física de verdad: gravedad, energía, fuerzas, palancas, flotación y luz.

🔧 UN JUEGO DE INVENTOS DE VERDAD
• 113 niveles: 80 en 10 mundos, 20 niveles relámpago de una sola pieza, un gran final gigante en cada mundo y 3 niveles de fiestas (del 1 de diciembre al 6 de enero)
• Un tutorial guiado y dificultad que crece de a poco
• Correas, cuerdas y cables que armás vos, electricidad, agua, luz y tres personajes con vida propia: Tornillo, Rulo y Pipa
• Niveles de «¡Arreglá el invento!»: máquinas casi listas a las que les falta una pieza
• Cada nivel se puede resolver de muchas maneras: la tuya también vale
• Mirá tus inventos en cámara lenta o a velocidad ×2, y grabá un clip vertical del momento clave para compartir
• La máquina se siente en la mano: cada material vibra distinto (la madera golpea, el metal repica)

💡 APRENDER SIN DARSE CUENTA
• Antes de cada nivel, una ficha con la idea clave y una pregunta para predecir qué va a pasar
• Chispa da pistas que hacen pensar, sin decir la respuesta
• Cuaderno de inventos: cada nivel ganado trae un experimento para hacer en casa
• Una historia narrada por Chispa, con su voz

⭐ PARA JUGAR UN RATO O UNA TARDE ENTERA
• Desafío de la semana y desafíos extra en la Luna, en Marte o en Júpiter, con Chispa astronauta
• Modo ingeniero para los grandes: la máquina viene desarmada y la armás vos
• Modo de a dos: uno arma el invento y el otro adivina si va a funcionar
• «Seguí armando»: tu invento a medio hacer te espera en la portada
• Taller libre con todas las piezas y creador de niveles para compartir con códigos
• Tienda de estrellas: colores y accesorios para Chispa (con las estrellas que ganás, sin plata de verdad)
• Varios jugadores en el mismo dispositivo, cada uno con su progreso

👪 PENSADO PARA FAMILIAS
• Gratis de verdad: sin anuncios, sin compras y sin cuentas obligatorias; el avance queda en el dispositivo
• Opcional para los grandes: guardar el avance en Google Play Juegos
• Funciona sin conexión
• En español, inglés, portugués, francés e italiano
• Pausas sugeridas y límite diario opcional
• Panel «Lo que aprendió» para los grandes
• Perfil para chicos o para grandes: el juego se adapta (los grandes ven además las fórmulas)

Se disfruta más desde los 7 años, y con ayuda de un grande desde antes. Los últimos mundos son un desafío también para adultos.""",
  'news': news('es'),
 },
 'en': {
  'name': 'English (United States) · en-US',
  'title': 'Yamil’s Workshop: Physics',
  'short': 'Build chain-reaction inventions and learn real physics. Free, with no ads.',
  'full': """Help Spark finish Grandpa Yamil’s Great Invention! In every level you build a chain-reaction machine with ramps, balls, trampolines, fans, magnets, pulleys, gears, mirrors and much more, press “Go!” and watch what happens. Without noticing, you learn real physics: gravity, energy, forces, levers, buoyancy and light.

🔧 A REAL INVENTION GAME
• 113 levels: 80 in 10 worlds, 20 one-part lightning levels, a giant grand finale in every world and 3 holiday levels (December 1 to January 6)
• A guided tutorial and difficulty that grows step by step
• Belts, ropes and wires you connect yourself, electricity, water, light and three characters with a mind of their own: Tornillo, Rulo and Pipa
• “Fix the invention!” levels: machines that are almost ready but miss one part
• Every level can be solved in many ways: yours counts too
• Watch your inventions in slow motion or at ×2 speed, and record a vertical clip of the big moment to share
• Feel the machine in your hand: each material vibrates its own way (wood knocks, metal rings)

💡 LEARNING WITHOUT NOTICING
• Before each level, a card with the key idea and a question to predict what will happen
• Spark gives hints that make you think, without giving the answer away
• Invention notebook: every level you win brings an experiment to try at home
• A story told by Spark, with a voice

⭐ FOR A QUICK GAME OR A WHOLE AFTERNOON
• Challenge of the week, plus extra challenges on the Moon, Mars or Jupiter, with astronaut Spark
• Engineer mode for grown-ups: the machine comes apart and you build it
• Play in pairs: one builds the invention, the other guesses whether it will work
• “Keep building”: your half-built invention waits for you on the home screen
• Free workshop with every part, and a level creator to share with codes
• Star shop: colours and accessories for Spark (with the stars you earn, no real money)
• Several players on the same device, each with their own progress

👪 MADE FOR FAMILIES
• Truly free: no ads, no purchases and no required accounts; progress stays on the device
• Optional for grown-ups: save progress to Google Play Games
• Works offline
• In English, Spanish, Portuguese, French and Italian
• Suggested breaks and an optional daily limit
• A “What they learned” panel for grown-ups
• Kid or grown-up profiles: the game adapts (grown-ups also see the formulas)

Best from age 7, and earlier with a grown-up’s help. The last worlds are a challenge for adults too.""",
  'news': news('en'),
 },
 'pt': {
  'name': 'Português (Brasil) · pt-BR',
  'title': 'A Oficina do Yamil: Física',
  'short': 'Monte invenções em cadeia e aprenda física brincando. Grátis e sem anúncios.',
  'full': """Ajude a Faísca a terminar a Grande Invenção do Vovô Yamil! Em cada fase você monta uma invenção em cadeia com rampas, bolas, trampolins, ventiladores, ímãs, polias, engrenagens, espelhos e muito mais, aperta «Começar!» e vê o que acontece. Sem perceber, você aprende física de verdade: gravidade, energia, forças, alavancas, flutuação e luz.

🔧 UM JOGO DE INVENÇÕES DE VERDADE
• 113 fases: 80 em 10 mundos, 20 fases relâmpago de uma peça só, um grande final gigante em cada mundo e 3 fases de festas (de 1º de dezembro a 6 de janeiro)
• Um tutorial guiado e dificuldade que cresce aos poucos
• Correias, cordas e cabos que você mesmo liga, eletricidade, água, luz e três personagens com vida própria: Tornillo, Rulo e Pipa
• Fases de «Conserte a invenção!»: máquinas quase prontas que precisam de uma peça
• Cada fase pode ser resolvida de muitos jeitos: o seu também vale
• Veja suas invenções em câmera lenta ou na velocidade ×2, e grave um clipe vertical do momento decisivo para compartilhar
• A máquina se sente na mão: cada material vibra de um jeito (a madeira bate, o metal tilinta)

💡 APRENDER SEM PERCEBER
• Antes de cada fase, uma ficha com a ideia principal e uma pergunta para prever o que vai acontecer
• A Faísca dá dicas que fazem pensar, sem contar a resposta
• Caderno de invenções: cada fase vencida traz um experimento para fazer em casa
• Uma história narrada pela Faísca, com voz

⭐ PARA JOGAR UM POUQUINHO OU A TARDE INTEIRA
• Desafio da semana e desafios extras na Lua, em Marte ou em Júpiter, com a Faísca astronauta
• Modo engenheiro para os adultos: a máquina vem desmontada e você monta
• Jogar em dupla: um monta a invenção e o outro adivinha se vai funcionar
• «Continue montando»: sua invenção pela metade espera por você na tela inicial
• Oficina livre com todas as peças e criador de fases para compartilhar com códigos
• Loja de estrelas: cores e acessórios para a Faísca (com as estrelas que você ganha, sem dinheiro de verdade)
• Vários jogadores no mesmo aparelho, cada um com seu progresso

👪 FEITO PARA FAMÍLIAS
• Grátis de verdade: sem anúncios, sem compras e sem contas obrigatórias; o progresso fica no aparelho
• Opcional para os adultos: salvar o progresso no Google Play Games
• Funciona sem internet
• Em português, espanhol, inglês, francês e italiano
• Pausas sugeridas e limite diário opcional
• Painel «O que aprendeu» para os adultos
• Perfil de criança ou de adulto: o jogo se adapta (os adultos também veem as fórmulas)

Mais divertido a partir dos 7 anos, e antes com a ajuda de um adulto. Os últimos mundos são um desafio também para adultos.""",
  'news': news('pt'),
 },
 'fr': {
  'name': 'Français (France) · fr-FR',
  'title': 'L’Atelier de Yamil : Physique',
  'short': 'Construis des inventions en chaîne et apprends la physique. Gratuit, sans pub.',
  'full': """Aide Étincelle à terminer la Grande Invention de Papi Yamil ! À chaque niveau, tu construis une invention en chaîne avec des rampes, des balles, des trampolines, des ventilateurs, des aimants, des poulies, des engrenages, des miroirs et bien plus encore, tu appuies sur « C’est parti ! » et tu regardes ce qui se passe. Sans t’en rendre compte, tu apprends de la vraie physique : gravité, énergie, forces, leviers, flottaison et lumière.

🔧 UN VRAI JEU D’INVENTIONS
• 113 niveaux : 80 dans 10 mondes, 20 niveaux éclair d’une seule pièce, une grande finale géante dans chaque monde et 3 niveaux de fête (du 1er décembre au 6 janvier)
• Un tutoriel guidé et une difficulté qui augmente petit à petit
• Des courroies, des cordes et des câbles que tu relies toi-même, de l’électricité, de l’eau, de la lumière et trois personnages qui n’en font qu’à leur tête : Tornillo, Rulo et Pipa
• Des niveaux « Répare l’invention ! » : des machines presque prêtes auxquelles il manque une pièce
• Chaque niveau peut se résoudre de plein de façons : la tienne compte aussi
• Regarde tes inventions au ralenti ou en vitesse ×2, et filme un clip vertical du moment décisif pour le partager
• La machine se sent dans la main : chaque matériau vibre à sa façon (le bois cogne, le métal tinte)

💡 APPRENDRE SANS S’EN RENDRE COMPTE
• Avant chaque niveau, une fiche avec l’idée clé et une question pour prédire ce qui va se passer
• Étincelle donne des indices qui font réfléchir, sans donner la réponse
• Carnet d’inventions : chaque niveau gagné apporte une expérience à faire à la maison
• Une histoire racontée par Étincelle, avec sa voix

⭐ POUR JOUER UN PEU OU TOUT UN APRÈS-MIDI
• Défi de la semaine et défis bonus sur la Lune, sur Mars ou sur Jupiter, avec Étincelle en astronaute
• Mode ingénieur pour les grands : la machine arrive en pièces détachées et c’est toi qui la construis
• Jouer à deux : l’un construit l’invention, l’autre devine si elle va marcher
• « Continue ta machine » : ton invention à moitié construite t’attend sur l’écran d’accueil
• Atelier libre avec toutes les pièces et créateur de niveaux à partager avec des codes
• Boutique d’étoiles : couleurs et accessoires pour Étincelle (avec les étoiles que tu gagnes, sans argent réel)
• Plusieurs joueurs sur le même appareil, chacun avec sa progression

👪 PENSÉ POUR LES FAMILLES
• Vraiment gratuit : sans publicité, sans achats et sans compte obligatoire ; la progression reste sur l’appareil
• En option pour les grands : sauvegarder la progression sur Google Play Jeux
• Fonctionne sans connexion
• En français, espagnol, anglais, portugais et italien
• Pauses suggérées et limite quotidienne facultative
• Panneau « Ses apprentissages » pour les grands
• Profil enfant ou adulte : le jeu s’adapte (les grands voient aussi les formules)

Plus amusant dès 7 ans, et plus tôt avec l’aide d’un grand. Les derniers mondes sont un défi même pour les adultes.""",
  'news': news('fr'),
 },
 'it': {
  'name': 'Italiano (Italia) · it-IT',
  'title': 'La Bottega di Yamil: Fisica',
  'short': 'Crea invenzioni a catena e impara la fisica giocando. Gratis e senza pubblicità.',
  'full': """Aiuta Scintilla a finire la Grande Invenzione di Nonno Yamil! In ogni livello costruisci un’invenzione a catena con rampe, palle, trampolini, ventilatori, calamite, carrucole, ingranaggi, specchi e molto altro, premi “Via!” e guardi cosa succede. Senza accorgertene, impari la fisica vera: gravità, energia, forze, leve, galleggiamento e luce.

🔧 UN VERO GIOCO DI INVENZIONI
• 113 livelli: 80 in 10 mondi, 20 livelli lampo con un solo pezzo, un gran finale gigante in ogni mondo e 3 livelli delle feste (dal 1° dicembre al 6 gennaio)
• Un tutorial guidato e una difficoltà che cresce poco a poco
• Cinghie, corde e cavi che colleghi tu, elettricità, acqua, luce e tre personaggi con una vita tutta loro: Tornillo, Rulo e Pipa
• Livelli “Ripara l’invenzione!”: macchine quasi pronte a cui manca un pezzo
• Ogni livello si può risolvere in tanti modi: anche il tuo vale
• Guarda le tue invenzioni al rallentatore o a velocità ×2, e registra una clip verticale del momento decisivo da condividere
• La macchina si sente in mano: ogni materiale vibra a modo suo (il legno batte, il metallo tintinna)

💡 IMPARARE SENZA ACCORGERSENE
• Prima di ogni livello, una scheda con l’idea chiave e una domanda per prevedere cosa succederà
• Scintilla dà indizi che fanno pensare, senza svelare la risposta
• Quaderno delle invenzioni: ogni livello vinto porta un esperimento da fare a casa
• Una storia raccontata da Scintilla, con la sua voce

⭐ PER GIOCARE UN PO’ O UN POMERIGGIO INTERO
• Sfida della settimana e sfide extra sulla Luna, su Marte o su Giove, con Scintilla astronauta
• Modalità ingegnere per i grandi: la macchina arriva smontata e la monti tu
• Giocare in due: uno costruisce l’invenzione, l’altro indovina se funzionerà
• “Continua a costruire”: la tua invenzione a metà ti aspetta nella schermata iniziale
• Bottega libera con tutti i pezzi e un editor di livelli da condividere con dei codici
• Negozio delle stelle: colori e accessori per Scintilla (con le stelle che vinci, senza soldi veri)
• Più giocatori sullo stesso dispositivo, ognuno con i suoi progressi

👪 PENSATO PER LE FAMIGLIE
• Gratis davvero: senza pubblicità, senza acquisti e senza account obbligatori; i progressi restano sul dispositivo
• Facoltativo per i grandi: salvare i progressi su Google Play Giochi
• Funziona offline
• In italiano, spagnolo, inglese, portoghese e francese
• Pause suggerite e limite giornaliero facoltativo
• Pannello “Cosa ha imparato” per i grandi
• Profilo per bambini o per grandi: il gioco si adatta (i grandi vedono anche le formule)

Più divertente dai 7 anni, e anche prima con l’aiuto di un grande. Gli ultimi mondi sono una sfida anche per gli adulti.""",
  'news': news('it'),
 },
}

LABEL = {'title': 'Nombre de la app', 'short': 'Descripción breve', 'full': 'Descripción completa', 'news': 'Novedades de esta versión'}

bad = []
out = ["# Ficha de Google Play (textos listos para copiar)", "",
       "Generado por un script que controla los límites de Google Play (entre paréntesis, los caracteres usados y el máximo).",
       "Se cargan en Play Console › *Presencia en Google Play* › *Ficha de Play Store principal* (y una ficha traducida por idioma).",
       "", "## Datos generales", "",
       "- **Tipo y categoría**: Juego › Educativos (etiquetas sugeridas: Física, Rompecabezas, Ciencia). Tiene que ser «Juego» para poder usar Google Play Juegos.",
       "- **Público**: mixto (chicos y adultos) → programa *Diseñado para familias*. Edades: 6–8, 9–12, 13–15, 16–17 y 18+.",
       "- **Precio**: gratis, sin compras dentro de la app y sin anuncios.",
       "- **Correo de contacto**: hola@yamilsantoro.com (el mismo de la política de privacidad).",
       "- **Política de privacidad**: https://yamils.github.io/taller-yamil/privacidad.html",
       "- **Gráficos**: `docs/store/play/` (ícono, imagen destacada, capturas y portada del video).", ""]
for lang, d in T.items():
    out += [f"## {d['name']}", ""]
    for k in ['title', 'short', 'full', 'news']:
        n = len(d[k])
        if n > LIM[k]: bad.append((lang, k, n))
        out += [f"**{LABEL[k]}** ({n}/{LIM[k]})", "", "```", d[k], "```", ""]
open(sys.argv[1], 'w').write('\n'.join(out))
for b in bad: print('TOO LONG', b)
print('ok' if not bad else 'fix')
