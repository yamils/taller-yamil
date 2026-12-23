# Publicar El Taller de Yamil en Steam

La versión de escritorio es el mismo juego que la web y Android, envuelto con Electron (`desktop/`). GitHub la arma sola en cada push a `main` (workflow «Versión de escritorio (Steam)»):

- **taller-steam-windows**: la carpeta para Windows de 64 bits (`TallerDeYamil.exe` y sus archivos).
- **taller-steam-linux**: la carpeta para Linux de 64 bits (`TallerDeYamil`). Es la que usa la **Steam Deck**.

Antes de guardar la de Linux, GitHub la abre y comprueba que el juego arranca, que guarda el archivo de progreso y que lo recupera en un perfil nuevo (`desktop/smoke.cjs`).

**Cómo se comporta en la computadora**
- Arranca en pantalla completa. **F11** o **Alt+Enter** la pasan a ventana; también desde el menú ⚙️.
- La próxima vez abre como la dejaste.
- Los enlaces (privacidad, docentes, correo) se abren en el navegador de la persona.
- El progreso se guarda además en un archivo que Steam Cloud sincroniza solo:
  - Windows: `%APPDATA%\TallerDeYamil\save\taller-save.json`
  - Linux: `~/.local/share/TallerDeYamil/save/taller-save.json`
- Si la familia juega en otra computadora, el juego trae el avance más nuevo.

Mac queda para más adelante: necesita la cuenta de desarrollador de Apple (US$99 por año) para firmar y notarizar la app.

## Antes de empezar: qué tener en cuenta

- **Público:** para tener una cuenta de Steam hay que tener 13 años o más. En Steam el juego se presenta a **padres y docentes**, y a chicos más grandes. Los textos de abajo ya están escritos así.
- **Costo:** US$100 (Steam Direct). Valve lo devuelve cuando el juego factura US$1000, así que siendo gratis no vuelve.
- **Tiempos mínimos:**
  - 30 días desde el pago hasta poder lanzar.
  - La página tiene que estar visible como «Próximamente» al menos 2 semanas.
  - Valve revisa la página y el juego por separado; cada revisión tarda de 3 a 5 días hábiles.
- **Contenido hecho con IA:** Steam pide declararlo. Si alguna ilustración (por ejemplo, el dibujo de Chispa de las cápsulas o las escenas de la historia) se hizo con una herramienta de IA, como las de Canva, hay que contarlo en el cuestionario (paso 5). No impide publicar; solo aparece informado en la página.

## Paso 1. Cuenta de Steamworks

1. Entrá a [partner.steamgames.com](https://partner.steamgames.com) con tu cuenta de Steam. Si no tenés, creala en store.steampowered.com.
2. Activá **Steam Guard con el celular** (app de Steam › Steam Guard). Steamworks lo exige para subir versiones.
3. Completá el alta:
   - Datos legales como persona física.
   - Cuenta bancaria para pagos. Steam no paga nada si el juego es gratis, pero lo pide igual.
   - **Entrevista fiscal:** desde Argentina es el formulario **W-8BEN**, en línea. Si te pide número fiscal extranjero, poné tu CUIT.
   - Verificación de identidad con DNI o pasaporte.
4. Pagá la tarifa **Steam Direct (US$100)**. **Desde acá corren los 30 días.**

## Paso 2. Crear la app

1. Con el pago acreditado: *Steamworks › Crear nueva app*. Nombre: `El Taller de Yamil`.
2. Steam te da un **App ID**, un número. Pasámelo: lo voy a necesitar para dejar el juego listo para Steam.

## Paso 3. Página de la tienda

*Steamworks › tu app › Editar la página de la tienda*.

**Básico**
- **Nombre:** `El Taller de Yamil`. En la pestaña de idiomas, inglés: `Yamil’s Workshop`.
- **Desarrollador y editor:** tu nombre o el que quieras mostrar.
- **Tipo de lanzamiento:** *Free* (gratis).
- **Géneros:** Casual, Indie, Simulación, Educación.
- **Idiomas** (interfaz y subtítulos): español, inglés, portugués de Brasil, francés e italiano. Audio completo: ninguno.
- **Etiquetas sugeridas:** Physics, Puzzle, Family Friendly, Educational, Building, Sandbox, Level Editor, Cute, Colorful, Singleplayer, Relaxing, Logic.

**Descripción breve** (hasta 300 caracteres), en español:

```
Un juego de inventos en cadena para chicos y familias: armá máquinas con rampas, pelotas, imanes, poleas y espejos, apretá «¡Arrancar!» y mirá qué pasa. Aprendés física de verdad sin darte cuenta. Gratis, sin anuncios ni compras.
```

En inglés:

```
A chain-reaction invention game for kids and families: build machines with ramps, balls, magnets, pulleys and mirrors, press “Go!” and watch what happens. Learn real physics without noticing. Free, with no ads and no purchases.
```

**Acerca de este juego**, en español (Steam acepta este formato):

```
[h2]Ayudá a Chispa a terminar el Gran Invento del Abuelo Yamil[/h2]
En cada nivel armás un invento en cadena con rampas, pelotas, trampolines, ventiladores, imanes, poleas, engranajes, espejos y mucho más, apretás «¡Arrancar!» y mirás qué pasa. Sin darse cuenta, los chicos aprenden física de verdad: gravedad, energía, fuerzas, palancas, flotación y luz.

[h2]Un juego de inventos de verdad[/h2]
[list]
[*]113 niveles: 80 en 10 mundos, 20 niveles relámpago, un gran final en cada mundo y 3 niveles de fiestas (del 1 de diciembre al 6 de enero)
[*]Tutorial guiado y dificultad que crece de a poco
[*]Correas, cuerdas y cables que se conectan a mano, electricidad, agua, luz y tres personajes con vida propia
[*]Cada nivel se puede resolver de muchas maneras: la tuya también vale
[*]Cámara lenta, velocidad ×2 y un clip del momento clave para compartir
[/list]

[h2]Aprender sin darse cuenta[/h2]
[list]
[*]Antes de cada nivel, la idea clave y una pregunta para predecir qué va a pasar
[*]Pistas que hacen pensar, sin dar la respuesta
[*]Cuaderno de inventos: cada nivel ganado trae un experimento para hacer en casa
[*]Una historia narrada por Chispa
[/list]

[h2]Para un rato o una tarde entera[/h2]
[list]
[*]Desafío de la semana y desafíos en la Luna, Marte y Júpiter
[*]Modo ingeniero: la máquina viene desarmada y la armás vos
[*]Modo de a dos: uno arma y el otro adivina si va a funcionar
[*]Taller libre con todas las piezas y creador de niveles para compartir con códigos
[*]Varios jugadores en la misma computadora, cada uno con su progreso
[/list]

[h2]Pensado para familias y escuelas[/h2]
[list]
[*]Gratis de verdad: sin anuncios, sin compras y sin cuentas
[*]No junta datos: el avance queda en la computadora y en tu Steam Cloud
[*]Funciona sin conexión, con mouse o con pantalla táctil (ideal en Steam Deck)
[*]En español, inglés, portugués, francés e italiano
[*]Pausas sugeridas, límite diario opcional y un panel «Lo que aprendió» para los grandes
[/list]

Se disfruta más desde los 7 años, y con ayuda de un grande desde antes. Los últimos mundos son un desafío también para adultos.
```

En inglés:

```
[h2]Help Spark finish Grandpa Yamil’s Great Invention[/h2]
In every level you build a chain-reaction machine with ramps, balls, trampolines, fans, magnets, pulleys, gears, mirrors and much more, press “Go!” and watch what happens. Without noticing, kids learn real physics: gravity, energy, forces, levers, buoyancy and light.

[h2]A real invention game[/h2]
[list]
[*]113 levels: 80 in 10 worlds, 20 lightning levels, a grand finale in every world and 3 holiday levels (December 1 to January 6)
[*]A guided tutorial and a difficulty that grows step by step
[*]Belts, ropes and wires you connect by hand, electricity, water, light and three characters with a mind of their own
[*]Every level can be solved in many ways: yours counts too
[*]Slow motion, ×2 speed and a clip of the big moment to share
[/list]

[h2]Learning without noticing[/h2]
[list]
[*]Before each level, the key idea and a question to predict what will happen
[*]Hints that make you think, without giving the answer away
[*]Invention notebook: every level you win brings an experiment to try at home
[*]A story told by Spark
[/list]

[h2]For a quick game or a whole afternoon[/h2]
[list]
[*]Challenge of the week, plus challenges on the Moon, Mars and Jupiter
[*]Engineer mode: the machine comes apart and you build it
[*]Play in pairs: one builds, the other guesses whether it will work
[*]Free workshop with every part, and a level creator to share with codes
[*]Several players on the same computer, each with their own progress
[/list]

[h2]Made for families and schools[/h2]
[list]
[*]Truly free: no ads, no purchases and no accounts
[*]No data collected: progress stays on the computer and in your Steam Cloud
[*]Works offline, with a mouse or a touch screen (great on Steam Deck)
[*]In English, Spanish, Portuguese, French and Italian
[*]Suggested breaks, an optional daily limit and a “What they learned” panel for grown-ups
[/list]

Best from age 7, and earlier with a grown-up’s help. The last worlds are a challenge for adults too.
```

**Gráficos** (*Recursos gráficos*), de `docs/store/steam/es/`. En inglés, los mismos nombres en `docs/store/steam/en/`.

| En Steamworks | Archivo | Tamaño |
|---|---|---|
| Cápsula de cabecera | `header-capsule.png` | 920×430 |
| Cápsula pequeña | `small-capsule.png` | 462×174 |
| Cápsula principal | `main-capsule.png` | 1232×706 |
| Cápsula vertical | `vertical-capsule.png` | 748×896 |
| Fondo de la página (opcional) | `page-background.png` | 1438×810 |
| Biblioteca: cápsula | `library-capsule.png` | 600×900 |
| Biblioteca: cabecera | `library-header.png` | 920×430 |
| Biblioteca: héroe (sin texto) | `library-hero.png` | 3840×1240 |
| Biblioteca: logo (fondo transparente) | `library-logo.png` | 1280×720 |

Se regeneran con `node scripts/store-art/steam.cjs es` (y `en`).

**Capturas:** las 7 de `docs/prensa/capturas/`, de 1920×1080. Son las del juego sin títulos encima, que es lo que Steam prefiere.

**Tráiler:** `docs/store/video/trailer-horizontal.mp4`, en *Tráileres*.

**Requisitos del sistema**
- Mínimos:
  - Windows 10 de 64 bits (o Linux de 64 bits / SteamOS).
  - Procesador de doble núcleo de 2 GHz y 4 GB de RAM.
  - Cualquier placa de video con aceleración gráfica.
  - 500 MB de disco.
- Recomendados: lo mismo con 8 GB de RAM.

## Paso 4. Steam Cloud

*Steamworks › tu app › Configuración de la aplicación › Steam Cloud*:

1. **Cuota por usuario:** 10 MB. **Máximo de archivos:** 10.
2. En **Auto-Cloud**, agregá dos rutas raíz (*Root paths*):

   | Root | Subdirectory | Pattern | OS |
   |---|---|---|---|
   | `WinAppDataRoaming` | `TallerDeYamil/save` | `*.json` | Windows |
   | `LinuxXdgDataHome` | `TallerDeYamil/save` | `*.json` | Linux + SteamOS |

3. Guardá y tocá **Publicar** (*Publish*) en la pestaña de publicación de Steamworks.

## Paso 5. Clasificación y cuestionario de contenido

*Editar la página › Encuesta de contenido*:
- Sin violencia, sexo, lenguaje fuerte, drogas ni apuestas.
- Sin compras y sin interacción entre usuarios.
- **Contenido generado con IA:** decí la verdad sobre las ilustraciones; ver «Antes de empezar». El juego en sí (código, piezas, niveles, sonidos) es propio y no genera nada con IA mientras se juega.
- Si pide clasificaciones regionales (PEGI, USK, etc.), Steam usa el cuestionario IARC, igual que en Google Play: respondé igual que allá.

## Paso 6. Subir el juego (SteamPipe)

1. En GitHub, entrá a *Actions › Versión de escritorio (Steam)*, abrí la última corrida verde de `main` y bajá **taller-steam-windows** y **taller-steam-linux**. Descomprimí cada uno en su carpeta.
2. En Steamworks, *Instalación › Depósitos* (*Depots*): creá dos depósitos.
   - Uno para **Windows** (*OS: Windows*).
   - Otro para **Linux + SteamOS** (*OS: Linux*).
3. *Instalación › General* (opciones de lanzamiento):
   - **Windows:** ejecutable `TallerDeYamil.exe`, sistema operativo Windows.
   - **Linux:** ejecutable `TallerDeYamil`, argumentos `--no-sandbox`, sistema operativo Linux. En *Herramienta de compatibilidad para Linux*, elegí **Steam Linux Runtime 3.0 (sniper)**.
4. Bajá el **Steamworks SDK** desde *Steamworks › Documentación › SDK*. Adentro, en `tools/`, está **SteamPipeGUI** (Windows), que sube los depósitos sin escribir comandos:
   - App ID, y el ID de cada depósito con su carpeta.
   - Iniciá sesión con tu cuenta (te pide el código de Steam Guard) y tocá **Upload**.
5. En *SteamPipe › Compilaciones* (*Builds*) aparece la versión subida. Marcala para la rama **default** y tocá **Set build live**.
6. Probala: en tu biblioteca de Steam aparece el juego para instalar. Probalo en Windows y, si tenés, en la Steam Deck.

## Paso 7. Revisión y lanzamiento

1. En el panel de la app, completá la lista *Lista de comprobación de lanzamiento*. Cuando está todo en verde, tocá:
   - **Enviar para revisión** la página. Cuando la aprueban, publicala como «Próximamente».
   - **Enviar para revisión** el juego (la compilación).
2. Pasadas las 2 semanas en «Próximamente» y los 30 días desde el pago, aparece el botón **Lanzar** (*Release*). Tocalo.

## Después

- **Cada actualización:** push a `main` (subí `version` en `desktop/package.json` junto con la de `package.json`). Bajá los dos artefactos nuevos, subilos con SteamPipeGUI a los mismos depósitos y poné la compilación nueva en *default*.
- **Steam Deck:** Valve prueba el juego por su cuenta y le pone un sello («Verificado» o «Jugable»). El juego ya funciona con la pantalla táctil de la Deck. Para «Verificado» también piden que se pueda jugar con los controles físicos: si llega ese pedido, lo agregamos.
- **Logros de Steam:** el juego ya tiene logros propios. Conectarlos a Steam es opcional y se hace con el App ID (Steamworks SDK). Se puede sumar en una actualización.
