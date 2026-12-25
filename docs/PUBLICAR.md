# Camino a la tienda (Android primero)

## 0. Publicar la versión 1.0, paso a paso

El juego, la app de Android, la ficha (es, en, pt-BR, fr, it), los gráficos y la política de privacidad ya están listos (versión **1.0.0**). Lo que sigue usa tus cuentas, así que lo tiene que hacer una persona. Los nombres de los menús de Play Console cambian seguido: si algo no coincide, buscá el más parecido.

### Paso 1. Cuenta de desarrollador de Google Play (una sola vez)

1. Entrá a **play.google.com/console** con la cuenta de Google que va a ser dueña de la app.
2. Elegí el tipo de cuenta:
   - **Personal**: alcanza con tu DNI. Google pide además una **prueba cerrada** antes de publicar (ver paso 6).
   - **Organización**: necesita número D-U-N-S, pero no pide la prueba cerrada.
3. Pagá los **USD 25** (pago único) y completá la verificación de identidad. Si te lo pide, verificá también un celular Android con la app de Play Console. La aprobación puede tardar unos días.

### Paso 2. Clave de firma y AAB (una sola vez)

1. Instalá Java si no lo tenés: viene con Android Studio, o bajá el **JDK 21** de adoptium.net.
2. En una terminal, en una carpeta **fuera** del proyecto:

```bash
keytool -genkeypair -v -keystore taller-subida.jks -alias taller -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 taller-subida.jks > clave-base64.txt     # Mac: base64 -i taller-subida.jks -o clave-base64.txt
```

   En Windows (PowerShell), la segunda línea es: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("taller-subida.jks")) > clave-base64.txt`.
   `keytool` pide dos contraseñas (puede ser la misma) y tus datos: nombre y país alcanzan.
3. En GitHub, en el repositorio del juego: *Settings › Secrets and variables › Actions › New repository secret*. Cargá estos cuatro:

   | Nombre | Valor |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | todo el contenido de `clave-base64.txt` |
   | `ANDROID_KEYSTORE_PASSWORD` | la contraseña del archivo |
   | `ANDROID_KEY_ALIAS` | `taller` |
   | `ANDROID_KEY_PASSWORD` | la contraseña de la clave |

4. Borrá `clave-base64.txt`. Guardá `taller-subida.jks` y las contraseñas en **dos lugares seguros**, por ejemplo un pendrive y un gestor de contraseñas. **Nunca** los subas al repositorio.
5. En GitHub: *Actions › App de Android › Run workflow*. Cuando termine (unos 10 minutos), bajá el artifact **`taller-aab-play`** y descomprimilo: adentro está el `.aab` para Google Play.

### Paso 3. Crear la app en Play Console

*Crear app*:
- **Nombre**: `El Taller de Yamil: Física`
- **Idioma predeterminado**: Español (Latinoamérica) – es-419
- **App o juego**: Juego
- **Gratis o pagada**: Gratis (no se puede cambiar después a paga)
- Aceptá las declaraciones.

### Paso 4. «Configurar tu app» (el panel de la consola)

| Formulario | Qué responder |
|---|---|
| Política de privacidad | `https://yamils.github.io/taller-yamil/privacidad.html` |
| Acceso a la app | Toda la funcionalidad está disponible sin restricciones |
| Anuncios | No, mi app no tiene anuncios |
| Clasificación del contenido | Correo `hola@yamilsantoro.com`, categoría Juego. Sin violencia, miedo, sexo, lenguaje fuerte, drogas, apuestas ni compras. Sin chat ni contenido compartido entre usuarios. Ubicación: no. |
| Público objetivo | Marcar 6-8, 9-12, 13-15, 16-17 y 18+. Si pregunta si atrae a chicos: sí. Así entra al programa **Familias**, que el juego ya cumple (sin anuncios, sin compras, sin datos). |
| Seguridad de los datos | No recolecta ni comparte datos. Si después activás Play Juegos, actualizalo según la sección 3.1. |
| Apps gubernamentales, financieras, de salud o de noticias | No |
| Categoría y contacto | Juego › **Educativos**; correo `hola@yamilsantoro.com`; sitio `https://yamils.github.io/taller-yamil/` |

### Paso 5. Ficha de la tienda

*Crecer › Presencia en la tienda › Ficha principal*:
1. Copiá el nombre, la descripción breve y la completa en español de `docs/store/FICHA.md`.
2. Subí los gráficos de `docs/store/play/`:
   - **Ícono**: `icono-512.png`
   - **Gráfico destacado**: `es/feature-graphic.png`
   - **Capturas de teléfono y de tablet**: las 7 de `es/`
3. Video (opcional): subí `docs/store/video/trailer-horizontal.mp4` a YouTube (público o no listado) y pegá el enlace.
4. *Administrar traducciones › Agregar idiomas*: **inglés (EE. UU.)**, **portugués (Brasil)**, **francés (Francia)** e **italiano (Italia)**, cada uno con sus textos de `FICHA.md` y sus gráficos (`en/`, `pt/`, `fr/` e `it/`). Si un idioma queda sin sus propios gráficos, Play muestra los del español.

### Paso 6. Prueba cerrada

Solo si la cuenta es personal. Si es de organización, podés ir directo al paso 7.

1. Antes, si querés probarla vos mismo enseguida: *Probar y lanzar › Prueba interna*. Subí el `.aab`, sumate como tester y la instalás desde la tienda en minutos.
2. *Probar y lanzar › Prueba cerrada › Crear pista*:
   - **Países**: los que quieras, por ejemplo Argentina y el resto de Latinoamérica.
   - **Testers**: una lista de correos de Gmail. Hacen falta **al menos 12** (familias amigas).
   - Cuando la consola lo pida, aceptá la **firma de apps de Google Play**.
3. *Crear versión*: subí el `.aab` y en las novedades pegá el texto de `FICHA.md`. *Revisar y lanzar*. La primera revisión tarda de horas a unos días.
4. Mandá a los testers el **enlace para unirse** (aparece en la pista). Cada uno lo abre con su cuenta, acepta y la instala desde Play.
5. Tienen que seguir anotados **14 días seguidos**. Pediles que jueguen varios días y te cuenten qué vieron (`PRUEBA_CON_ADULTOS.md`, `PRUEBA_CON_CHICOS.md`).
6. Si arreglamos algo durante la prueba: push a `main`, bajás el nuevo `taller-aab-play` y lo subís como versión nueva de la misma pista. El `versionCode` sube solo.

### Paso 7. Producción

1. Pasados los 14 días: *Panel › Solicitar acceso a producción*. Contestá el cuestionario sobre la prueba (cuántos testers, qué cambiaste).
2. Con el acceso aprobado: *Producción › Crear versión* (o *Promocionar versión* desde la prueba cerrada) › *Países* › *Revisar y lanzar*. La revisión de las apps de Familias puede tardar varios días.
3. Cuando aparezca en la tienda, avisame. Hay que volver a cargar `PLAY_URL` en `public/app.html` (la línea comentada) para que los QR de los imprimibles lleven a Google Play en los Android.

### Después

- Opcional: **Google Play Juegos** para guardar en la nube (sección 3.1).
- Cada actualización:
  1. Si trae algo que valga la pena contar, agregá una entrada **arriba** en `src/news.json`: un `id` nuevo (la fecha), hasta 3 novedades por perfil con ícono, título y texto en es/en/pt, y opcionalmente `who` (`kid` o `adult`) y `try` (adónde lleva «Probalo»). El juego se lo muestra una vez a quien ya jugaba, y `python3 scripts/store-listing.py docs/store/FICHA.md` arma con eso el texto de «Novedades» de la ficha. Un arreglo chico no necesita entrada.
  2. Subí `versionName` en `package.json` y `android/app/build.gradle`, push a `main`, y subí el nuevo `taller-aab-play` a Producción.

## 1. Nombre definitivo

El nombre es **El Taller de Yamil** (inglés: *Yamil’s Workshop*; portugués: *A Oficina do Yamil*): el taller es del Abuelo Yamil, el inventor que construyó a Chispa. Antes era "El Taller de Chispa", que queda como alternativa. Antes de gastar en diseño o marketing hay que elegir un nombre y confirmar que esté libre. Algunas alternativas originales:

| Nombre (es) | Nombre (en) | Comentario |
|---|---|---|
| El Taller de Chispa | Spark's Workshop | El actual; "Spark" es una palabra muy usada en apps, conviene sumarle algo distintivo |
| Chispa y el Gran Invento | Spark and the Great Invention | Cuenta la historia del juego |
| Inventópolis | Inventopolis | Corto, juega con "inventar"; hay que verificar que no exista |
| Villa Tornillo | Bolt Town | Toma el pueblo de la historia |

**Cómo verificar (gratis):**
1. Buscar el nombre en Google Play y en App Store.
2. INPI Argentina, clases 9 (software) y 41 (entretenimiento y educación): portal de búsqueda de marcas.
3. USPTO (EE. UU.) en TESS y EUIPO (Europa) en eSearch.
4. Disponibilidad del dominio (.com y .com.ar) y de los usuarios en redes.

Recién con eso, registrar la marca en las clases 9 y 41. Conviene asesorarse con un agente de la propiedad industrial.

## 2. Empaquetar para Android (Capacitor)

La app de Android ya está armada en la carpeta `android/` (con Capacitor 8): ícono, pantalla de inicio, juego siempre acostado (horizontal), pantalla completa sin barras del sistema y sin copia en la nube de los datos de los chicos. Lo único que falta es compilarla en tu computadora, porque eso necesita Android Studio.

### 2.1. Preparar la compu (una sola vez)

1. Instalá **Node.js 22 o más nuevo** (desde nodejs.org, la versión "LTS").
2. Instalá **Android Studio** desde developer.android.com/studio. La primera vez que lo abras, aceptá todo lo que propone el asistente (*Standard*): baja el SDK de Android y lo necesario para compilar. Tarda un rato.
3. En una terminal, dentro de la carpeta del proyecto:

```bash
npm install            # baja las dependencias (incluye Capacitor)
npm run android:sync   # compila el juego y lo copia adentro de la app
npm run android:open   # abre el proyecto android/ en Android Studio
```

La primera vez, Android Studio tarda varios minutos en "sincronizar Gradle" (abajo se ve una barrita). Esperá a que termine antes de tocar nada. Si te ofrece actualizar el *Android Gradle Plugin*, podés decirle que no.

**Cada vez que cambies algo del juego**, volvé a correr `npm run android:sync` antes de compilar: la app lleva adentro una copia del juego y no se actualiza sola.

### 2.2. Probar en la tablet (o el celular)

1. **Activar las opciones de desarrollador**: en la tablet, *Ajustes → Acerca del dispositivo* (o *Acerca de la tablet*) → *Información de software* → tocá **7 veces seguidas** *Número de compilación*. Te pide el PIN y avisa "Ahora sos desarrollador".
2. **Activar la depuración USB**: *Ajustes → Sistema → Opciones de desarrollador* (en Samsung aparece al final de *Ajustes*) → prendé **Depuración USB**.
3. Conectá la tablet a la compu con el cable USB. En la tablet aparece "¿Permitir la depuración USB?": marcá *Permitir siempre desde esta computadora* y aceptá.
4. En Android Studio, arriba, elegí la tablet en la lista de dispositivos y tocá **Run ▶** (el triángulo verde). La app se instala y se abre sola.

Si la tablet no aparece en la lista: probá otro cable (algunos solo cargan), cambiá el modo USB a *Transferencia de archivos* y volvé a aceptar el aviso de depuración.

Qué revisar en la tablet: que arranque acostado y sin barras arriba ni abajo (deslizando desde el borde aparecen un momento y se vuelven a esconder), que suene y vibre, que el botón Atrás no cierre el juego, que en el menú ⚙️ **no** aparezcan "Instalar en la tablet" ni "Pantalla completa" (en la app no hacen falta), y que *Copia de seguridad → Guardar copia* abra el menú de compartir de Android para elegir dónde guardarla (Archivos, Drive, un chat con uno mismo…). Recuperar una copia usa el selector de archivos de Android.

### 2.3. Versión para Google Play (archivo AAB firmado)

1. **Subí el número de versión** en `android/app/build.gradle`:
   - `versionCode`: un número entero que **tiene que ser mayor** en cada actualización que subas (1, 2, 3…). Google Play rechaza un AAB con un número ya usado.
   - `versionName`: lo que ve la gente en la tienda ("1.0", "1.1"…).
2. `npm run android:sync` (para que lleve la última versión del juego).
3. En Android Studio: **Build → Generate Signed App Bundle or APK… → Android App Bundle**.
4. La primera vez, en *Key store path* tocá **Create new…** y creá la **clave de firma** (un archivo `.jks`): elegí dónde guardarlo, poné contraseñas y tu nombre. Después *Next → release → Create*.
5. El archivo queda en `android/app/release/app-release.aab`. Ese es el que se sube a Play Console.

**La clave de firma (`.jks`) y sus contraseñas son lo más importante de todo**: guardalas en dos lugares seguros (por ejemplo un pendrive y un gestor de contraseñas). Sin ellas no vas a poder publicar actualizaciones. **Nunca la subas al repositorio** (el `.gitignore` ya ignora `*.jks`, `*.keystore` y `keystore.properties`). Recomendado: al crear la app en Play Console, aceptá la *Firma de apps de Google Play*; así, si algún día perdés la clave, Google puede ayudarte a cambiarla.

### 2.4. Formularios de Play Console para una app infantil

- [ ] **Público objetivo y contenido**: marcar 6–8, 9–12, 13–15, 16–17 y 18+ (público mixto). Como incluye chicos, rige la política de **Familias** (*Diseñado para familias*): el juego ya la cumple: es gratis, sin anuncios, sin compras y sin datos. La pregunta «¿Quién va a jugar?» del primer ingreso es neutral (las dos opciones se ven iguales y ninguna viene marcada) y se toma tal cual la responde la persona (no hay verificación de edad: solo adapta la interfaz y los recordatorios de pausa). Confirmar igual los requisitos vigentes en la consola.
- [ ] **Anuncios**: "No, mi app no tiene anuncios".
- [ ] **Seguridad de los datos**: no hace falta cuenta y, de base, todo queda en el dispositivo. Si se activa Google Play Juegos (sección 3.1), declarar el progreso del juego como dato opcional. (No hay SDKs de terceros: ni analíticas, ni anuncios, ni Firebase).
- [ ] **Clasificación de contenido** (cuestionario IARC): sin violencia, sin compras, sin chat ni contenido de usuarios compartido.
- [ ] **Política de privacidad**: la URL de `privacidad.html` (ver sección 3).
- [ ] **Acceso a la app**: "Toda la funcionalidad está disponible sin restricciones" (no hay login ni contenido pago).
- [ ] **Permisos**: la app pide solo `INTERNET` (Capacitor la necesita para mostrar el juego dentro de la app; el juego no se conecta a nada y funciona en modo avión) y `VIBRATE` (vibración, que se puede apagar en Ajustes). Ningún permiso de almacenamiento, cámara, ubicación ni ID de publicidad.
- [ ] **Ficha de la tienda**: textos de `docs/store/FICHA.md` y capturas de la sección 3, ícono de 512×512 (`public/icon-512.png`) y gráfico destacado de 1024×500.
- [ ] Primero subir a **Prueba interna** (o cerrada) y probar la versión instalada desde la tienda antes de pasar a Producción. Las cuentas personales nuevas de Play Console piden una prueba cerrada antes de poder publicar (al momento de escribir esto: al menos 12 testers durante 14 días; revisá lo que pida Play Console).

### 2.5. Detalles técnicos (para quien mantenga el proyecto)

- Nombre de paquete (identificador permanente en Google Play, **no se puede cambiar después de la primera subida**): **`taller.yamil`**, el que quedó registrado en Play Console. Está en `capacitor.config.json` (`appId`), `android/app/build.gradle` (`applicationId`) y `android/app/src/main/res/values/strings.xml`. El código Java sigue en el paquete `com.tallerdeyamil.app` (`namespace` de `build.gradle`, `android/app/src/main/java/com/tallerdeyamil/app/`): es interno y no tiene por qué coincidir. La versión de iPhone conserva su propio identificador, `com.tallerdeyamil.app`.
- Orientación: `android:screenOrientation="sensorLandscape"` en `AndroidManifest.xml`. Pantalla completa: `MainActivity.java` esconde las barras del sistema.
- Copias en la nube: `allowBackup="false"` y `res/xml/data_extraction_rules.xml` (en Android 12+ solo se permite pasar los datos de un teléfono a otro directamente, al configurar un equipo nuevo). Para guardar el progreso está la copia de seguridad del juego.
- Íconos y pantalla de inicio: generados desde `public/icon-512.png` e `icon-maskable-512.png` con `python3 scripts/android-icons.py` (necesita Pillow). Los PNG ya están en el repo; solo hay que volver a correrlo si cambia el ícono.
- Dentro de la app no se registra el service worker (los archivos ya están adentro) y los botones de instalar/pantalla completa se esconden (`src/native.ts`). La copia de seguridad usa `@capacitor/filesystem` + `@capacitor/share`, y la vibración `@capacitor/haptics`; se cargan solo dentro de la app, la versión web no los descarga.
- Botón Atrás de Android: lo maneja `@capacitor/app` (sin código propio): si se abrió una página dentro de la app (por ejemplo la política de privacidad) vuelve al juego; si no, no hace nada, para que un chico no cierre el juego sin querer (se sale con el botón Inicio).
- Versiones fijas: `@capacitor/core`, `cli` y `android` 8.4.3; `app` 8.1.2; `filesystem` 8.1.5; `share` 8.0.3; `haptics` 8.0.2; `splash-screen` 8.0.2. Capacitor 8 usa Java 21 (viene con Android Studio) y Android 7.0 (API 24) como mínimo.
- **No verificado todavía**: la compilación con Gradle y la prueba en un dispositivo real (se preparó en una máquina sin Android SDK). Lo que sí se verificó: `npx cap sync android` funciona, los XML son válidos, y en el navegador simulando la app se esconden los botones y la copia cae al código de texto si falla compartir.

### 2.6. Sin Android Studio: la app se arma sola en GitHub

Cada vez que se publica (push a `main`), el flujo **App de Android** (`.github/workflows/android.yml`) compila la app en GitHub:

- **APK de prueba** (siempre): en GitHub › *Actions* › *App de Android* › la última corrida › *Artifacts* › `taller-apk-prueba`. Bajalo en el celular, descomprimilo y abrí el `.apk` (Android pide permitir "instalar apps de origen desconocido" para el navegador o el administrador de archivos). Sirve para probar la app nativa sin cables.
- **AAB firmado para Google Play** (cuando cargues la clave): artifact `taller-aab-play`. El `versionCode` es el número de corrida, así que cada AAB que subas es mayor que el anterior.

Para que firme, creá la clave **una sola vez** en tu compu (Java ya viene con Android Studio, o instalá un JDK):

```bash
keytool -genkeypair -v -keystore taller-subida.jks -alias taller -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 taller-subida.jks > clave-base64.txt     # en Mac: base64 -i taller-subida.jks -o clave-base64.txt
```

y cargá cuatro *secrets* en GitHub › *Settings* › *Secrets and variables* › *Actions*: `ANDROID_KEYSTORE_BASE64` (el contenido de `clave-base64.txt`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`taller`) y `ANDROID_KEY_PASSWORD`. Después borrá `clave-base64.txt` y guardá el `.jks` y las contraseñas en dos lugares seguros. En Play Console dejá activada la **firma de apps de Google Play**: esa clave pasa a ser solo la "clave de subida", y si algún día se pierde, Google permite cambiarla.

## 3. Ficha de Google Play

Los textos (nombre, descripción breve y completa y novedades) en español, inglés y portugués de Brasil están en **`docs/store/FICHA.md`**, ya controlados contra los límites de Google Play. Para cambiarlos, editá `scripts/store-listing.py` y corré `python3 scripts/store-listing.py docs/store/FICHA.md`.

**Categoría**: Educación. **Público**: mixto, chicos y adultos → programa *Diseñado para familias*.

**Precio**: gratis, sin compras dentro de la app (decisión de diciembre de 2026).

### 3.1. Guardar en Google Play Juegos (opcional)

En la app de Android, un adulto puede guardar el avance de todos los jugadores del dispositivo en su cuenta de Google Play Juegos. Está en «Copia de seguridad», protegido por la pregunta para adultos. El código está en `src/cloud.ts`, `src/ui/backup.ts` y `android/app/src/main/java/com/tallerdeyamil/app/PlayGamesPlugin.java`. Mientras no se cargue el identificador del proyecto, la opción no aparece y el SDK de Play Juegos ni arranca.

**Por qué así:** el juego es para chicos y adultos. Las reglas de Google permiten ofrecer Google Play Juegos en esos casos solo como **opcional**, nunca obligatorio ni al alcance de un chico solo; las apps solo para chicos no lo pueden usar.

**Para activarlo:**
1. Play Console › *Crecer* › *Play Games Services* › *Configuración y administración* › **Crear proyecto de Play Games Services**, vinculado a la app.
2. En *Credenciales*, crear una credencial de Android con el nombre del paquete `taller.yamil` y la huella SHA-1 de la **clave de firma de apps de Google Play** (Play Console › *Integridad de la app*). Si probás con una versión instalada fuera de Play, sumá también la SHA-1 de esa clave.
3. En *Propiedades*, activar **Partidas guardadas** (*Saved games*).
4. Copiar el **ID del proyecto** (un número largo) y cargarlo en GitHub › *Settings* › *Secrets and variables* › *Actions* › pestaña **Variables** con el nombre `PLAY_GAMES_APP_ID`. La siguiente compilación ya lo incluye.
5. Publicar los cambios de Play Games Services (para probar antes, sumá tu cuenta como *tester* del proyecto).

**Formularios:**
- *Seguridad de los datos*: declarar **Actividad en la app › Otro contenido generado por el usuario (progreso del juego)**. Es recolectado, opcional, se usa para la funcionalidad de la app, no se comparte, va cifrado en tránsito y el usuario lo puede borrar (apagando la opción o desde Play Juegos).
- *Público objetivo*: aclarar que el inicio de sesión es opcional y solo lo ve un adulto, detrás de la pregunta para adultos.

**Gráficos listos para subir** (en `docs/store/play/`):
- Capturas con títulos (1920×1080), una carpeta por idioma: `es/`, `en/` y `pt/`, de `01-portada.png` a `07-cuaderno.png`. Cada idioma de la ficha lleva las suyas. Muestran el juego real; el título de arriba es un agregado. Sin el nombre de los chicos (se usó un jugador de ejemplo).
- Imagen destacada (1024×500): `<idioma>/feature-graphic.png`.
- Ícono de la ficha (512×512): `icono-512.png`. El mismo dibujo es el ícono de la app web y de Android.
  - El original está en `docs/store/arte/icono-fuente-1024.png`, y se eligió entre tres propuestas de Canva (diciembre de 2026). Cumple las pautas de Google Play:
    - cuadrado completo, sin transparencia ni esquinas propias (Google aplica la máscara y la sombra);
    - un solo personaje grande que llena el cuadro, con mirada a cámara y una expresión que contagia;
    - colores muy saturados, que se distinguen del azul de la mayoría de los juegos infantiles;
    - sin texto ni sellos como «gratis» o «nuevo» (las políticas de Play no los permiten en el ícono);
    - se entiende a 48 px y entra en la máscara redonda.
  - Para cambiarlo: reemplazar la fuente, regenerar `public/icon-*.png` y `docs/store/play/icono-512.png` desde ella, y correr `python3 scripts/android-icons.py` (si cambia el color del borde, actualizar `ICON_BG` ahí y en `android/app/src/main/res/values/ic_launcher_background.xml`).
- Portada del tráiler: `portada-video.png`.
- Las capturas sin títulos están en `docs/prensa/capturas/`.

**Política de privacidad**: `https://yamils.github.io/taller-yamil/privacidad.html` (ya publicada, con el correo de contacto).

**Cuestionarios de la tienda**: clasificación de contenido (sin violencia ni compras), seguridad de los datos ("no se recolectan datos") y público objetivo.

## 4. Tráiler de 30 segundos (guion)

| Seg. | Imagen | Texto / voz |
|---|---|---|
| 0–3 | Portada con el invento en vivo | Chispa: "¡Hola, inventor! ¿Armamos algo loco?" |
| 3–8 | Se arrastra una tabla, se gira con dos dedos | "Arrastrá, girá, estirá…" |
| 8–14 | Cadena de dominós que prende la lámpara | "…y mirá qué pasa." |
| 14–19 | Rayo de luz rebotando en espejos, engranajes girando | "Luz, agua, imanes, cohetes." |
| 19–24 | Cuaderno: un experimento se revela | "Cada invento te enseña algo nuevo." |
| 24–28 | Escena de la Fiesta de las Chispas | "¡Ayudá a Chispa a terminar el Gran Invento!" |
| 28–30 | Logo + "Sin anuncios · Funciona sin conexión" | — |

Las tomas se pueden grabar con el propio botón **🎬 Grabar** del juego, o con la grabación de pantalla de la tablet.

## 5. Antes de lanzar

- [ ] Probar con 5 a 10 chicos que no conozcan el juego (ver `PRUEBA_CON_CHICOS.md`).
- [ ] Nombre definitivo verificado y marca en trámite.
- [ ] Correo de contacto en la política de privacidad.
- [ ] Revisión de textos en inglés por un hablante nativo.
- [ ] Prueba en al menos dos tablets Android y un celular.
- [x] Precio: gratis y completo, sin anuncios ni compras (ver `COMERCIALIZACION.md`). En Play Console se elige «Gratis» y no se puede cambiar a paga después.
- [x] **Reinicio a v1.0.** Como en la tienda todavía no hay jugadores con partidas guardadas, la primera publicación en Android arranca todo desde cero:
  - `CONTENT_VERSION` vuelve a `1` en `src/storage.ts` (sin la oferta de «empezar de nuevo», que solo tiene sentido para quien ya jugaba), y los `contentV` fijos de las pruebas (`grep -rn contentV e2e tests`; las capturas y el tráiler lo toman solos) pasan a `1`.
  - `version` `1.0.0` en `package.json` y `versionName "1.0.0"` en `android/app/build.gradle`. El `versionCode` no hace falta tocarlo: lo pone GitHub (número de corrida) y a Play solo le importa que suba.
  - `src/news.json` queda con una sola entrada: la de la versión 1.0.

## 6. Control automático de pantallas

Cada vez que se publica (push a `main`), el flujo de GitHub Pages corre `npm run e2e` antes de subir el sitio: una prueba con Playwright (carpeta `e2e/`) abre cada pantalla y cada ventana (bienvenida, tutorial, portada, mundos, niveles, ficha, juego, victoria, cuaderno, tienda, ajustes, familias, taller libre) en 740×360, 915×412, 844×390 y 1280×800, y falla si la página necesita scroll, si una pantalla o ventana scrollea por dentro o si algún botón queda fuera de la pantalla; también revisa que en un celular vertical el juego pida girar el dispositivo. Si falla, no se publica, y las capturas de lo que falló quedan como artefacto `e2e-fit-results` del flujo. Para correrlo en la compu: `npx playwright install chromium` una vez y después `npm run e2e` (o `npm run e2e -- --project=740x360` para un solo tamaño); si ya hay un Chromium instalado, se puede usar con `PW_CHROMIUM=/ruta/a/chrome npm run e2e`.
