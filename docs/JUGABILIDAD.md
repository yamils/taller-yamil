# Jugabilidad: qué tomamos de The Incredible Machine y juegos parecidos

Para que un juego de inventos enganche, el ciclo **probar → mirar → arreglar → volver a probar** tiene
que ser corto, y cada corrida tiene que ser divertida de mirar aunque falle.

Revisamos qué hacen bien:
- **The Incredible Machine** (TIM)
- **Contraption Maker**
- **Crayon Physics**
- **Cut the Rope**
- **Angry Birds**
- **Peggle**

Después comparamos eso con lo que ya tiene el juego.

## Lo que el juego ya tenía (y está a la altura)

| Idea | De dónde viene | En el juego |
|---|---|---|
| Piezas fijas más piezas tuyas, inventario contado | TIM | Caja de piezas con cantidades y piezas fijas que no se mueven |
| Ver qué hace una pieza | TIM (ficha de la pieza) | Mantener apretada una pieza de la caja |
| Muchas soluciones válidas | TIM, Crayon Physics | «Solución elegante» y «Lo resolviste a tu manera» |
| Ver dónde falló | Angry Birds (la estela del tiro anterior) | Estelas, recorrido de la corrida anterior y «¡Casi!» con marca |
| Ayuda que no regala la respuesta | Cut the Rope (pistas) | Pistas en pasos y pieza fantasma recién después de muchos intentos |
| Mirar en cámara lenta | Contraption Maker | ×0,3, ×1, ×1,5 y ×2, con cámara que sigue a la pieza principal |
| Niveles «arreglá la máquina» | TIM | «¡Arreglá el invento!» |
| Modo libre y editor | TIM, Contraption Maker | Taller libre, creador de niveles y códigos para compartir |

## Lo que sumamos ahora

1. **Tocar una pieza para arreglarla** (TIM, Contraption Maker)
   - **Antes:** había que buscar el botón de parar.
   - **Ahora:** durante la corrida, tocar una de tus piezas para la máquina y te deja esa pieza seleccionada para moverla.
   - **Por qué importa:** el ciclo de prueba y error se acorta, que es lo que más pesa en estos juegos.
2. **La reacción en cadena suena como música** (Peggle, Rube Goldberg)
   - Cada pieza nueva que se suma a la cadena toca la nota siguiente de una escala que sube.
   - Muestra su número (×2, ×3…), y desde ×8 en grande.
   - Cuenta lo que se mueve o gira y también lo que «hace lo suyo»: botones, interruptores, globos, cohetes, campanas, baldes, flores, confeti.
   - Al ganar con 6 piezas o más, Chispa festeja: «¡Reacción en cadena de N piezas!».
   - Logro nuevo: **Reacción en cadena** (12 piezas en una corrida).
   - **Por qué importa:** hasta una corrida que falla es divertida de mirar, y dan ganas de armar cadenas más largas.
3. **Dejar un nivel trabado para después** (Cut the Rope, Angry Birds)
   - Después de 6 intentos sin resolverlo, un chico puede jugar el nivel siguiente.
   - Chispa lo avisa una sola vez.
   - Solo puede quedar uno pendiente, y para abrir el mundo siguiente hay que terminar todos.
   - **Por qué importa:** un chico trabado es un chico que cierra el juego. Así sigue avanzando sin regalarle la respuesta.

## Segunda tanda (hecho)

1. **Un gran final por mundo** (`src/levels/finales.ts`):
   - Una máquina enorme ya armada a la que le falta una sola pieza.
   - Se abre al terminar los 8 niveles del mundo y la pantalla de victoria lo anuncia.
   - Cada mundo usa sus piezas:

     | Mundo | Qué hace la máquina | Pieza del jugador |
     |---|---|---|
     | Patio | pista con campana, dominós y canasta | tabla |
     | Juguetería | salto hasta la campana y los bolos | trampolín |
     | Viento | interruptor que prende el ventilador y empuja el globo | tabla |
     | Fábrica | fila de dominós, bola de acero y botón con lámpara | dominó |
     | Feria | columpio gigante que se suelta en el momento justo: campana en el aire, bolos y cañón de confeti | tijera |
     | Faro | linterna, panel solar, cinta, botón: se abren dos canillas (balde y planta) y se prende el faro | espejo |
     | Laboratorio | la gran pista en Júpiter | tabla |
     | Mina | la cadena más larga, con globo | cactus |
     | Observatorio | la lupa concentra la luz y revienta el globo; el panel solar prende ventilador y lámpara y la pluma vuela a la canasta | lupa |
     | Torre del Reloj | todo junto, con 5 objetivos | tabla |

   - Diseñados con `scripts/finale-lab.ts` y `scripts/finale-sweep.ts`.
   - El barrido confirma que la pieza funciona en varias posiciones, no en un único punto exacto.
2. **Niveles relámpago** (`src/levels/flash.ts`):
   - Dos por mundo, después de los niveles 3 y 6.
   - Cada uno es un nivel ya jugado de ese mundo, en espejo, con toda la máquina armada menos una pieza.
   - Los genera y verifica `scripts/gen-flash.ts`: ganan con esa pieza y no ganan sin ella.
3. **Logros nuevos**:
   - «Rápido como el rayo» (5 relámpago)
   - «Gran inventor» (primer gran final)
   - «Maestro del taller» (los 10)

`tests/specials.test.ts` controla los 30 niveles nuevos.

## Tercera tanda (hecho)

1. **El momento de ganar** (Peggle, Angry Birds):
   - Cada objetivo cumplido explota en el tablero, sobre su canasta, campana o lámpara: un anillo que se abre, estrellas y un ✔.
   - Cada objetivo suena una nota más alta que el anterior (do, mi, sol, do…), y el celular vibra.
   - Al cumplir el último, la máquina entra un instante en cámara lenta (de ×0,25 a ×1 en 0,9 s) y aparece un «¡Funcionó!» grande sobre el tablero. Recién después se abre la victoria.
   - Con «menos movimiento» no hay cámara lenta y hay menos partículas.
2. **«¿Va a funcionar?» sin tapar la máquina**: ahora es una barra baja sobre el tablero, de una sola fila. Se ve lo que se está prediciendo, y ▶ o ⏭️ la saltan.
3. **Récords personales** (Angry Birds, sin rankings):
   - Se guarda la cadena más larga de cada nivel ganado.
   - Si al volver a jugarlo se supera, la victoria lo festeja («¡Récord! Cadena de 9»).
   - El récord aparece al reabrir el nivel (⛓️ 9) y en la postal («Reacción en cadena de 9 piezas»).
   - Es un récord con uno mismo: no se compara con nadie.
4. **Textos de la victoria**: el nombre aparece una sola vez, y en una revancha «al primer intento» cuenta desde esa vez.

## Cuarta tanda (hecho)

1. **La misión primero** (TIM: el objetivo del nivel, claro, antes de empezar):
   - La ficha antes de cada nivel muestra arriba y en grande **«Tu misión»**: lo que tiene que pasar («Meté la pelota en la canasta», «Encendé la lámpara»…), y una línea con el bonus de las ⭐.
   - El resto es opcional: **«Pensar antes»** despliega la historia, la idea clave y la pregunta para predecir.
   - La pregunta «¿Va a funcionar?» aparece solo para quien abrió «Pensar antes». Los demás juegan directo.
2. **Tamaño de la letra** (Ajustes › Accesibilidad): normal, grande o muy grande. Todas las pantallas se reacomodan y se prueban con la letra más grande.

## Quinta tanda: la curva para todas las edades (hecho)

Medimos los 80 niveles sin pantalla (`scripts/curve.test.ts`, datos en `docs/curva/medidas.json`):
- piezas a poner, objetivos, piezas de sobra y conexiones;
- cuánto perdona correr una pieza 10, 20 o 30 px o girarla 15°;
- qué parte del tablero sirve para cada pieza.

Para chicos la curva sube bien. Para un adulto el techo era bajo: del mundo 1 al 6 se ponen 1 o 2 piezas por nivel.

1. **Modo ingeniero** (`scripts/gen-build.ts` → `src/levels/build.gen.ts`):
   - El mismo nivel, pero 1 a 4 piezas fijas de la máquina vienen desarmadas y hay que armarlas también. Así se pone difícil el género: menos piezas fijas, más para construir.
   - 46 de los 80 niveles lo tienen. El generador solo saca piezas que hacen falta, que el jugador puede poner tal cual y que no cuelgan de una correa o un cable fijo.
   - Cada versión se prueba con la física: tiene solución, la solución del nivel normal no alcanza y perdona errores de ±10 px (`tests/challenges.test.ts`).
   - **Adultos:** aparece en la ficha del nivel, debajo de la misión, desde la primera vez. Ganarlo cuenta como resolver el nivel y lleva al siguiente.
   - **Chicos:** es un desafío extra más (🛠️) cuando ya ganaron el nivel.
   - Logros nuevos: 🛠️ Ingeniería (5) y 🏗️ Gran ingeniería (25).
2. **Más desafíos extra difíciles**: «con N piezas o menos» y «más rápido» en 2-4, 3-3, 4-1 y 9-7, buscados con `scripts/challenge-search.ts` y verificados.
3. **Curva de chicos:**
   - 2-3 «Sube y baja»: la zona ⭐ es un poco más ancha (de 200 a 230). Una pieza corrida 20 px ahora gana 7 de cada 10 veces (antes 4).
   - 4-5 y 6-7: la solución de referencia (la que muestra la pieza fantasma) pasó al centro de la zona que gana. En 4-5 sigue sin ganar en la Luna, así su desafío lunar no se volvió trivial.
   - Los engranajes de dificultad de 7-7, 8-8, 10-6 y 10-7 parecían altos, pero son niveles de conectar correas, cuerdas y cables: lo difícil es saber qué conectar. Quedan como estaban, y la herramienta ahora cuenta las conexiones aparte.
4. **Fuera de la Tierra** (`gravityTheme` en `src/render/renderer.ts`):
   - Los niveles y desafíos con otra gravedad tienen su propio fondo:
     - **Luna:** la Tierra en el cielo, un módulo lunar y cráteres.
     - **Marte:** cielo color caramelo, mesetas y un rover.
     - **Júpiter:** el planeta enorme con sus bandas y la Gran Mancha Roja, visto desde un laboratorio.
     - **Gravedad cero:** la estación espacial con la Tierra abajo.
   - Lo mismo en las miniaturas de los niveles y en el Taller libre al cambiar la gravedad.
   - **Chispa astronauta:** traje blanco, mochila de oxígeno, parche de misión y casco de vidrio, en la ficha, los globos, las pistas, la victoria y el video. Al volver a la Tierra vuelve a su ropa de siempre.

## Sexta tanda: ideas de juegos parecidos (hecho)

Salen de la investigación de juegos del mismo género (diciembre de 2026). Solo mecánicas, nunca nombres, personajes ni arte de otros juegos.

- **Ganar el nivel propio antes de compartirlo.** En «Mis niveles», Compartir pide primero ganar el nivel tal como está (cualquier cambio pide ganarlo de nuevo). El código lleva la solución de quien lo armó, así la pieza fantasma de Chispa también ayuda en niveles de otros. Los códigos viejos siguen abriendo. (`src/share.ts`, `src/ui/editor.ts`)
- **«Tu invento y el de Chispa».** En la ventana de victoria, 📏 muestra piezas, tiempo hasta cumplir la misión y largo de la cadena, al lado de la solución de Chispa y de tu mejor marca. Nunca contra otros jugadores. El mejor tiempo por nivel se guarda aparte (`times`). (`src/core/measure.ts`)
- **Medir en el Taller libre.** Regla en metros, cronómetro que arranca con el invento y se para solo con un botón o una campana (o con un toque) y velocímetro en m/s. Unos 102 puntos del tablero son un metro, para que las caídas cumplan d = ½·g·t². Actividades en la guía docente. (`src/ui/measureTools.ts`)
- **Jugar con teclado y mando** (pedido de Steam Deck). Teclado: Tab y Enter en la caja ponen la pieza en el medio, las flechas la mueven, Q / E la giran, Shift + ← / → la achican o agrandan, [ y ] pasan de una pieza a otra, Enter o Escape la sueltan, Espacio arranca, Escape sin nada elegido vuelve atrás. Las correas y cuerdas se enganchan con las flechas y Enter. Mando: la cruz o el stick mueven el foco en los menús (o la pieza elegida), A aprieta, B vuelve, X saca la pieza, Y o Start arrancan, LB / RB giran, LT / RT pasan de pieza, el stick derecho cambia el largo. (`src/ui/gamepad.ts`)
- **Inventos de la comunidad.** Capítulos cortos con niveles que mandan las familias y elige Yamil; la estructura está lista y vacía. Ver `docs/COMUNIDAD.md`.
- **Dibujá tu predicción.** ✏️ en la esquina del tablero: antes de arrancar, se dibuja con el dedo por dónde va a ir lo que se mueve. La línea queda durante la corrida, al lado del camino real (el fantasma del intento anterior), y Chispa dice si fue casi exacta, cerca o por otro camino. (`src/ui/predictDraw.ts`, `predictionGap` en `src/core/measure.ts`)
- **Barra de tiempo.** ⏸️ durante la corrida la pausa; la barra la mueve hacia atrás y adelante (también ⏪ ⏩, las flechas o la cruz del mando) para ver el momento exacto en que falló. La física no retrocede: el tablero muestra los momentos guardados y «Seguir» continúa desde donde estaba. Teclado: P pausa, coma y punto mueven un momento. (`src/ui/timeline.ts`)
- **Web más liviana.** Los textos de la interfaz están en un archivo por idioma (`src/lang/`): el español viaja en el primer archivo y los otros se cargan al elegirlos. Primer archivo: 127,6 → 105,5 KB comprimido. Los textos nuevos se agregan en los cinco archivos.

## Para después

1. **Probar con chicos**, con la guía de `docs/PRUEBA_CON_CHICOS.md`:
   - en qué niveles usan «dejar para después»;
   - si los grandes finales se entienden a la primera;
   - si buscan superar su récord de cadena.

Lo que **no** tomamos, a propósito, porque choca con la política de Familias o con la idea del juego:
- rachas diarias;
- vidas o energía que se gastan;
- cronómetros con presión;
- rankings en línea.
