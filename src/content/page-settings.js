// Panel de ajustes dentro de la página + ordenar/ocultar secciones
(function initPageSettings() {
  const SECTIONS = {
    chat: ["Chat global", "#globalchat"],
    queue: ["Cola / Search for a Match", "#playerpanel"],
    players: ["Lista de jugadores", "#l4d2-queue-monitor, .players"],
    streams: ["Streams", ".broad, .broadcasts"],
  };
  let layout = { order: [], hidden: [] };
  let panel = null, list = null, timer = null;

  const find = (id) => document.querySelector(SECTIONS[id][1]);
  const save = (data) => chrome.storage.local.set(data);

  // Secciones presentes, en el orden en que se ven
  function present() {
    return Object.keys(SECTIONS)
      .filter(find)
      .sort((a, b) => (find(a).compareDocumentPosition(find(b)) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  function apply() {
    for (const id of Object.keys(SECTIONS)) {
      find(id)?.classList.toggle("l4d2c-hidden-section", layout.hidden.includes(id));
    }
    if (!layout.order.length) return;
    document.documentElement.dataset.l4d2cLayout = "custom";
    const current = present();
    const wanted = layout.order.filter((id) => current.includes(id));
    wanted.push(...current.filter((id) => !wanted.includes(id)));
    const nodes = current.map(find);
    if (wanted.join() === current.join()) return;
    if (nodes.some((a) => nodes.some((b) => a !== b && a.contains(b)))) return;
    // Cada sección ocupa el hueco de otra, aunque estén en columnas distintas
    const target = wanted.map(find);
    const slots = nodes.map((node) => {
      const mark = document.createComment("");
      node.before(mark);
      return mark;
    });
    slots.forEach((mark, i) => mark.replaceWith(target[i]));
  }

  function renderList() {
    const current = present();
    list.textContent = "";
    current.forEach((id, i) => {
      const row = document.createElement("div");
      row.className = "l4d2c-set-row";
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !layout.hidden.includes(id);
      box.addEventListener("change", () => {
        layout.hidden = box.checked ? layout.hidden.filter((x) => x !== id) : [...layout.hidden, id];
        save({ pageLayout: layout });
        apply();
      });
      label.append(box, ` ${SECTIONS[id][0]}`);
      row.append(label);
      for (const [text, step] of [["↑", -1], ["↓", 1]]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = text;
        b.disabled = !current[i + step];
        b.addEventListener("click", () => {
          const order = present();
          [order[i], order[i + step]] = [order[i + step], order[i]];
          layout.order = order;
          save({ pageLayout: layout });
          apply();
          renderList();
        });
        row.append(b);
      }
      list.append(row);
    });
  }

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

    add("h4", "Paneles");
    list = add("div");
    renderList();
    const reset = add("button", "Restaurar posiciones");
    reset.addEventListener("click", async () => {
      await chrome.storage.local.remove("pageLayout");
      location.reload();
    });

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

  const gear = document.createElement("button");
  gear.type = "button";
  gear.className = "l4d2c-gear";
  gear.textContent = "⚙ Ajustes";
  gear.addEventListener("click", open);
  document.body.append(gear);

  chrome.storage.local.get("pageLayout").then((s) => {
    layout = { ...layout, ...s.pageLayout };
    apply();
    // Los paneles se cargan y redibujan después
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(apply, 300);
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
