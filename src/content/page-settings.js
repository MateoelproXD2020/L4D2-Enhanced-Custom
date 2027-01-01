// Panel de ajustes dentro de la página + ordenar/ocultar secciones
(function initPageSettings() {
  const moderationKind = /^\/(bans|mutes)(?:\/|$)/i.exec(location.pathname)?.[1]?.toLowerCase() || "";

  function applyModerationStyle(style = "compact") {
    if (!moderationKind) return;
    const safeStyle = style === "cards" ? "cards" : "compact";
    document.documentElement.dataset.l4d2ModStyle = safeStyle;
    if (document.body) document.body.dataset.l4d2ModStyle = safeStyle;
  }

  if (moderationKind) {
    applyModerationStyle();
    chrome.storage.local.get(["moderationStyle"]).then((settings) => {
      applyModerationStyle(settings.moderationStyle || "compact");
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.moderationStyle) applyModerationStyle(changes.moderationStyle.newValue || "compact");
    });
  }

  // Busca el recuadro completo a partir de su título visible
  const cache = {};
  function boxByTitle(key, title, hasContent) {
    if (cache[key]?.isConnected) return cache[key];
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
    welcome: ["Banner Welcome", ".l4d2c-hero-enhanced"],
    panel: ["Panel personal", "#l4d2-enhanced-personal-panel"],
    chat: ["Chat global", () => boxByTitle("chat", /^global chat$/i, "#globalchat") || document.querySelector("#globalchat")],
    queue: ["Cola / Search for a Match", "#playerpanel"],
    monitor: ["Jugadores en cola", "#l4d2-queue-monitor"],
    players: ["Players", () => boxByTitle("players", /^players$/i, 'a[href*="steam_id="]') || document.querySelector(".players")],
    streams: ["Streams", ".broad, .broadcasts"],
  };
  let layout = { hidden: [] };
  let panel = null, timer = null;

  const find = (id) => {
    const target = SECTIONS[id][1];
    return typeof target === "function" ? target() : document.querySelector(target);
  };
  const save = (data) => chrome.storage.local.set(data);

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

  // Panel de partida de la web: los paneles flotantes no deben taparlo
  function yieldToMatch() {
    const close = [...document.querySelectorAll("button, a")].find(
      (b) => /^\s*close panel\s*$/i.test(b.textContent) && b.getClientRects().length,
    );
    document.body.classList.toggle("l4d2c-match-open", Boolean(close));
    for (const id of Object.keys(SECTIONS)) {
      const el = find(id);
      if (!el) continue;
      const floating = el.classList.contains("l4d2c-floating");
      // Si la partida se dibuja dentro de un panel, ese se queda y pasa al frente
      el.classList.toggle("l4d2c-under-match", Boolean(close) && floating && !el.contains(close));
      el.classList.toggle("l4d2c-has-match", Boolean(close) && floating && el.contains(close));
    }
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
  const CHAT_MIN_H = 320;
  const shown = {};

  // Un ancestro con blur o transform desplazaría el panel fijo respecto a su barra
  function unclip() {
    document.querySelectorAll(".l4d2c-unclip").forEach((el) => el.classList.remove("l4d2c-unclip"));
    document.querySelectorAll(".l4d2c-floating").forEach((el) => {
      for (let up = el.parentElement; up; up = up.parentElement) {
        up.classList.add("l4d2c-unclip");
      }
    });
  }
  const floatsOf = () => (layout.floats ||= {});

  // Un hueco del mismo tamaño evita que el resto se reacomode
  const ghosts = {};
  function reserve(id, el, pos, on) {
    if (!on || !el) {
      ghosts[id]?.remove();
      delete ghosts[id];
      return;
    }
    if (ghosts[id]?.isConnected) return;
    const ghost = (ghosts[id] ||= document.createElement("div"));
    const natural = !el.classList.contains("l4d2c-floating");
    const cs = getComputedStyle(el);
    const w = pos.gw || (natural ? el.offsetWidth : 0);
    const h = pos.gh || (natural ? el.offsetHeight : 0);
    ghost.className = "l4d2c-ghost";
    for (const prop of ["gridArea", "order", "margin", "alignSelf"]) ghost.style[prop] = cs[prop];
    ghost.style.width = `${w}px`;
    ghost.style.height = `${h}px`;
    ghost.style.flex = "0 0 auto";
    el.after(ghost);
    // Evita que la lista de cola se recoloque sola
    document.documentElement.dataset.l4d2cLayout = "custom";
  }

  function place(id) {
    const el = find(id);
    const pos = floatsOf()[id];
    const on = Boolean(pos && el && !layout.hidden.includes(id));
    reserve(id, el, pos, on);
    el?.classList.toggle("l4d2c-floating", on);
    el?.classList.toggle(`l4d2c-float-${id}`, on);
    unclip();
    el?.classList.toggle("l4d2c-locked", on && Boolean(pos.locked));
    if (TITLES[id] && el) fitChat(el, on, id);
    if (!on) {
      const chat = id === "chat" && el?.querySelector("#globalchat");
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
    const w = Math.min(pos.w || 380, innerWidth - 16);
    // El chat nunca se encoge hasta quedar solo el título
    const h = id === "chat" ? Math.max(CHAT_MIN_H, pos.h || pos.gh || 480) : id === "bar" ? 0 : pos.h || 0;
    // Siempre dentro de la ventana
    const x = Math.max(8, Math.min(pos.x, innerWidth - w - 8));
    const y = Math.max(8, pos.y);
    Object.assign(handle.style, { left: `${x}px`, top: `${y}px`, width: `${w}px` });
    // Un panel minimizado no tiene offsetParent: se coloca al restaurarlo
    const origin = originOf(el);
    el.style.setProperty("--float-x", `${x - origin.x}px`);
    el.style.setProperty("--float-y", `${y + HANDLE - origin.y}px`);
    shown[id] = { x, y: y + HANDLE };
    el.classList.toggle("l4d2c-sized", Boolean(h));
    el.style.setProperty("--float-w", `${w}px`);
    el.style.setProperty("--float-h", h ? `${h}px` : "auto");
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
    // La lista de mensajes es la zona con scroll y más contenido
    let scroller = box.querySelector(".l4d2c-grow.l4d2c-scroll");
    if (!scroller) {
      scroller =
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

  // Transparencia propia de cada panel
  function tint(id) {
    const el = find(id);
    const value = layout.alpha?.[id];
    el?.classList.toggle("l4d2c-alpha", value !== undefined);
    if (value !== undefined) el?.style.setProperty("--own-alpha", `${value}%`);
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

  // left/top de un panel absoluto cuentan desde su contenedor posicionado, no desde la página
  function originOf(el) {
    const parent = el.offsetParent;
    if (!parent || parent === document.documentElement) return { x: 0, y: 0 };
    if (parent === document.body && getComputedStyle(parent).position === "static") return { x: 0, y: 0 };
    const r = parent.getBoundingClientRect();
    return {
      x: r.left + scrollX + parent.clientLeft - parent.scrollLeft,
      y: r.top + scrollY + parent.clientTop - parent.scrollTop,
    };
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
      const dx = e.pageX - parseFloat(handle.style.left), dy = e.pageY - parseFloat(handle.style.top);
      handle.setPointerCapture(e.pointerId);
      handle.onpointermove = (m) => {
        Object.assign(floatsOf()[id], snap(id, m.pageX - dx, m.pageY - dy));
        place(id);
      };
      handle.onpointerup = handle.onpointercancel = () => {
        handle.onpointermove = null;
        save({ pageLayout: layout });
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
      const start = { x: e.pageX, y: e.pageY, w: el.offsetWidth, h: el.offsetHeight, left: shown[id].x };
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove = (m) => {
        const dx = m.pageX - start.x, dy = m.pageY - start.y;
        if (side.includes("e")) pos.w = Math.max(260, start.w + dx);
        if (side.includes("w")) {
          pos.w = Math.max(260, start.w - dx);
          pos.x = start.left + start.w - pos.w;
        }
        if (side.includes("s")) pos.h = Math.max(id === "chat" ? CHAT_MIN_H : 100, start.h + dy);
        place(id);
      };
      grip.onpointerup = grip.onpointercancel = () => {
        grip.onpointermove = null;
        save({ pageLayout: layout });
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
    return el;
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
    const s = await chrome.storage.local.get(["panelBlur", "panelBlurAlpha", "themeColors", "moderationStyle"]);

    const reset = add("button", "Restaurar posiciones");
    reset.addEventListener("click", async () => {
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
        x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY) - HANDLE, w: Math.round(r.width),
        h: ["chat", "players", "monitor", "streams"].includes(id) ? Math.round(r.height) : 0,
        gw: Math.round(r.width), gh: Math.round(r.height),
      };
    };
    // Marcado = se puede arrastrar. Desmarcado = se queda fijo donde está
    const setFloat = (id, on, pos) => {
      if (on) (floatsOf()[id] ||= pos || spot(id)).locked = false;
      else if (floatsOf()[id]) floatsOf()[id].locked = true;
      save({ pageLayout: layout });
      place(id);
    };
    // Solo "Soltar todos" y "Fijar todos" cambian el bloqueo
    const ids = () => present();
    add("button", "Soltar todos").addEventListener("click", () => {
      // Medir todos antes de mover el primero; los ya movidos conservan su sitio
      const spots = Object.fromEntries(ids().map((id) => [id, floatsOf()[id] || (layout.hidden.includes(id) ? null : spot(id))]));
      layout.fixed = false;
      ids().forEach((id) => spots[id] && setFloat(id, true, spots[id]));
      save({ pageLayout: layout });
      placeAll();
    });
    add("button", "Fijar todos").addEventListener("click", () => {
      layout.fixed = true;
      ids().forEach((id) => setFloat(id, false));
      save({ pageLayout: layout });
      placeAll();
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

    if (moderationKind) {
      add("h4", "Apariencia de Bans y Mutes");
      const styleRow = add("label", "Modelo visual");
      const styleSelect = add("select", "", styleRow);
      for (const [value, label] of [["compact", "Modelo 2 · Filas tipo tarjeta"], ["cards", "Modelo 1 · Tarjetas amplias"]]) {
        const option = add("option", label, styleSelect);
        option.value = value;
      }
      styleSelect.value = s.moderationStyle === "cards" ? "cards" : "compact";
      styleSelect.addEventListener("change", () => {
        applyModerationStyle(styleSelect.value);
        save({ moderationStyle: styleSelect.value });
      });
      const help = add("p", "El fondo, las tarjetas, los bordes, los textos y los acentos siguen automáticamente el tema general. Los indicadores de estado se mantienen fijos: pausas (verde), no entró (amarillo), inactivo (azul) y tiempo/fecha (rojo).");
      help.className = "l4d2c-settings-note";
    }

    add("h4", "Video");
    add("button", "Elegir video de fondo").addEventListener("click", () =>
      document.querySelector(".l4d2c-video-picker input")?.click()
    );
    add("button", "Pausar / reanudar").addEventListener("click", () =>
      document.querySelector(".l4d2c-video-picker button:nth-of-type(3)")?.click()
    );
  }

  const gear = document.createElement("button");
  gear.type = "button";
  gear.className = "l4d2c-gear";
  gear.textContent = "⚙ Ajustes";
  gear.addEventListener("click", open);
  document.body.append(gear);

  chrome.storage.local.get("pageLayout").then((s) => {
    layout = { ...layout, ...s.pageLayout };
    if (layout.float) (floatsOf().chat = layout.float), delete layout.float;
    if (layout.locked) Object.values(floatsOf()).forEach((pos) => (pos.locked = true));
    delete layout.locked;
    apply();
    // Los paneles se cargan y redibujan después
    new MutationObserver(() => {
      timer ||= setTimeout(() => {
        timer = null;
        apply();
      }, 300);
    }).observe(document.body, { childList: true, subtree: true });
    // La web puede borrar las clases sin añadir ni quitar elementos
    setInterval(apply, 1000);
  });
})();
