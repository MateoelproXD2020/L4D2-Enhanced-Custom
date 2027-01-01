// Chat: aviso de menciones, copiar IP y traducir (clic sobre un mensaje)
(function initChatTools() {
  let words = [], list = null, popup = null, audio = null;
  const IP = /\b(?:\d{1,3}\.){3}\d{1,3}:\d{2,5}\b/g;
  const setWords = (v) => (words = String(v || "").toLowerCase().split(",").map((w) => w.trim()).filter((w) => w.length > 1));
  chrome.storage.local.get("mentionWords").then((s) => setWords(s.mentionWords));
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === "local" && c.mentionWords) setWords(c.mentionWords.newValue);
  });
  // El navegador solo permite sonido después de un clic en la página
  addEventListener("pointerdown", () => { audio ||= new AudioContext(); audio.resume(); }, true);

  function beep() {
    if (!audio) return;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.5);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.5);
  }

  const messageOf = (row) => {
    const text = (row.innerText || "").trim();
    const i = text.indexOf(":");
    return i < 0 ? text : text.slice(i + 1).trim();
  };

  // Vigila mensajes nuevos; ignora el historial de los primeros segundos
  let since = 0;
  setInterval(() => {
    const chat = document.querySelector("#globalchat");
    if (!chat || chat === list) return;
    list = chat;
    since = Date.now() + 4000;
    new MutationObserver((records) => {
      if (Date.now() < since || !words.length) return;
      const added = records.flatMap((r) => [...r.addedNodes]).filter((n) => n.nodeType === 1 && n.querySelector("img"));
      // Muchas filas a la vez = la lista se redibujó, no son mensajes nuevos
      if (added.length > 3) return;
      const hit = added.find((n) => words.some((w) => messageOf(n).toLowerCase().includes(w)));
      if (!hit) return;
      hit.classList.add("l4d2c-mention");
      beep();
    }).observe(chat, { childList: true, subtree: true });
  }, 1500);

  async function translate(text, out) {
    if (!("Translator" in window) || !("LanguageDetector" in window)) {
      out.textContent = "Tu navegador no tiene traductor integrado (requiere un Chrome reciente de escritorio).";
      return;
    }
    out.textContent = "Traduciendo…";
    try {
      const detector = await LanguageDetector.create();
      const [best] = await detector.detect(text);
      const from = best?.detectedLanguage;
      if (!from || from === "und") throw new Error("idioma");
      if (from === "es") return void (out.textContent = "Parece que ya está en español.");
      const translator = await Translator.create({ sourceLanguage: from, targetLanguage: "es" });
      out.textContent = await translator.translate(text);
    } catch {
      out.textContent = "No se pudo traducir este mensaje.";
    }
  }

  function close() {
    popup?.remove();
    popup = null;
  }

  document.addEventListener("click", (e) => {
    if (popup?.contains(e.target)) return;
    close();
    if (!e.target.closest?.("#globalchat") || e.target.closest("a, button, input, textarea")) return;
    let row = e.target;
    while (row && row.id !== "globalchat" && !row.querySelector?.("img")) row = row.parentElement;
    if (!row || row.id === "globalchat" || row.querySelectorAll("img").length > 4) return;
    const text = messageOf(row);
    if (!text) return;

    popup = document.createElement("div");
    popup.className = "l4d2c-msg-menu";
    const out = document.createElement("div");
    const add = (label, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", fn);
      popup.append(b);
    };
    for (const ip of new Set(text.match(IP) || [])) {
      add(`Copiar connect ${ip}`, async () => {
        try {
          await navigator.clipboard.writeText(`connect ${ip}`);
          out.textContent = "✓ Copiado. Pégalo en la consola del juego.";
        } catch {
          out.textContent = `connect ${ip}`;
        }
      });
    }
    add("🌐 Traducir", () => translate(text, out));
    popup.append(out);
    document.body.append(popup);
    popup.style.left = `${Math.max(8, Math.min(e.clientX, innerWidth - 290))}px`;
    popup.style.top = `${Math.max(8, Math.min(e.clientY + 10, innerHeight - 150))}px`;
  });
})();
