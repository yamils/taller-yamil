# Inventos de la comunidad

Capítulos cortos (de 6 a 8 niveles) con niveles que mandan las familias y que **elige Yamil**. Entran con la actualización siguiente: no hay servidor, y nada viaja desde el juego.

## Cómo llega un nivel

1. La familia arma el nivel en **Mis niveles**, lo **gana** (el juego no deja compartir un nivel que nadie ganó) y comparte el código (📋 «Copiar código» o el enlace).
2. Lo manda por mail o WhatsApp. El código empieza con `CHISPA1:`. Los códigos nuevos llevan adentro la solución de quien lo armó: así se comprueba que se puede ganar y Chispa puede mostrar la pieza fantasma como ayuda.

## Cómo entra al juego

1. Yamil elige qué niveles entran y en qué capítulo.
2. Se agregan en `src/levels/community.ts`, en la lista `COMMUNITY`: un capítulo es un `id` corto (`invierno-2027`), un ícono, un título en los cinco idiomas, la fecha y la lista de niveles. Cada nivel es su código, tal cual llegó, y opcionalmente de dónde vino.
3. **Sin nombres de chicos ni de familias.** Como mucho «una familia de Rosario» o «una escuela de Córdoba», en los cinco idiomas. El test rechaza números, arrobas y enlaces.
4. `npm test` revisa cada nivel con las mismas reglas que los niveles del juego (`tests/community.test.ts`): que el código abra, que tenga la solución de quien lo armó, que se gane con ella, que no se gane sin poner nada y que perdone errores chicos al ubicar las piezas (±10 px).
5. Si un nivel no pasa, el test dice por qué (por ejemplo «the code has no solution»: hay que pedirle a la familia que lo gane y mande el código de nuevo).

Mientras la lista está vacía, la tarjeta «Inventos de la comunidad» no aparece en el mapa de mundos. Con el primer capítulo aparece después del Taller libre y del creador de niveles, y cada nivel ganado queda con ✅.

Conviene anunciar cada capítulo nuevo en «Novedades» (`src/news.json`).
