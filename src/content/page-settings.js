// Panel de ajustes dentro de la página + ordenar/ocultar secciones
(function initPageSettings() {
  // Busca el recuadro completo a partir de su título visible
  const cache = {};
  function boxByTitle(key, title, hasContent) {
    const cached = cache[key];
    if (cached?.isConnected && cached.querySelector(hasContent)) return cached;
    delete cache[key];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!title.test(node.textContent.trim())) continue;
      if (node.parentElement.closest("header, nav, a, .l4d2c-settings, .l4d2c-drag-handle")) continue;
      for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) {
        if (up.querySelector(hasContent)) return (cache[key] = up);
      }
    }
    return null;
  }

  const SECTIONS = {
    bar: ["Barra superior", "header.header"],
    // newlook existe antes de que main.js añada .l4d2c-hero-enhanced
    welcome: ["Banner Welcome", () =>
      document.querySelector(".l4d2c-hero-enhanced") || document.querySelector("div.newlook")],
    panel: ["Panel personal", "#l4d2-enhanced-personal-panel"],
    chat: ["Chat global", () => {
      const root = document.querySelector("#globalchat");
      if (!root) return null;
      // El panel es el ancestro que tiene el título y la lista, nunca la lista sola.
      // Flotar #globalchat lo saca de la tarjeta y el chat desaparece.
      for (let up = root.parentElement; up && up !== document.body; up = up.parentElement) {
        const titled = [...up.children].some((child) => /^global chat$/i.test(child.textContent.trim()));
        if (!titled) continue;
        const r = up.getBoundingClientRect();
        if (r.width >= 180 && r.height >= 80) return up;
      }
      return root.parentElement;
    }],
    queue: ["Cola / Search for a Match", "#playerpanel"],
    monitor: ["Jugadores en cola", "#l4d2-queue-monitor"],
    players: ["Players", () => boxByTitle("players", /^players$/i, 'a[href*="steam_id="]') || document.querySelector(".players")],
    streams: ["Streams", ".broad, .broadcasts"],
  };
  let layout = { hidden: [], floats: {}, min: [], alpha: {}, coordinateSpace: "viewport" };
  let panel = null, timer = null;
  let layoutSaveTimer = null;
  let saveQueue = Promise.resolve();
  // No guardar hasta haber leído chrome.storage. Si no, F5 o una pestaña en
  // segundo plano escribe el layout vacío y borra las posiciones fijadas.
  let layoutReady = false;
  // Cache estable de nodos: la web redibuja y el finder del chat puede devolver
  // otro ancestro; sin cache se sueltan estilos y al F5 parece "desconfigurado".
  const findCache = {};

  const resolveSection = (id) => {
    const target = SECTIONS[id][1];
    return typeof target === "function" ? target() : document.querySelector(target);
  };

  const find = (id) => {
    const cached = findCache[id];
    // Preferir el nodo que ya está flotando (misma identidad) mientras siga en el DOM
    // y contenga lo esencial (p. ej. #globalchat dentro del chat).
    if (cached?.isConnected) {
      if (id === "chat") {
        if (cached.querySelector("#globalchat") || cached.id === "globalchat") return cached;
      } else if (id === "queue") {
        if (cached.id === "playerpanel" || cached.querySelector("#playerpanel")) return cached;
      } else if (id === "monitor") {
        if (cached.id === "l4d2-queue-monitor" || cached.querySelector("#l4d2-queue-monitor")) return cached;
      } else if (id === "panel") {
        if (cached.id === "l4d2-enhanced-personal-panel" || cached.querySelector("#l4d2-enhanced-personal-panel")) return cached;
      } else if (id === "welcome") {
        if (
          cached.classList?.contains("l4d2c-hero-enhanced") ||
          cached.classList?.contains("newlook") ||
          cached.matches?.("div.newlook") ||
          cached.querySelector?.(".l4d2c-hero-enhanced, div.newlook")
        ) return cached;
      } else if (id === "bar") {
        if (cached.matches?.("header.header") || cached.querySelector("header.header")) return cached;
      } else {
        return cached;
      }
      // Si el cache ya no contiene el contenido clave, invalidar
      if (cached.classList?.contains("l4d2c-floating")) return cached;
    }
    const el = resolveSection(id);
    if (el) findCache[id] = el;
    else delete findCache[id];
    return el || null;
  };
  // localStorage es síncrono: sobrevive a un F5 inmediato. chrome.storage
  // a veces no termina de escribir si recargas justo tras Fijar/arrastrar.
  const LS_KEY = "l4d2c_pageLayout";
  const writeLocalLayout = (layoutObj) => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(layoutObj));
    } catch (error) {
      console.warn("L4D2 Custom: no se pudo guardar layout en localStorage:", error);
    }
  };
  const readLocalLayout = () => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  };

  // Serializa las escrituras y guarda una copia independiente del objeto.
  // Evita que dos eventos rápidos (arrastre, resize, cambio de tema) se pisen.
  const save = (data) => {
    let snapshot;
    try {
      snapshot = JSON.parse(JSON.stringify(data));
    } catch (error) {
      console.warn("L4D2 Custom: no se pudo preparar la configuración para guardar:", error);
      return Promise.resolve(false);
    }
    // Siempre escribir pageLayout en localStorage al momento (antes del F5).
    if (snapshot.pageLayout && typeof snapshot.pageLayout === "object") {
      writeLocalLayout(snapshot.pageLayout);
    }
    saveQueue = saveQueue
      .catch(() => {})
      .then(() => chrome.storage.local.set(snapshot))
      .then(() => true)
      .catch((error) => {
        console.warn("L4D2 Custom: error guardando la configuración:", error);
        return false;
      });
    return saveQueue;
  };
  const saveLayout = () => {
    writeLocalLayout(layout);
    return save({ pageLayout: layout });
  };
  function scheduleLayoutSave() {
    if (!layoutReady) return;
    // Escritura síncrona en cada movimiento (no esperar al debounce de chrome).
    writeLocalLayout(layout);
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = setTimeout(() => {
      layoutSaveTimer = null;
      if (!layoutReady) return;
      void saveLayout();
    }, 180);
  }
  function flushLayoutSave() {
    if (!layoutReady) return Promise.resolve(false);
    writeLocalLayout(layout);
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = null;
    return saveLayout();
  }

  // Secciones presentes, en el orden en que se ven
  function present() {
    return Object.keys(SECTIONS)
      .filter(find)
      .sort((a, b) => (find(a).compareDocumentPosition(find(b)) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  // Minimizado: solo queda la barra, en el mismo sitio
  const isMini = (id) => Boolean(layout.min?.includes(id) && layout.floats?.[id]);

  // Tamaño de la barra superior en %
  function applyBar() {
    const bar = document.querySelector("header.header");
    for (const child of bar?.children || []) child.style.zoom = layout.barSize ? `${layout.barSize}%` : "";
  }

  // Panel de partida / crear-unirse a party: los flotantes no deben taparlo
  function findPartyUiRoot() {
    const text = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();
    // Ignora el chat (alguien puede escribir "join party") y lo que no se ve
    const usable = (el) => el.getClientRects().length && !el.closest("#globalchat, .chat-content");
    const buttons = (root, re) =>
      [...root.querySelectorAll("button, a, [role='button'], .btn")].some((b) => re.test(text(b)));

    // Señal principal: la casilla "Invite Code". No depende de cómo esté armado el título.
    const invite = [...document.querySelectorAll("input")].find(
      (i) => usable(i) && /invite|invitaci[oó]n/i.test(i.placeholder || ""),
    );
    for (let root = invite?.parentElement; root && root !== document.body; root = root.parentElement) {
      const t = text(root);
      if (/(create|crear)/i.test(t) && /(join party|unirse a)/i.test(t) && /(create party|crear)/i.test(t)) {
        console.debug("L4D2 Custom 3.74: ventana de party detectada");
        return root;
      }
    }

    // Solo el título completo de la ventana, no el botón "Create Party" de la web
    const title = [...document.querySelectorAll("h1, h2, h3, h4, h5, div, span, p, strong, b")].find(
      (el) => /^(create or join( a)? party|crear o unirse( a)?( una)? party)$/i.test(text(el)) && usable(el),
    );
    if (title) {
      // La tarjeta es el primer contenedor que ya incluye los botones Create y Join
      for (let root = title.parentElement; root && root !== document.body; root = root.parentElement) {
        if (buttons(root, /^(create|crear)$/i) && buttons(root, /^(join|unirse)$/i)) return root;
      }
      return title.parentElement;
    }
    // Panel de party cuando ya estás dentro de una
    const priv = document.querySelector(".private");
    return priv && usable(priv) && priv.getBoundingClientRect().height > 120 ? priv : null;
  }

  // Oculta lo que se cruce con la ventana de party. El z-index solo no basta si
  // un contenedor de la web encierra la ventana en una capa inferior.
  function hideOverParty(partyRoot) {
    const card = partyRoot?.getBoundingClientRect();
    const covering = new Set();
    if (card) {
      const targets = [...Object.keys(SECTIONS).map(find), document.querySelector("#globalchat")];
      for (const el of targets) {
        if (!el || el.contains(partyRoot) || partyRoot.contains(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.left < card.right && r.right > card.left && r.top < card.bottom && r.bottom > card.top) {
          covering.add(el);
        }
      }
    }
    document.querySelectorAll(".l4d2c-party-hide").forEach((el) => {
      if (!covering.has(el)) el.classList.remove("l4d2c-party-hide");
    });
    covering.forEach((el) => el.classList.toggle("l4d2c-party-hide", true));
  }

  function yieldToMatch() {
    const queue = find("queue");
    if (queue && queue.classList.contains("l4d2c-match-space") !== isMatch(queue)) place("queue");
    const close = [...document.querySelectorAll("button, a")].find(
      (b) => /^\s*close panel\s*$/i.test(b.textContent) && b.getClientRects().length,
    );
    const partyRoot = findPartyUiRoot();
    const blocking = close || partyRoot;
    document.body.classList.toggle("l4d2c-match-open", Boolean(blocking));
    document.body.classList.toggle("l4d2c-party-open", Boolean(partyRoot));
    for (const id of Object.keys(SECTIONS)) {
      const el = find(id);
      if (!el) continue;
      const floating = el.classList.contains("l4d2c-floating");
      const owns = Boolean(
        (close && el.contains(close)) || (partyRoot && (el === partyRoot || el.contains(partyRoot)))
      );
      // Si la partida/party se dibuja dentro de un panel, ese se queda y pasa al frente
      el.classList.toggle("l4d2c-under-match", Boolean(blocking) && floating && !owns);
      el.classList.toggle("l4d2c-has-match", Boolean(blocking) && floating && owns);
    }
    hideOverParty(partyRoot);
    // Subir el panel de party por encima de los flotantes
    if (partyRoot && partyRoot.isConnected) {
      partyRoot.classList.toggle("l4d2c-party-surface", true);
      partyRoot.style.setProperty("z-index", "10000", "important");
      const pos = getComputedStyle(partyRoot).position;
      if (pos === "static") {
        partyRoot.style.setProperty("position", "relative", "important");
      }
      partyRoot.style.setProperty("isolation", "isolate", "important");
    }
    document.querySelectorAll(".l4d2c-party-surface").forEach((el) => {
      if (el !== partyRoot) {
        el.classList.remove("l4d2c-party-surface");
        el.style.removeProperty("z-index");
        el.style.removeProperty("isolation");
      }
    });
  }

  function apply() {
    applyBar();
    // Quita marcas de elementos que ya no son el panel (la web los redibuja)
    const targets = Object.keys(SECTIONS).map((id) => [id, find(id)]);
    for (const [id, el] of targets) {
      el?.classList.toggle("l4d2c-hidden-section", layout.hidden.includes(id) || isMini(id));
    }
    placeAll();
  }

  // Paneles flotantes: cada uno se mueve con su barra y se redimensiona por la esquina
  const handles = {};
  const HANDLE = 30;
  const CHAT_MIN_H = 240;
  const shown = {};

  // Un ancestro con blur o transform desplazaría el panel fijo respecto a su barra
  function unclip() {
    document.querySelectorAll(".l4d2c-unclip").forEach((el) => el.classList.remove("l4d2c-unclip"));
    document.querySelectorAll(".l4d2c-floating").forEach((el) => {
      // No marcar html ni body: quitarles transform/overflow rompe la grilla al recargar.
      for (let up = el.parentElement; up && up !== document.body && up !== document.documentElement; up = up.parentElement) {
        up.classList.add("l4d2c-unclip");
      }
    });
  }
  const floatsOf = () => (layout.floats ||= {});

  // Los paneles movidos no dejan un bloque vacío en su posición anterior.
  // La versión anterior reservaba un "ghost" del mismo tamaño y desperdiciaba
  // grandes zonas de la página incluso cuando el panel ya estaba flotando.
  let legacyGhostsCleaned = false;
  function reserve(id, el, pos, on) {
    if (!legacyGhostsCleaned) {
      document.querySelectorAll(".l4d2c-ghost").forEach((ghost) => ghost.remove());
      legacyGhostsCleaned = true;
    }
    // La cola respeta el orden personalizado cuando el usuario ha soltado paneles.
    const hasFloats = Object.entries(floatsOf()).some(([section, value]) =>
      Boolean(value && !layout.hidden.includes(section) && find(section))
    );
    if (hasFloats) document.documentElement.dataset.l4d2cLayout = "custom";
    else delete document.documentElement.dataset.l4d2cLayout;
  }

  const mounted = {};
  function release(el) {
    if (!el) return;
    el.classList.remove("l4d2c-floating", "l4d2c-locked", "l4d2c-sized", "l4d2c-hidden-section", "l4d2c-alpha");
    [...el.classList].forEach((name) => {
      if (name.startsWith("l4d2c-float-")) el.classList.remove(name);
    });
    ["--float-x", "--float-y", "--float-w", "--float-h", "--own-alpha",
      "position", "left", "top", "width", "height", "z-index", "margin"].forEach((name) => el.style.removeProperty(name));
  }

  // La partida usa el mismo contenedor que la cola (#playerpanel)
  const isMatch = (el) => /game ended|final scores|mmr change|game started|game in progress|server ip/i
    .test(el?.textContent || "");

  function place(id) {
    const el = find(id);
    const match = id === "queue" && isMatch(el);
    if (mounted[id] && mounted[id] !== el) release(mounted[id]);
    mounted[id] = el || null;
    const pos = floatsOf()[id];
    // En partida no se aplica la posición de la cola (se conserva guardada)
    const on = Boolean(pos && el && !match && !layout.hidden.includes(id));
    if (id === "queue") el?.classList.toggle("l4d2c-match-space", match);
    reserve(id, el, pos, on);
    el?.classList.toggle("l4d2c-floating", on);
    el?.classList.toggle(`l4d2c-float-${id}`, on);
    unclip();
    el?.classList.toggle("l4d2c-locked", on && Boolean(pos.locked));
    if (TITLES[id] && el) fitChat(el, on, id);
    if (!on) {
      const chat = id === "chat" ? el?.querySelector("#globalchat") : null;
      chat?.style.removeProperty("height");
      chat?.style.removeProperty("flex");
      handles[id]?.remove();
      removeGrips(id);
      return;
    }
    const handle = (handles[id] ||= makeHandle(id));
    const mini = isMini(id);
    el.classList.toggle("l4d2c-hidden-section", mini);
    const button = handle.querySelector(".l4d2c-close");
    button.textContent = mini ? "▢" : "—";
    button.title = mini ? "Restaurar" : "Minimizar";
    // Fijado: conserva la posición y oculta la barra
    if (pos.locked) handle.remove();
    else if (!handle.isConnected) document.body.append(handle);
    const availableWidth = Math.max(240, innerWidth - 16);
    const w = Math.min(Math.max(240, pos.w || 380), availableWidth);
    // El chat se adapta al alto visible y conserva un mínimo útil en ventanas pequeñas.
    const requestedHeight = Math.max(CHAT_MIN_H, pos.h || pos.gh || 480);
    const availableHeight = Math.max(CHAT_MIN_H, innerHeight - HANDLE - 16);
    const h = id === "chat" ? Math.min(requestedHeight, availableHeight) : id === "bar" ? 0 : pos.h || 0;
    // Panel y barra siempre dentro del viewport, incluso tras cambiar el tamaño de ventana.
    // No reescribir pos.x/pos.y con el clamp: al F5 el viewport puede ser distinto y
    // no queremos corromper las coordenadas guardadas.
    const x = Math.max(8, Math.min(Number(pos.x) || 8, innerWidth - w - 8));
    const maxY = Math.max(8, innerHeight - HANDLE - (h || 0) - 8);
    const y = Math.max(8, Math.min(Number(pos.y) || 8, maxY));
    Object.assign(handle.style, { left: `${x}px`, top: `${y}px`, width: `${w}px` });
    // Panel y barra usan la misma referencia fija al viewport.
    // setProperty con important evita que estilos de la web pisen las variables.
    el.style.setProperty("--float-x", `${x}px`, "important");
    el.style.setProperty("--float-y", `${y + HANDLE}px`, "important");
    shown[id] = { x, y: y + HANDLE };
    el.classList.toggle("l4d2c-sized", Boolean(h));
    el.style.setProperty("--float-w", `${w}px`, "important");
    el.style.setProperty("--float-h", h ? `${h}px` : "auto", "important");
    el.style.setProperty("position", "fixed", "important");
    el.style.setProperty("left", `${x}px`, "important");
    el.style.setProperty("top", `${y + HANDLE}px`, "important");
    el.style.setProperty("width", `${w}px`, "important");
    if (h) el.style.setProperty("height", `${h}px`, "important");
    else el.style.removeProperty("height");
    el.style.setProperty("z-index", "9000", "important");
    el.style.setProperty("margin", "0", "important");
    // Cache local inmediato con toda la config actual (floats + hidden + alpha + …)
    if (layoutReady) writeLocalLayout(layout);
    if (mini) return removeGrips(id);
    resizers(id, el, on);
  }

  // Reparte el alto del chat flotante sin depender de las clases de la web
  const CHAT_CLASSES = ["l4d2c-col", "l4d2c-grow", "l4d2c-static", "l4d2c-send"];
  const TITLES = { chat: /global chat/i, players: /players/i };
  function fitChat(box, on, id) {
    const clear = () =>
      CHAT_CLASSES.forEach((c) => [box, ...box.querySelectorAll(`.${c}`)].forEach((el) => el.classList.remove(c)));
    if (!on) return clear();
    // En el chat, usa la lista exacta que contiene las filas. Elegir por
    // scrollHeight podía seleccionar un wrapper exterior que no es desplazable.
    let scroller = null;
    if (id === "chat") {
      const rows = box.querySelectorAll("#globalchat ._HGzDD00");
      if (rows.length) {
        scroller = rows[0].parentElement;
        while (scroller && scroller !== box && !Array.from(rows).every((row) => scroller.contains(row))) {
          scroller = scroller.parentElement;
        }
      }
      scroller ||= box.querySelector("#globalchat");
    } else {
      scroller = box.querySelector(".l4d2c-grow.l4d2c-scroll") ||
        [...box.querySelectorAll("*")]
          .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && !el.matches("textarea"))
          .sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || box.querySelector(".chat-content, #globalchat");
    }
    if (!scroller) return;
    clear();
    scroller.classList.add("l4d2c-scroll");
    for (let el = scroller; el && el !== box; el = el.parentElement) {
      el.classList.add("l4d2c-grow");
      el.parentElement.classList.add("l4d2c-col");
      for (const sib of el.parentElement.children) {
        // Título y campo de escritura: a su alto, sin superponerse
        const isInput = sib.matches("form, input, textarea") || sib.querySelector("input, textarea");
        const isTitle = TITLES[id].test(sib.textContent) && sib.textContent.trim().length < 90 && !sib.querySelector('a[href*="steam_id="]');
        if (sib !== el && (isInput || isTitle)) sib.classList.add("l4d2c-static");
        // Botón de enviar suelto: se coloca sobre el campo de escritura
        else if (sib !== el && id === "chat" && sib.matches("button")) sib.classList.add("l4d2c-send");
      }
    }
  }

  // Oculta bordes y líneas que quedan al soltar o quitar un panel
  function isBlank(node) {
    if (node.nodeType === Node.TEXT_NODE) return !node.textContent.trim();
    if (node.nodeType !== Node.ELEMENT_NODE) return true;
    if (node.matches(".l4d2c-floating, .l4d2c-hidden-section")) return true;
    if (node.matches("img, input, textarea, video, canvas, iframe, svg, button")) return false;
    if (getComputedStyle(node).display === "none") return true;
    return [...node.childNodes].every(isBlank);
  }

  function hideEmpty() {
    document.querySelectorAll(".l4d2c-empty").forEach((el) => el.classList.remove("l4d2c-empty"));
    document.querySelectorAll(".l4d2c-floating, .l4d2c-hidden-section").forEach((el) => {
      let top = el;
      for (let up = el.parentElement; up && up !== document.body && isBlank(up); up = up.parentElement) {
        up.classList.add("l4d2c-empty");
        top = up;
      }
      // Separadores finos pegados al hueco
      for (const near of [top.previousElementSibling, top.nextElementSibling]) {
        if (near && near.offsetHeight <= 6 && isBlank(near)) near.classList.add("l4d2c-empty");
      }
    });
  }

  // Imán: alinea con los bordes de la ventana y de otros paneles
  function snap(id, x, y) {
    const me = find(id).getBoundingClientRect();
    const w = handles[id].offsetWidth, h = HANDLE + (me.height);
    const xs = [8, innerWidth - w - 8], ys = [8];
    for (const [other, handle] of Object.entries(handles)) {
      if (other === id || !floatsOf()[other]) continue;
      const a = handle.offsetWidth, p = floatsOf()[other];
      const bh = HANDLE + (find(other)?.offsetHeight || 0);
      xs.push(p.x, p.x + a + 6, p.x - w - 6, p.x + a - w);
      ys.push(p.y, p.y + bh + 6, p.y - h - 6);
    }
    if (!layout.magnet) return { x, y };
    const near = (v, list) => list.find((t) => Math.abs(t - v) < 12) ?? v;
    return { x: near(x, xs), y: near(y, ys) };
  }

  // Transparencia propia de cada panel.
  // El banner Welcome necesita una capa independiente: aplicar el fondo sólido
  // genérico reemplazaba background-image y ocultaba la imagen/video personalizado.
  function tint(id) {
    const el = find(id);
    if (!el) return;
    const value = layout.alpha?.[id];
    if (id === "welcome") {
      el.classList.remove("l4d2c-alpha");
      el.style.removeProperty("--own-alpha");
      if (value !== undefined) {
        const safeValue = Math.max(5, Math.min(100, Number(value) || 80));
        el.style.setProperty("--l4d2c-welcome-solidity", `${safeValue}%`);
      } else {
        el.style.removeProperty("--l4d2c-welcome-solidity");
      }
      return;
    }
    el.classList.toggle("l4d2c-alpha", value !== undefined);
    if (value !== undefined) el.style.setProperty("--own-alpha", `${value}%`);
    else el.style.removeProperty("--own-alpha");
  }

  // Pestaña aparte con los paneles quitados
  const dock = document.createElement("div");
  dock.className = "l4d2c-dock";
  let dockState = "";

  function renderDock() {
    const state = `${Boolean(layout.fixed)}:${layout.hidden.join()}`;
    if (state === dockState) return;
    dockState = state;
    dock.textContent = "";
    if (layout.fixed || !layout.hidden.length) return dock.remove();
    for (const id of layout.hidden) {
      if (!SECTIONS[id]) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = `▢ ${SECTIONS[id][0]}`;
      b.title = "Clic para volver a mostrarlo";
      b.addEventListener("click", () => {
        layout.hidden = layout.hidden.filter((x) => x !== id);
        save({ pageLayout: layout });
        apply();
      });
      dock.append(b);
    }
    if (!dock.isConnected) document.body.append(dock);
  }

  function makeHandle(id) {
    const handle = document.createElement("div");
    handle.className = "l4d2c-drag-handle";
    handle.textContent = SECTIONS[id][0];
    const close = document.createElement("button");
    close.type = "button";
    close.className = "l4d2c-close";
    close.textContent = "—";
    close.title = "Minimizar (clic abajo a la izquierda para volver)";
    close.addEventListener("pointerdown", (e) => e.stopPropagation());
    close.addEventListener("click", () => {
      layout.min = isMini(id) ? layout.min.filter((x) => x !== id) : [...(layout.min || []), id];
      save({ pageLayout: layout });
      apply();
    });
    handle.append(close);
    handle.addEventListener("pointerdown", (e) => {
      if (floatsOf()[id]?.locked) return;
      const rect = handle.getBoundingClientRect();
      const dx = e.clientX - rect.left, dy = e.clientY - rect.top;
      handle.setPointerCapture(e.pointerId);
      handle.onpointermove = (m) => {
        Object.assign(floatsOf()[id], snap(id, m.clientX - dx, m.clientY - dy));
        place(id);
        scheduleLayoutSave();
      };
      handle.onpointerup = handle.onpointercancel = async () => {
        handle.onpointermove = null;
        await flushLayoutSave();
      };
    });
    return handle;
  }

  // Agarraderas para cambiar el tamaño: izquierda, derecha, abajo y las esquinas
  const grips = {};
  const observer = new ResizeObserver(() => Object.keys(grips).forEach(moveGrips));

  function moveGrips(id) {
    const el = find(id);
    const at = shown[id];
    if (!el || !at || !grips[id]) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    const box = {
      w: [at.x - 5, at.y, 10, h - 14],
      e: [at.x + w - 5, at.y, 10, h - 14],
      s: [at.x + 14, at.y + h - 5, w - 28, 10],
      sw: [at.x - 6, at.y + h - 14, 20, 20],
      se: [at.x + w - 14, at.y + h - 14, 20, 20],
    };
    for (const [side, grip] of Object.entries(grips[id])) {
      const [x, y, width, height] = box[side];
      Object.assign(grip.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${Math.max(10, height)}px` });
    }
  }

  function removeGrips(id) {
    Object.values(grips[id] || {}).forEach((g) => g.remove());
    delete grips[id];
  }

  function makeGrip(id, side) {
    const grip = document.createElement("div");
    grip.className = `l4d2c-grip l4d2c-grip-${side}`;
    grip.title = "Arrastra para cambiar el tamaño (doble clic: tamaño original)";
    grip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const el = find(id), pos = floatsOf()[id];
      const start = { x: e.clientX, y: e.clientY, w: el.offsetWidth, h: el.offsetHeight, left: shown[id].x };
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove = (m) => {
        const dx = m.clientX - start.x, dy = m.clientY - start.y;
        if (side.includes("e")) pos.w = Math.max(260, start.w + dx);
        if (side.includes("w")) {
          pos.w = Math.max(260, start.w - dx);
          pos.x = start.left + start.w - pos.w;
        }
        if (side.includes("s")) pos.h = Math.max(id === "chat" ? CHAT_MIN_H : 100, start.h + dy);
        place(id);
        scheduleLayoutSave();
      };
      grip.onpointerup = grip.onpointercancel = async () => {
        grip.onpointermove = null;
        await flushLayoutSave();
      };
    });
    grip.addEventListener("dblclick", () => {
      const pos = floatsOf()[id];
      pos.w = pos.gw || pos.w;
      pos.h = ["chat", "players", "monitor", "streams"].includes(id) ? pos.gh || 0 : 0;
      save({ pageLayout: layout });
      place(id);
    });
    document.body.append(grip);
    return grip;
  }

  function resizers(id, el, on) {
    if (!on || floatsOf()[id]?.locked) return removeGrips(id);
    if (!grips[id] || !Object.values(grips[id])[0].isConnected) {
      removeGrips(id);
      grips[id] = Object.fromEntries(["w", "e", "s", "sw", "se"].map((side) => [side, makeGrip(id, side)]));
      observer.observe(el);
    }
    moveGrips(id);
  }

  const placeAll = () => {
    const live = new Set(Object.keys(SECTIONS).map((id) => find(id)).filter(Boolean));
    document.querySelectorAll(".l4d2c-floating").forEach((el) => {
      if (!live.has(el)) release(el);
    });
    Object.keys(SECTIONS).forEach(place);
    Object.keys(SECTIONS).forEach(tint);
    hideEmpty();
    renderDock();
    yieldToMatch();
    // Segunda pasada: ocultar huecos puede haber movido los contenedores
    Object.keys(SECTIONS).forEach(place);
  };
  addEventListener("resize", placeAll);

  function add(tag, text, parent = panel) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }

  function input(label, type, value, onInput, attrs = {}) {
    const row = add("label", label);
    const el = add("input", "", row);
    Object.assign(el, { type, ...attrs });
    el.value = value;
    el.addEventListener("input", () => onInput(el.value));
  }

  async function open() {
    if (panel) {
      panel.remove();
      panel = null;
      return;
    }
    panel = document.createElement("div");
    panel.className = "l4d2c-settings";
    document.body.append(panel);
    const s = await chrome.storage.local.get(["panelBlur", "panelBlurAlpha", "themeColors"]);

    const reset = add("button", "Restaurar posiciones");
    reset.addEventListener("click", async () => {
      try { localStorage.removeItem(LS_KEY); } catch (_) { /* ignore */ }
      await chrome.storage.local.remove("pageLayout");
      location.reload();
    });

    add("h4", "Barra superior");
    const barRow = add("label", "Mostrar barra");
    const barBox = add("input", "", barRow);
    barBox.type = "checkbox";
    barBox.checked = !layout.hidden.includes("bar");
    barBox.addEventListener("change", () => {
      layout.hidden = layout.hidden.filter((x) => x !== "bar");
      if (!barBox.checked) layout.hidden.push("bar");
      save({ pageLayout: layout });
      apply();
    });
    input("Tamaño", "range", layout.barSize ?? 100, (v) => {
      layout.barSize = Number(v);
      save({ pageLayout: layout });
      apply();
    }, { min: 60, max: 140, step: 5 });

    add("h4", "Arrastrar paneles");
    const magnetRow = add("label", "Imán (alinear solos)");
    const magnet = add("input", "", magnetRow);
    magnet.type = "checkbox";
    magnet.checked = Boolean(layout.magnet);
    magnet.addEventListener("change", () => {
      layout.magnet = magnet.checked;
      save({ pageLayout: layout });
    });
    // Se sueltan justo donde están ahora
    const spot = (id) => {
      const r = find(id).getBoundingClientRect();
      return {
        x: Math.round(r.left), y: Math.round(r.top) - HANDLE, w: Math.round(r.width),
        h: ["chat", "players", "monitor", "streams"].includes(id) ? Math.round(r.height) : 0,
        gw: Math.round(r.width), gh: Math.round(r.height),
      };
    };
    // Marcado = se puede arrastrar. Desmarcado = se queda fijo donde está
    const setFloat = (id, on, pos) => {
      if (on) (floatsOf()[id] ||= pos || spot(id)).locked = false;
      else if (floatsOf()[id]) floatsOf()[id].locked = true;
      place(id);
    };
    const ids = () => present();
    // Soltar: captura posición actual (o la guardada) y deja arrastrar
    const soltarTodos = () => {
      const spots = Object.fromEntries(
        ids().map((id) => [id, floatsOf()[id] || (layout.hidden.includes(id) ? null : spot(id))])
      );
      layout.fixed = false;
      ids().forEach((id) => spots[id] && setFloat(id, true, spots[id]));
      placeAll();
    };
    // Fijar: bloquea donde están ahora
    const fijarTodos = () => {
      layout.fixed = true;
      ids().forEach((id) => setFloat(id, false));
      placeAll();
    };
    const persistLayoutNow = async () => {
      writeLocalLayout(layout);
      await flushLayoutSave();
    };

    add("button", "Soltar todos").addEventListener("click", async () => {
      soltarTodos();
      await persistLayoutNow();
    });
    add("button", "Fijar todos").addEventListener("click", async () => {
      fijarTodos();
      await persistLayoutNow();
    });
    // Un solo paso: soltar + fijar = reaplicar layout guardado / actual
    const reloadBtn = add("button", "↻ Recargar posiciones");
    reloadBtn.title = "Suelta y fija todos los paneles de una vez (reaplica posiciones)";
    reloadBtn.addEventListener("click", async () => {
      soltarTodos();
      fijarTodos();
      await persistLayoutNow();
    });

    add("h4", "Transparencia por panel (solidez)");
    for (const id of present()) {
      input(SECTIONS[id][0], "range", layout.alpha?.[id] ?? 80, (v) => {
        (layout.alpha ||= {})[id] = Number(v);
        save({ pageLayout: layout });
        tint(id);
      }, { min: 5, max: 100 });
    }

    add("h4", "Avisarme si mencionan");
    const { mentionWords = "" } = await chrome.storage.local.get("mentionWords");
    input("Nombres", "text", mentionWords, (v) => save({ mentionWords: v }), { placeholder: "tu nombre, apodo" });

    add("h4", "Blur");
    input("Desenfoque", "range", s.panelBlur ?? 12, (v) => save({ panelBlur: Number(v) }), { min: 0, max: 30 });
    input("Opacidad", "range", s.panelBlurAlpha ?? 55, (v) => save({ panelBlurAlpha: Number(v) }), { min: 10, max: 95 });

    add("h4", "Colores");
    const css = getComputedStyle(document.documentElement);
    const colors = { ...(s.themeColors || {}) };
    for (const [key, label, name] of [
      ["accent1", "Acento 1", "--l4d2-accent1"],
      ["accent2", "Acento 2", "--l4d2-accent2"],
      ["text", "Texto", "--l4d2-text-color"],
      ["bg", "Fondo", "--l4d2-bg-color"],
    ]) {
      const now = css.getPropertyValue(name).trim();
      input(label, "color", /^#[0-9a-f]{6}$/i.test(now) ? now : "#000000", (v) => {
        colors[key] = v;
        document.documentElement.style.setProperty(name, v);
        save({ themePreset: "custom", themeColors: colors });
      });
    }

    add("h4", "Video");
    add("button", "Elegir video de fondo").addEventListener("click", () =>
      document.querySelector(".l4d2c-video-picker input")?.click()
    );
    add("button", "Pausar / reanudar").addEventListener("click", () =>
      document.querySelector(".l4d2c-video-picker button:nth-of-type(3)")?.click()
    );
  }

  // Barra flotante: tuerca + recargar (se oculta si el cursor no está cerca)
  const toolDock = document.createElement("div");
  toolDock.className = "l4d2c-tool-dock";
  toolDock.setAttribute("aria-label", "Controles L4D2 Custom");

  const gear = document.createElement("button");
  gear.type = "button";
  gear.className = "l4d2c-gear";
  gear.title = "Ajustes";
  gear.innerHTML = '<span class="l4d2c-gear-icon" aria-hidden="true">⚙</span><span class="l4d2c-gear-label">Ajustes</span>';
  gear.addEventListener("click", open);

  const reloadFab = document.createElement("button");
  reloadFab.type = "button";
  reloadFab.className = "l4d2c-reload-fab";
  reloadFab.title = "Recargar posiciones (soltar + fijar)";
  reloadFab.innerHTML = '<span class="l4d2c-reload-icon" aria-hidden="true">↻</span><span class="l4d2c-reload-label">Posiciones</span>';
  reloadFab.addEventListener("click", async () => {
    // Misma lógica que el botón del panel de ajustes
    const ids = () => present();
    const spot = (id) => {
      const el = find(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.left), y: Math.round(r.top) - HANDLE, w: Math.round(r.width),
        h: ["chat", "players", "monitor", "streams"].includes(id) ? Math.round(r.height) : 0,
        gw: Math.round(r.width), gh: Math.round(r.height),
      };
    };
    const setFloat = (id, on, pos) => {
      if (on) (floatsOf()[id] ||= pos || spot(id)).locked = false;
      else if (floatsOf()[id]) floatsOf()[id].locked = true;
      place(id);
    };
    const spots = Object.fromEntries(
      ids().map((id) => [id, floatsOf()[id] || (layout.hidden.includes(id) ? null : spot(id))])
    );
    layout.fixed = false;
    ids().forEach((id) => spots[id] && setFloat(id, true, spots[id]));
    layout.fixed = true;
    ids().forEach((id) => setFloat(id, false));
    placeAll();
    if (layoutReady) {
      writeLocalLayout(layout);
      await flushLayoutSave();
    }
    reloadFab.classList.add("l4d2c-reload-spin");
    setTimeout(() => reloadFab.classList.remove("l4d2c-reload-spin"), 600);
  });

  toolDock.append(reloadFab, gear);
  document.body.append(toolDock);

  // 1) Cargar primero localStorage (síncrono) para no perder posiciones en F5.
  // 2) Luego chrome.storage y quedarse con la copia más completa.
  // Conserva hidden, alpha, min, barSize, magnet, fixed, etc.
  const hydrateLayout = (saved) => {
    if (!saved || typeof saved !== "object") return;
    layout = {
      ...layout,
      ...saved,
      hidden: Array.isArray(saved.hidden) ? saved.hidden.filter((id) => Boolean(SECTIONS[id])) : layout.hidden,
      min: Array.isArray(saved.min) ? saved.min.filter((id) => Boolean(SECTIONS[id])) : layout.min,
      floats: saved.floats && typeof saved.floats === "object" ? { ...saved.floats } : layout.floats,
      alpha: saved.alpha && typeof saved.alpha === "object" ? { ...saved.alpha } : layout.alpha,
    };
    if (saved.float && !layout.floats.chat) layout.floats.chat = saved.float;
    if (saved.locked) Object.values(layout.floats).forEach((pos) => { if (pos && typeof pos === "object") pos.locked = true; });
    delete layout.float;
    delete layout.locked;
    if (saved.coordinateSpace !== "viewport") {
      for (const pos of Object.values(layout.floats)) {
        if (!pos || typeof pos !== "object") continue;
        if (Number.isFinite(Number(pos.x))) pos.x = Number(pos.x) - window.scrollX;
        if (Number.isFinite(Number(pos.y))) pos.y = Number(pos.y) - window.scrollY;
      }
      layout.coordinateSpace = "viewport";
    }
    for (const [id, pos] of Object.entries(layout.floats)) {
      if (!SECTIONS[id] || !pos || typeof pos !== "object") {
        delete layout.floats[id];
        continue;
      }
      for (const key of ["x", "y", "w", "h", "gw", "gh"]) {
        if (pos[key] !== undefined) {
          const n = Number(pos[key]);
          if (Number.isFinite(n)) pos[key] = n;
          else delete pos[key];
        }
      }
      pos.x = Number.isFinite(pos.x) ? pos.x : 8;
      pos.y = Number.isFinite(pos.y) ? pos.y : 8;
    }
    if (!layout.coordinateSpace) layout.coordinateSpace = "viewport";
  };

  const countFloats = (obj) =>
    obj?.floats && typeof obj.floats === "object" ? Object.keys(obj.floats).length : 0;

  // Aplicación temprana desde localStorage (no espera a chrome.storage).
  const earlyLocal = readLocalLayout();
  if (earlyLocal && countFloats(earlyLocal) > 0) {
    hydrateLayout(earlyLocal);
    layoutReady = true;
  }

  chrome.storage.local.get("pageLayout").then(async (s) => {
    const fromChrome = s?.pageLayout && typeof s.pageLayout === "object" ? s.pageLayout : null;
    const fromLocal = readLocalLayout() || earlyLocal;
    let saved = {};
    if (fromLocal && fromChrome) {
      // Si empate o local tiene más/igual floats → local (última escritura síncrona).
      // Si chrome tiene claramente más, usarlo (p. ej. otra pestaña).
      saved = countFloats(fromLocal) >= countFloats(fromChrome) ? fromLocal : fromChrome;
    } else {
      saved = fromLocal || fromChrome || {};
    }
    // Rehidratar con la mejor copia (mantiene alpha, hidden, min, barSize, magnet…).
    if (saved && Object.keys(saved).length) hydrateLayout(saved);
    const needsCoordinateMigration = saved.coordinateSpace === "document" || saved.coordinateSpace === "page";
    if (needsCoordinateMigration && document.readyState !== "complete") {
      await new Promise((resolve) => window.addEventListener("load", () => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }, { once: true }));
      hydrateLayout(saved);
    } else if (needsCoordinateMigration) {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      hydrateLayout(saved);
    }
    layoutReady = true;
    // Sincronizar ambas copias (toda la config actual, no solo floats).
    writeLocalLayout(layout);
    if (needsCoordinateMigration || countFloats(layout) > 0) await saveLayout();

    const coreReady = () => document.getElementById("playerpanel") && document.getElementById("globalchat");
    const waitForPage = () => new Promise((resolve) => {
      if (coreReady()) return resolve();
      const started = Date.now();
      const tick = () => {
        if (coreReady() || Date.now() - started > 8000) resolve();
        else setTimeout(tick, 150);
      };
      tick();
    });
    await waitForPage();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    apply();
    // La web sigue sustituyendo nodos un momento. Reaplicar sin volver a medir.
    setTimeout(apply, 400);
    setTimeout(apply, 1500);

    // Si hay paneles flotantes guardados, insistir: la página redibuja el DOM
    // y a veces quita clases/estilos. Sin esto hay que Soltar → Fijar de nuevo.
    const hasSavedFloats = () =>
      Object.entries(floatsOf()).some(([id, pos]) => Boolean(pos && SECTIONS[id] && !layout.hidden.includes(id)));

    // Reaplica solo los paneles que deberían flotar y no lo hacen (o perdieron left/top).
    const enforceFloats = () => {
      if (!layoutReady || !hasSavedFloats()) return;
      let needed = false;
      for (const [id, pos] of Object.entries(floatsOf())) {
        if (!pos || layout.hidden.includes(id) || !SECTIONS[id]) continue;
        const el = find(id);
        if (!el) {
          needed = true;
          continue;
        }
        const floating = el.classList.contains("l4d2c-floating");
        const hasPos =
          el.style.getPropertyValue("--float-x") ||
          (el.style.position === "fixed" && el.style.left);
        if (!floating || !hasPos) {
          place(id);
          tint(id);
          needed = true;
        }
      }
      return needed;
    };

    let restoreTries = 0;
    const restoreUntilSettled = () => {
      apply();
      restoreTries += 1;
      if (!enforceFloats() || restoreTries >= 40) return;
      setTimeout(restoreUntilSettled, 200);
    };
    if (hasSavedFloats()) {
      setTimeout(restoreUntilSettled, 150);
      setTimeout(apply, 2500);
      setTimeout(apply, 5000);
      setTimeout(enforceFloats, 8000);
    }

    // La web reconstruye nodos y a veces reemplaza sus clases sin cambiar el árbol.
    const queueApply = () => {
      timer ||= setTimeout(() => {
        timer = null;
        apply();
        enforceFloats();
      }, 200);
    };
    const watchedSections = new WeakSet();
    const classObserver = new MutationObserver((records) => {
      // Si la web quita l4d2c-floating, reponer al momento (sin debounce largo)
      for (const record of records) {
        const el = record.target;
        if (el?.nodeType !== 1) continue;
        for (const [id, pos] of Object.entries(floatsOf())) {
          if (!pos || layout.hidden.includes(id)) continue;
          if (findCache[id] === el || el.classList?.contains(`l4d2c-float-${id}`)) {
            if (!el.classList.contains("l4d2c-floating")) {
              place(id);
              tint(id);
            }
          }
        }
      }
      queueApply();
    });
    const watchCurrentSections = () => {
      for (const id of Object.keys(SECTIONS)) {
        const el = find(id);
        if (!el || watchedSections.has(el)) continue;
        classObserver.observe(el, { attributes: true, attributeFilter: ["class", "style"] });
        watchedSections.add(el);
        if (floatsOf()[id] && !layout.hidden.includes(id) && !el.classList.contains("l4d2c-floating")) {
          place(id);
          tint(id);
        }
      }
    };

    new MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
        return !target?.closest?.("#globalchat .l4d2c-scroll, #globalchat ._HGzDD00");
      });
      if (relevant) {
        // Invalidar cache solo de nodos desconectados
        for (const id of Object.keys(findCache)) {
          if (findCache[id] && !findCache[id].isConnected) delete findCache[id];
        }
        queueApply();
        watchCurrentSections();
      }
    }).observe(document.body, { childList: true, subtree: true });
    watchCurrentSections();

    // Refuerzo periódico suave los primeros 15 s (SPA de la web tarda en estabilizar)
    if (hasSavedFloats()) {
      const started = Date.now();
      const pulse = setInterval(() => {
        if (Date.now() - started > 15000) return clearInterval(pulse);
        enforceFloats();
      }, 750);
    }

    // Comprobar a menudo si el panel Create/Join Party está abierto para bajar los flotantes
    setInterval(yieldToMatch, 600);
  }).catch((error) => {
    console.warn("L4D2 Custom: no se pudo restaurar la distribución de paneles:", error);
    apply();
  });

  // Persiste al dejar la pestaña y al actualizar; los eventos de arrastre ya
  // guardan en pointerup, estos listeners son una protección adicional.
  const persistOnExit = () => {
    if (!layoutReady) return;
    clearTimeout(layoutSaveTimer);
    layoutSaveTimer = null;
    // localStorage primero (síncrono): es lo que salva un F5 inmediato.
    writeLocalLayout(layout);
    const snapshot = JSON.parse(JSON.stringify(layout));
    try {
      // Intento síncrono vía chrome.storage si el navegador aún lo permite al unload.
      chrome.storage.local.set({ pageLayout: snapshot });
    } catch (_) { /* ignore */ }
    saveQueue = saveQueue.catch(() => {}).then(() => chrome.storage.local.set({ pageLayout: snapshot }));
    void saveQueue.catch((error) => {
      console.warn("L4D2 Custom: no se pudo guardar la distribución al salir:", error);
    });
  };
  addEventListener("pagehide", persistOnExit);
  addEventListener("beforeunload", persistOnExit);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") persistOnExit();
  });
})();
