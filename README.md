# L4D2Center Enhanced Custom

Extensión de Chrome (Manifest V3) para **l4d2center.com** con tema personalizable, monitor de cola en vivo, Match History integrado, lista de Avoids, Favoritos, Notas y utilidades.

Basada en [L4D2Center-Enhanced](https://github.com/taaeee/L4D2Center-Enhanced) de `taaeee`.

## Funciones principales

- **Tema completo y Neón:** Preajustes de colores (incluyendo **Cian Neón**, **Verde Neón** y **Rosa Neón**), selector de colores, guardar/exportar/importar temas y **Borde Neón animado**.
- **Logo, Banner y Wallpaper personalizados:** Cambia el logo, el título/etiqueta superior, el fondo del panel Welcome (imagen o video `.mp4`/`.webm`), el wallpaper de toda la página (con **rotación automática** y **control de opacidad**) y **partículas animadas**. Los videos locales se guardan como Blob en IndexedDB, no como cadenas Base64 en la configuración.
- **Monitor de Cola en vivo:** Temporizador de tiempo en cola, actualización automática, agrupación de parties públicas, `SteamID64` visible, MMR Casual/Competitivo y estimado de calibración para unranked.
- **Match History y Stats:** Historial de tus últimas 50 partidas con filtros, winrate, racha, partidas jugadas hoy, horas jugadas y comparación de partidas en común (`con` / `contra`).
- **Avoids, Favoritos (`★`) y Notas (`📝`):** Alertas visuales y sonoras cuando entra un Avoid o Favorito a la cola, filtrado/resaltado en Global Chat, y exportar/importar listas en JSON.
- **AutoReady, Sonido y Notificaciones:** Auto-clic en Ready Up, volumen al 100%, sonido personalizado y notificación de escritorio al encontrar partida.
- **Bans y Mutes rediseñados:** dos modelos de filas tipo tarjeta seleccionables desde `Ajustes`, estados con indicadores semánticos fijos y controles adaptados. El fondo, las tarjetas, los bordes, el texto y los acentos heredan automáticamente el tema general; los estados de pausas (verde), no entró (amarillo), inactivo (azul) y fechas/tiempo (rojo) conservan sus colores.
- **Video optimizado:** Guardado binario en IndexedDB, migración automática de videos Base64 antiguos, precarga de metadatos, pausa en pestañas ocultas o cuando el banner queda fuera de pantalla, respeto por `prefers-reduced-motion` y `Save-Data`, y fallback cuando el archivo falla al reproducirse. Los botones `🎬 Banner` y `🌌 Wallpaper` aparecen en la página para subir archivos locales; el popup permanece para imágenes y URLs.
- **Modos extra:** **Modo Compacto**, **Modo Anti-Tilt (Ocultar MMR)** y **Modo Streamer**.

## Apariencia de Bans / Mutes

Entra a `https://l4d2center.com/bans/` o `https://l4d2center.com/mutes/` y abre **Ajustes** para seleccionar `Modelo 2 · Filas tipo tarjeta` o `Modelo 1 · Tarjetas amplias`. Los elementos principales siguen el tema general de la extensión automáticamente. Los colores de estado permanecen fijos para distinguir pausas (verde), no entró (amarillo), inactivo (azul) y tiempo/fecha (rojo).

## Atajos de teclado

- `Alt + H`: Abrir Match History
- `Alt + Q`: Refrescar cola al instante
- `Alt + C`: Enfocar el Global Chat

## Instalación en Chrome / Edge / Brave

1. Descarga el archivo `.zip` desde **Releases** (o descarga el repositorio) y descomprímelo en una carpeta.
2. Abre `chrome://extensions/` en tu navegador.
3. Activa el **Modo de desarrollador** (arriba a la derecha).
4. Haz clic en **Cargar descomprimida** y selecciona la carpeta `L4D2Center-Custom`.
5. Entra a `https://l4d2center.com/play.html` y recarga la página (`F5`).
