// Desenfoque ajustable por panel
(function initPanelBlur() {
  const KEYS = ["panelBlur", "panelBlurAlpha", "panelBlurOff"];
  const SECTIONS = ["chat", "panel", "queue", "players", "streams"];
  async function apply() {
    const s = await chrome.storage.local.get(KEYS);
    const root = document.documentElement;
    const px = Math.max(0, Math.min(30, Number(s.panelBlur ?? 12) || 0));
    const alpha = Math.max(10, Math.min(95, Number(s.panelBlurAlpha ?? 55)));
    root.style.setProperty("--l4d2-panel-blur", `${px}px`);
    root.style.setProperty("--l4d2-blur-alpha", `${alpha}%`);
    for (const name of SECTIONS) {
      root.classList.toggle(`l4d2c-blur-${name}`, px > 0 && !(s.panelBlurOff || []).includes(name));
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && KEYS.some((k) => k in changes)) apply();
  });
  apply();
})();
