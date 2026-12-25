# El Taller de Yamil · *Yamil’s Workshop* · *A Oficina do Yamil*

Un juego de inventos para aprender física: cada nivel es un problema que se resuelve armando una máquina en cadena con piezas de la vida diaria (rampas, pelotas, trampolines, ventiladores, imanes, balancines, dominós…). Inspirado en el género de puzzles de máquinas de Rube Goldberg, con nombre, personaje, arte, piezas y niveles **100% originales**.

Pensado para chicos de 7 a 12 años, idealmente jugando con un adulto. En cinco idiomas: español rioplatense, inglés, portugués de Brasil, francés e italiano.

## Qué incluye

- **113 niveles**: 80 en 10 mundos, 20 relámpago de una sola pieza, una gran final por mundo y 3 de fiestas (ver `docs/JUGABILIDAD.md`), más un **tutorial guiado** al empezar, con curva de dificultad en serrucho: cada mundo arranca suave con su mecánica nueva y termina más difícil. Cada nivel muestra su dificultad (⚙ de 1 a 5). Los primeros 7 mundos son:
  1. *El Patio*: gravedad, rampas, inercia, rozamiento.
  2. *La Juguetería*: rebotes, energía elástica, conservación de la energía.
  3. *El Taller del Viento*: flotación, fuerzas, F = m·a, imanes, circuitos.
  4. *La Fábrica*: palancas, reacciones en cadena, causa y efecto.
  5. *La Feria*: cuerdas, poleas, péndulos, tijeras, cohetes (acción y reacción) y un nivel sin aire.
  6. *El Faro*: flotación, engranajes, polos magnéticos y reflexión de la luz.
  7. *El Laboratorio* (desafíos para expertos y adultos): gravedad de la Luna y de Júpiter, piezas señuelo, varias metas a la vez.
  8 a 10. *La Mina de Cristal*, *El Observatorio* y *La Torre del Reloj*: la segunda historia, con inventos largos en cadena, luz, polos, vacío y todo junto.
- **Historia**: Chispa y el Abuelo Yamil, el inventor que la construyó (rulos, anteojos, valija llena de tornillos). En cada mundo se consigue una pieza del Gran Invento que enciende la Fiesta de las Chispas. Las escenas se pueden saltear y repasar desde la tira del Gran Invento, en la pantalla de mundos.
- **Voz de Chispa**: lee la historia, las fichas, el tutorial y los experimentos con la síntesis de voz del dispositivo (sin conexión).
- **Inventos e inventor/a**: el juego llama "inventos" a lo que arma el chico y lo trata de inventor o inventora.
- **Varios jugadores** en el mismo dispositivo; se abre el último que jugó.
- **Ayuda que se adapta** y **🎬 Grabar** el invento como video para compartir.
- **Accesibilidad**: modo daltonismo, botones grandes y menos movimiento.
- **Onboarding**: Chispa pregunta el nombre (opcional, queda solo en el dispositivo) y lo usa a lo largo del juego.
- **Dos modos**: *Explorador* (guiado, mundos que se van abriendo) y *Modo rápido* (todo abierto, menos charla, directo a los desafíos).
- **Predecir → Observar → Explicar**: antes de cada nivel, una ficha con la *idea clave* y una *pregunta para predecir*. Al ganar, la explicación, un *¿Sabías que…?* y el experimento para casa.
- **Ayuda progresiva**: hasta tres pistas que hacen pensar (pedidas con 💡); desde el 7.º intento Chispa ofrece pistas y desde el 10.º, una pieza fantasma. En los perfiles de grandes, solo cuando se piden.
- **Señalización**: al empezar, se resaltan el objeto a mover y la meta.
- Al ganar, cada nivel muestra **"¿Qué pasó acá?"** (el concepto en 2 frases) y **"Probalo en casa"** (un experimento real).
- **Herramientas de laboratorio**: cámara lenta, rastro de la trayectoria, flechas de velocidad y gravedad de la Tierra, la Luna, Júpiter o el espacio.
- **Taller libre** (sandbox) con las 22 piezas, gravedad (Tierra, Luna, Júpiter, espacio) y aire (normal, vacío, espeso).
- **Medalla de solución elegante** 🏅 por resolver un nivel con tan pocas piezas como la solución de referencia, para quien quiere más desafío.
- **Creador de niveles** con objetivos, inventario, prueba y **códigos para compartir** (`CHISPA1:…`). El nombre del nivel se arma con palabras del juego (un objeto y un complemento, en cada idioma): nunca viaja nada escrito a mano.
- **3 estrellas por nivel**: completar + 2 chispas opcionales.
- **Cuaderno de inventos**: solo lo logrado: álbum de experimentos que se revelan al ganar y logros (incluidos algunos secretos) con los rangos de inventor.
- **Tienda**: pantalla propia desde la portada: colores y accesorios para Chispa y pieles para las piezas, con las estrellas ganadas.
- **¿Por qué funcionó?**: después de ganar, la repetición lenta con flechas (velocidad y peso) y una frase en cada cosa que pasa, hasta el dato curioso del nivel.
- **De a dos** (menú ⚙️): uno arma y el otro adivina si va a funcionar; suman los dos y cambian. Los puntos no tocan las estrellas.
- **Temporada de fiestas** (1 de diciembre al 6 de enero, sola): nieve en los tableros, gorro navideño para Chispa y tres niveles de fiesta (`src/season.ts`).
- **Cinco idiomas**: español, inglés, portugués de Brasil, francés e italiano (`docs/GLOSARIO_FR_IT.md`; `tests/languages.test.ts` controla que no falte ningún texto).
- **Android e iPhone/iPad**: el mismo juego con Capacitor (`android/`, `ios/`; ver `PUBLICAR.md` y `PUBLICAR_IOS.md`).
- **Computadora (Steam, Windows y Linux/Steam Deck)**: el mismo juego con Electron (`desktop/`; ver `docs/PUBLICAR_STEAM.md`).
- Funciona en navegador, tablet y celular (mouse y táctil). Es una **PWA instalable** y funciona **sin conexión**.
- **Privacidad total**: sin cuentas, sin publicidad y sin red. El progreso se guarda en el dispositivo.
- Sonido y música **sintetizados** en el navegador: no hay audio de terceros que licenciar.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests de física y de todos los niveles
npm run build      # versión de producción en dist/
```

Atajos útiles en desarrollo (el onboarding aparece la primera vez; se puede rehacer borrando `localStorage`): `?level=w2-3` abre un nivel y `?level=w2-3&solution=1` lo carga con la solución de referencia.

## Calidad de los niveles (tests automáticos)

`tests/levels.test.ts` verifica, para **cada** nivel:

- que la solución de referencia gana;
- que **no** se puede ganar sin hacer nada;
- que la solución sigue funcionando si las piezas se colocan **±10 px corridas** (los chicos arrastran con el dedo de forma imprecisa);
- que la solución respeta el inventario, que no hay piezas superpuestas y que todos los textos están en los dos idiomas.

## Estructura

```
src/core/       motor (sin DOM): simulación, piezas, geometría, tipos
src/render/     arte vectorial (Canvas) y renderizador
src/ui/         pantallas, modales, íconos
src/levels/     datos de los niveles
src/game.ts     vista de juego: construir, arrastrar, simular
scripts/        herramientas de diseño de niveles (ver docs/NIVELES.md)
docs/           diseño del juego y hoja de ruta comercial
```

Ver también [docs/PUBLICAR.md](docs/PUBLICAR.md) (camino a la tienda), [docs/PUBLICAR_STEAM.md](docs/PUBLICAR_STEAM.md) (Steam), [docs/PRUEBA_CON_CHICOS.md](docs/PRUEBA_CON_CHICOS.md), [docs/DISENO.md](docs/DISENO.md), [docs/NIVELES.md](docs/NIVELES.md) y [docs/COMERCIALIZACION.md](docs/COMERCIALIZACION.md).
