// Idioma ES/EN de la interfaz de la extensión. Usa el mismo ajuste que el popup (popupLang).
(function initI18n() {
  const PAIRS = `Ajustes|Settings
Posiciones|Positions
Opciones|Options
Cerrar opciones|Close options
Video de fondo|Background video
Elegir video de fondo|Choose background video
Pausar|Pause
Reanudar|Resume
Pausar / reanudar|Pause / resume
Restaurar posiciones|Reset positions
Barra superior|Top bar
Mostrar barra|Show bar
Tamaño|Size
Arrastrar paneles|Drag panels
Imán (alinear solos)|Magnet (auto-align)
Soltar todos|Unlock all
Fijar todos|Lock all
↻ Recargar posiciones|↻ Reload positions
Recargar posiciones (soltar + fijar)|Reload positions (unlock + lock)
Suelta y fija todos los paneles de una vez (reaplica posiciones)|Unlocks and locks all panels at once (reapplies positions)
Transparencia por panel (solidez)|Panel transparency (solidity)
Avisarme si mencionan|Notify me on mentions
Nombres|Names
tu nombre, apodo|your name, nickname
Desenfoque|Blur
Desenfoque:|Blur:
Opacidad|Opacity
Opacidad del panel:|Panel opacity:
Colores|Colors
Acento 1|Accent 1
Acento 2|Accent 2
Texto|Text
Fondo|Background
Banner Welcome|Welcome banner
Panel personal|Personal panel
Chat global|Global chat
Cola / Search for a Match|Queue / Search for a Match
Jugadores en cola|Players in queue
Colas|Queues
En Cola:|In queue:
En Partida:|In game:
En Cola|In queue
EN VIVO|LIVE
RECONECTANDO|RECONNECTING
Actualizando...|Updating...
Escaneando jugadores en cola...|Scanning players in queue...
Todas|All
Grupo en Party|Party group
Tu Party|Your party
Abrir Perfil|Open profile
Ver perfil|View profile
Perfil|Profile
📋 Copiar Perfil|📋 Copy profile
Arrastra para cambiar el tamaño (doble clic: tamaño original)|Drag to resize (double click: original size)
Clic para volver a mostrarlo|Click to show it again
Minimizar|Minimize
Restaurar|Restore
Minimizar (clic abajo a la izquierda para volver)|Minimize (click bottom left to restore)
Alternar menú ([)|Toggle menu ([)
Extensión|Extension
Calibrando|Calibrating
MMR en modo Casual|Casual MMR
MMR en modo Competitivo|Competitive MMR
Cargando estadísticas...|Loading stats...
Cargando historial desde L4D2Center...|Loading history from L4D2Center...
Victorias|Wins
Derrotas|Losses
Racha:|Streak:
Hoy:|Today:
Última:|Last:
Últimas:|Recent:
▶ Ver Demo|▶ Watch demo
Ver Match History y Stats (sin suscripción)|View Match History and Stats (no subscription)
Traduciendo…|Translating…
No se pudo traducir este mensaje.|Could not translate this message.
Parece que ya está en español.|It looks like it is already in Spanish.
✓ Copiado. Pégalo en la consola del juego.|✓ Copied. Paste it in the game console.
Copiar ID|Copy ID
Por defecto (L4D2Center)|Default (L4D2Center)
Escopeta (shotgun)|Shotgun
Subir icono|Upload icon
Aplicar|Apply
Restablecer|Reset
Cancelar|Cancel
Guardar|Save
Quitar|Remove
Partículas animadas|Animated particles
Nieve / partículas suaves sobre el fondo|Snow / soft particles over the background
Nombre del tema...|Theme name...
Pega el JSON aquí...|Paste the JSON here...
Subir imagen|Upload image
Subir imagen o video|Upload image or video
Subir wallpaper|Upload wallpaper
Subir audio|Upload audio
Subir GIF|Upload GIF
Fuente de texto de la página|Page font
Sonido Alerta Avoid / Favorito|Avoid / Favorite alert sound
Rotación de Wallpapers (1 URL por línea)|Wallpaper rotation (1 URL per line)
Apodo|Nickname
Exportar listas|Export lists
Importar listas|Import lists
Tema completo|Full theme
Exportar tema|Export theme
Importar tema|Import theme
Blur de paneles|Panel blur
Apagado|Off
Suave|Soft
Cristal|Glass
Intenso|Strong
Respaldo de ajustes|Settings backup
Descargar respaldo|Download backup
Solo tú lo verás, en este navegador.|Only you will see it, in this browser.
Buscador rápido|Quick search
Buscar .exe|Browse .exe`;

  const toEs = new Map(), toEn = new Map();
  for (const line of PAIRS.split("\n")) {
    const [es, en] = line.split("|");
    toEn.set(es, en);
    toEs.set(en, es);
  }

  // En la web solo se toca la interfaz de la extensión, nunca el chat ni lo de otros jugadores
  const inPopup = location.protocol === "chrome-extension:";
  const OWN = '[class*="l4d2"], [class*="qm-"], [class*="mh-"], [class*="queue-monitor"], [id^="l4d2"]';
  const SKIP = "#globalchat, script, style, textarea";
  let map = toEs;

  const own = (el) => el && !el.closest(SKIP) &&
    (inPopup || Boolean(el.closest(OWN) && el.closest(OWN) !== document.body && el.closest(OWN) !== document.documentElement));
  const swap = (value) => {
    const key = value.trim();
    return map.has(key) ? value.replace(key, () => map.get(key)) : value;
  };

  function translate(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!own(node.parentElement)) return;
      const next = swap(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (own(node)) {
      for (const name of ["title", "placeholder", "aria-label"]) {
        const value = node.getAttribute(name);
        if (value && swap(value) !== value) node.setAttribute(name, swap(value));
      }
    }
    node.childNodes.forEach(translate);
  }

  // <html> y <body> tienen clases l4d2c: se excluyen arriba para no abarcar toda la web
  chrome.storage.local.get("popupLang").then(({ popupLang }) => {
    map = popupLang === "en" ? toEn : toEs;
    translate(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "childList") r.addedNodes.forEach(translate);
        else translate(r.target);
      }
    }).observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ["title", "placeholder", "aria-label"],
    });
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.popupLang) return;
    map = changes.popupLang.newValue === "en" ? toEn : toEs;
    translate(document.body);
  });
})();
