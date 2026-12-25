# Piezas gráficas de la tienda y la prensa

Se regeneran desde el juego real (con las fuentes y la paleta del juego). Orden:

1. `npx vite --port 5173` (en otra terminal) y `node scripts/store-art/storeshots.cjs <carpeta> <es|en|pt|fr|it>`: capturas 1920×1080 del juego con un jugador de ejemplo y sin la dedicatoria (no aparecen los nombres de la familia).
2. Copiar esas capturas a `docs/prensa/capturas/` (en JPG).
3. `node scripts/store-art/captioned.cjs <carpeta> docs/store/play/<idioma> <idioma>` (una vez por idioma): capturas con títulos para Google Play.
4. `node scripts/store-art/feature.cjs docs/store/art/feature-art.jpg docs/store/play/<idioma>/feature-graphic.png <idioma>`: imagen destacada (dibujo de Canva + el logo de docs/logo).
5. `node scripts/store-art/steam.cjs <es|en>`: cápsulas y gráficos de biblioteca de Steam en `docs/store/steam/<idioma>/` (dibujo de Canva + logo; el héroe va sin logo).
6. `node scripts/store-art/marketing.cjs`: póster y publicaciones en `docs/prensa/`. El póster y la publicación para familias llevan el QR.

**Sin computadora**: cada pull request que toca estos scripts arma solo las capturas con títulos y la imagen destacada en los cinco idiomas (GitHub › Actions › *Revisión de cambios* › artifact `graficos-play`). También se puede correr a mano desde *Run workflow*.

Los imprimibles (diplomas, cuaderno, colorear, stickers) se arman con `npx vite-node scripts/gen-printables.ts` y también llevan el QR.

**El QR** apunta siempre a `public/app.html` (`QR_URL` en `src/share.ts`): una página propia que reenvía a la presentación o, cuando exista, a Google Play (completar `PLAY_URL` adentro de ese archivo). Así lo impreso nunca queda viejo. Si algún día el juego cambia de dirección (un dominio propio), hay que dejar una redirección desde la dirección actual o reimprimir.
