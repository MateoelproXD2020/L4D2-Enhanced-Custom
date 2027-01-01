// L4D2Center Enhanced Custom - Popup Logic (Manifest V3)

const THEMES = {
  default: { bg: "#111318", top: "#1d2024", text: "#e1e2e8", border: "#373b43", accent1: "#a8c7fa", accent2: "#d3e3fd", playText: "#062e6f" },
  orange: { bg: "#121316", top: "#1c1f24", text: "#f0f2f5", border: "#363a42", accent1: "#ff9800", accent2: "#ffb74d", playText: "#1a1100" },
  purple: { bg: "#141218", top: "#211f26", text: "#e6e0e9", border: "#49454f", accent1: "#d0bcff", accent2: "#e8def8", playText: "#381e72" },
  blue: { bg: "#0f141a", top: "#1a1f26", text: "#e0e2e8", border: "#42474e", accent1: "#9ecaed", accent2: "#c2e7ff", playText: "#00325b" },
  red: { bg: "#1d1414", top: "#281d1c", text: "#ede0de", border: "#534341", accent1: "#ffb4ab", accent2: "#ffdad6", playText: "#410002" },
  green: { bg: "#121411", top: "#1a1c19", text: "#e3e3e0", border: "#424940", accent1: "#a8dab5", accent2: "#c4f7d1", playText: "#00391c" },
  neonCyan: { bg: "#070b14", top: "#0f172a", text: "#e2f8ff", border: "#164e63", accent1: "#00f5d4", accent2: "#00bbf9", playText: "#02182b" },
  neonGreen: { bg: "#07110a", top: "#0d1f12", text: "#e8ffed", border: "#14532d", accent1: "#39ff14", accent2: "#80ff72", playText: "#031a06" },
  neonPink: { bg: "#130714", top: "#220c24", text: "#ffe8f7", border: "#701a75", accent1: "#ff2a85", accent2: "#ff70a6", playText: "#2b0014" },
};

const I18N = {
  es: {
    info: "Información",
    extensionId: "ID de Extensión",
    copy: "Copiar",
    copied: "¡Copiado!",
    features: "Funciones",
    customTheme: "Tema completo",
    customThemeDesc: "Aplica tema y rediseño a todo l4d2center.com",
    showSidebar: "Barra lateral",
    showSidebarDesc: "Menú desplegable lateral (tecla [)",
    hideTopNav: "Ocultar menú superior",
    hideTopNavDesc: "Deja los links solo en la barra lateral",
    autoReady: "Auto Ready",
    autoReadyDesc: "Hace clic automático en \"Ready Up\"",
    streamerMode: "Modo Streamer",
    streamerModeDesc: "Difumina códigos de party",
    enforceMaxVolume: "Volumen Ready 100%",
    compactMode: "Modo compacto",
    compactModeDesc: "Oculta Online Broadcasts y el pie de página",
    hideMmr: "Modo Anti-Tilt (Ocultar MMR)",
    hideMmrDesc: "Difumina tu MMR y el de los demás",
    neonGlow: "Borde Neón animado",
    neonGlowDesc: "Efecto neón en el banner Welcome y tu panel",
    wallpaperOpacityLabel: "Opacidad de paneles (Wallpaper)",
    readySoundLabel: "Sonido Match Found / Ready Up",
    shareQueue: "Cola compartida",
    shareQueueDesc: "Comparte tu estado en cola (modo, MMR, party) con otros usuarios de la extensión",
    enforceMaxVolumeDesc: "Mantiene al máximo el volumen de alerta",
    themePresets: "Preajustes de tema",
    savedThemes: "Mis temas guardados",
    customColors: "Colores personalizados",
    saveTheme: "Guardar",
    exportTheme: "Exportar",
    importTheme: "Importar",
    cancel: "Cancelar",
    applyJson: "Aplicar JSON",
    avoidList: "Lista de Avoids",
    avoidCount: "Jugadores bloqueados:",
    avoidEmpty: "No hay jugadores en tu lista de avoids.",
    anticheat: "Anticheat",
    anticheatPath: "Ruta de Anticheat (.exe)",
    save: "Guardar",
    reset: "Restablecer",
    brandSection: "Logo y Banner",
    customLogoLabel: "Icono de L4D2Center",
    customBannerLabel: "Imagen o video de fondo (Banner Welcome)",
    customWallpaperLabel: "Wallpaper de página (Imagen o video)",
    brandSaved: "Guardado",
    brandReset: "Restablecido",
    hostNote: "Ejecuta native_host/install_host.bat con el ID de extensión para lanzar el .exe desde la web.",
    presetNames: { default: "Azul Material", orange: "Naranja", purple: "Morado", blue: "Oceano", red: "Rojo", green: "Verde", neonCyan: "Cian Neón", neonGreen: "Verde Neón", neonPink: "Rosa Neón" },
    colorLabels: { bg: "Fondo", top: "Tarjetas", text: "Texto", border: "Bordes", accent1: "Acento 1", accent2: "Acento 2", playText: "Texto Botón Jugar" },
  },
  en: {
    info: "Info",
    extensionId: "Extension ID",
    copy: "Copy",
    copied: "Copied!",
    features: "Features",
    customTheme: "Full Site Theme",
    customThemeDesc: "Applies theme and redesign across l4d2center.com",
    showSidebar: "Sidebar",
    showSidebarDesc: "Collapsible left sidebar (key [)",
    hideTopNav: "Hide top navbar links",
    hideTopNavDesc: "Keeps navigation links inside the sidebar",
    autoReady: "Auto Ready",
    autoReadyDesc: "Automatically clicks \"Ready Up\"",
    streamerMode: "Streamer Mode",
    streamerModeDesc: "Blurs party invite codes",
    enforceMaxVolume: "Ready Volume 100%",
    compactMode: "Compact mode",
    compactModeDesc: "Hides Online Broadcasts and footer",
    hideMmr: "Anti-Tilt Mode (Hide MMR)",
    hideMmrDesc: "Blurs your MMR and everyone else's",
    neonGlow: "Animated Neon Border",
    neonGlowDesc: "Neon glow on Welcome banner and your panel",
    wallpaperOpacityLabel: "Panel opacity (Wallpaper)",
    readySoundLabel: "Match Found / Ready Up Sound",
    shareQueue: "Shared queue",
    shareQueueDesc: "Share your queue status (mode, MMR, party) with other extension users",
    enforceMaxVolumeDesc: "Keeps ready-up alert volume at max",
    themePresets: "Theme Presets",
    savedThemes: "Saved Themes",
    customColors: "Custom Colors",
    saveTheme: "Save",
    exportTheme: "Export",
    importTheme: "Import",
    cancel: "Cancel",
    applyJson: "Apply JSON",
    avoidList: "Avoid List",
    avoidCount: "Blocked players:",
    avoidEmpty: "No players in your avoid list.",
    anticheat: "Anticheat",
    anticheatPath: "Anticheat Path (.exe)",
    save: "Save",
    reset: "Reset",
    brandSection: "Logo & Banner",
    customLogoLabel: "L4D2Center Icon",
    customBannerLabel: "Background Image or Video (Welcome Banner)",
    customWallpaperLabel: "Page Wallpaper (Image or Video)",
    brandSaved: "Saved",
    brandReset: "Reset",
    hostNote: "Run native_host/install_host.bat with your extension ID to launch the .exe from the browser.",
    presetNames: { default: "Material Blue", orange: "Orange", purple: "Purple", blue: "Ocean", red: "Red", green: "Green", neonCyan: "Cyan Neon", neonGreen: "Green Neon", neonPink: "Pink Neon" },
    colorLabels: { bg: "Background", top: "Cards", text: "Text", border: "Borders", accent1: "Accent 1", accent2: "Accent 2", playText: "Play Text" },
  },
};

let state = {
  popupLang: "es",
  customTheme: true,
  showSidebar: true,
  hideTopNav: true,
  autoReady: false,
  streamerMode: false,
  enforceMaxVolume: true,
  compactMode: false,
  hideMmr: false,
  neonGlow: false,
  snowParticles: false,
  shareQueue: true,
  customLogoUrl: "",
  customBannerUrl: "",
  customBannerTitle: "L4D2 CENTER",
  customBannerBadge: "COMPETITIVE HUB",
  customHeaderTag: "CUSTOM",
  customWelcomeDesc: "",
  customFont: "",
  customWallpaperUrl: "",
  wallpaperOpacity: 62,
  customReadySoundUrl: "",
  customAlertSoundUrl: "",
  wallpaperPlaylist: [],
  themePreset: "default",
  themeColors: { ...THEMES.default },
  savedThemes: {},
  avoidList: [],
  anticheatPath: "",
};

function t(key) {
  return I18N[state.popupLang]?.[key] || I18N.es[key] || key;
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key && I18N[state.popupLang]?.[key]) {
      el.textContent = I18N[state.popupLang][key];
    }
  });
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.getAttribute("data-lang") === state.popupLang);
  });
  renderPresets();
  renderColorPickers();
  renderAvoidList();
}

function showStatus(id, text, isError = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("is-error", isError);
  if (text) {
    setTimeout(() => {
      if (el.textContent === text) el.textContent = "";
    }, 2600);
  }
}

function renderPresets() {
  const container = document.getElementById("theme-presets");
  if (!container) return;
  container.innerHTML = "";
  const names = t("presetNames");

  for (const [key, colors] of Object.entries(THEMES)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `preset-btn${state.themePreset === key ? " is-active" : ""}`;

    const dot = document.createElement("span");
    dot.className = "preset-dot";
    dot.style.backgroundColor = colors.accent1;

    const label = document.createElement("span");
    label.textContent = names[key] || key;

    btn.appendChild(dot);
    btn.appendChild(label);
    btn.addEventListener("click", async () => {
      state.themePreset = key;
      state.themeColors = { ...colors };
      await chrome.storage.local.set({
        themePreset: state.themePreset,
        themeColors: state.themeColors,
      });
      renderPresets();
      renderSavedThemes();
      renderColorPickers();
    });
    container.appendChild(btn);
  }
}

function renderSavedThemes() {
  const box = document.getElementById("saved-themes-box");
  const list = document.getElementById("saved-themes-list");
  if (!box || !list) return;

  const entries = Object.entries(state.savedThemes || {});
  box.style.display = entries.length > 0 ? "flex" : "none";
  list.innerHTML = "";

  for (const [key, item] of entries) {
    const chip = document.createElement("div");
    chip.className = `saved-chip${state.themePreset === key ? " is-active" : ""}`;

    const dot = document.createElement("span");
    dot.className = "preset-dot";
    dot.style.backgroundColor = item.colors?.accent1 || "#a8c7fa";

    const name = document.createElement("span");
    name.textContent = item.name || "Custom";

    const del = document.createElement("button");
    del.type = "button";
    del.className = "saved-chip-del";
    del.textContent = "×";
    del.addEventListener("click", async (e) => {
      e.stopPropagation();
      const next = { ...(state.savedThemes || {}) };
      delete next[key];
      state.savedThemes = next;
      const updates = { savedThemes: next };
      if (state.themePreset === key) {
        state.themePreset = "default";
        state.themeColors = { ...THEMES.default };
        updates.themePreset = state.themePreset;
        updates.themeColors = state.themeColors;
      }
      await chrome.storage.local.set(updates);
      renderPresets();
      renderSavedThemes();
      renderColorPickers();
    });

    chip.appendChild(dot);
    chip.appendChild(name);
    chip.appendChild(del);
    chip.addEventListener("click", async () => {
      state.themePreset = key;
      state.themeColors = { ...(item.colors || THEMES.default) };
      await chrome.storage.local.set({
        themePreset: state.themePreset,
        themeColors: state.themeColors,
      });
      renderPresets();
      renderSavedThemes();
      renderColorPickers();
    });
    list.appendChild(chip);
  }
}

function renderColorPickers() {
  const grid = document.getElementById("color-grid");
  if (!grid) return;
  grid.innerHTML = "";
  const labels = t("colorLabels");
  const keys = ["bg", "top", "text", "border", "accent1", "accent2", "playText"];

  for (const key of keys) {
    const cell = document.createElement("div");
    cell.className = "color-cell";

    const lbl = document.createElement("span");
    lbl.textContent = labels[key] || key;

    const right = document.createElement("div");
    right.className = "color-right";

    const val = state.themeColors[key] || THEMES.default[key];
    const hex = document.createElement("span");
    hex.className = "color-hex";
    hex.textContent = val;

    const picker = document.createElement("input");
    picker.type = "color";
    picker.value = val;
    picker.addEventListener("input", async (e) => {
      const nextColor = e.target.value;
      hex.textContent = nextColor;
      state.themePreset = "custom";
      state.themeColors = { ...state.themeColors, [key]: nextColor };
      await chrome.storage.local.set({
        themePreset: "custom",
        themeColors: state.themeColors,
      });
      renderPresets();
      renderSavedThemes();
    });

    right.appendChild(hex);
    right.appendChild(picker);
    cell.appendChild(lbl);
    cell.appendChild(right);
    grid.appendChild(cell);
  }
}

function renderAvoidList() {
  const countEl = document.getElementById("avoid-count");
  const listEl = document.getElementById("avoid-list");
  const list = Array.isArray(state.avoidList) ? state.avoidList : [];
  if (countEl) countEl.textContent = String(list.length);
  if (!listEl) return;

  listEl.innerHTML = "";
  if (list.length === 0) {
    const empty = document.createElement("div");
    empty.className = "avoid-empty";
    empty.textContent = t("avoidEmpty");
    listEl.appendChild(empty);
    return;
  }

  for (const player of list) {
    const sid = String(player.steamId64 || player.steamId || "");
    const nick = player.nickname || sid;
    const row = document.createElement("div");
    row.className = "avoid-row";

    const link = document.createElement("a");
    link.href = `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(sid)}`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "avoid-row-link";

    const nameEl = document.createElement("strong");
    nameEl.textContent = nick;
    const sidEl = document.createElement("small");
    sidEl.textContent = sid;

    link.appendChild(nameEl);
    link.appendChild(sidEl);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-small";
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", async () => {
      state.avoidList = state.avoidList.filter((p) => String(p.steamId64 || p.steamId) !== sid);
      await chrome.storage.local.set({ avoidList: state.avoidList });
      renderAvoidList();
    });

    row.appendChild(link);
    row.appendChild(removeBtn);
    listEl.appendChild(row);
  }
}

function bindEvents() {
  // Language switch
  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.popupLang = btn.getAttribute("data-lang") || "es";
      await chrome.storage.local.set({ popupLang: state.popupLang });
      applyTranslations();
    });
  });

  // Copy extension ID
  document.getElementById("copy-ext-id-card")?.addEventListener("click", async () => {
    const extId = chrome.runtime?.id || "";
    if (!extId) return;
    await navigator.clipboard.writeText(extId);
    const pill = document.getElementById("ext-id-copied");
    if (pill) {
      pill.textContent = t("copied");
      setTimeout(() => {
        pill.textContent = t("copy");
      }, 1800);
    }
  });

  // Toggles
  const toggleKeys = [
    "customTheme",
    "showSidebar",
    "hideTopNav",
    "autoReady",
    "streamerMode",
    "enforceMaxVolume",
    "compactMode",
    "hideMmr",
    "neonGlow",
    "snowParticles",
    "shareQueue",
  ];
  for (const key of toggleKeys) {
    const input = document.getElementById(`toggle-${key}`);
    if (!input) continue;
    input.checked = Boolean(state[key]);
    input.addEventListener("change", async () => {
      state[key] = input.checked;
      await chrome.storage.local.set({ [key]: state[key] });
    });
  }

  // Brand & Banner customization
  const logoInput = document.getElementById("brand-logo-url");
  const bannerInput = document.getElementById("brand-banner-url");
  const titleInput = document.getElementById("brand-title");
  const badgeInput = document.getElementById("brand-badge");
  const headerTagInput = document.getElementById("brand-header-tag");
  const welcomeDescInput = document.getElementById("brand-welcome-desc");
  const fontSelect = document.getElementById("brand-custom-font");
  const wallpaperInput = document.getElementById("brand-wallpaper-url");
  const opacityInput = document.getElementById("brand-wallpaper-opacity");
  const opacityValEl = document.getElementById("wallpaper-opacity-val");
  const soundInput = document.getElementById("brand-ready-sound-url");
  const alertSoundInput = document.getElementById("brand-alert-sound-url");
  const playlistInput = document.getElementById("brand-wallpaper-playlist");
  const logoFile = document.getElementById("brand-logo-file");
  const bannerFile = document.getElementById("brand-banner-file");
  const wallpaperFile = document.getElementById("brand-wallpaper-file");
  const soundFile = document.getElementById("brand-ready-sound-file");

  if (logoInput) logoInput.value = state.customLogoUrl || "";
  const isStoredVideo = (value) => typeof value === "string" && (value.startsWith("data:video/") || value.startsWith("l4d2c-indexeddb:"));
  const setMediaField = (input, value) => {
    if (!input) return;
    if (isStoredVideo(value)) {
      input.value = "";
      input.dataset.localVideoSaved = "1";
      input.placeholder = "Video guardado (pega una URL para sustituirlo)";
    } else {
      input.value = value || "";
      delete input.dataset.localVideoSaved;
    }
  };
  setMediaField(bannerInput, state.customBannerUrl);
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.customBannerUrl?.newValue?.startsWith?.("l4d2c-indexeddb:")) {
      state.customBannerUrl = changes.customBannerUrl.newValue;
      setMediaField(bannerInput, state.customBannerUrl);
    }
    if (changes.customWallpaperUrl?.newValue?.startsWith?.("l4d2c-indexeddb:")) {
      state.customWallpaperUrl = changes.customWallpaperUrl.newValue;
      setMediaField(wallpaperInput, state.customWallpaperUrl);
    }
  });
  if (titleInput) titleInput.value = state.customBannerTitle || "L4D2 CENTER";
  if (badgeInput) badgeInput.value = state.customBannerBadge ?? "COMPETITIVE HUB";
  if (headerTagInput) headerTagInput.value = state.customHeaderTag ?? "CUSTOM";
  if (welcomeDescInput) welcomeDescInput.value = state.customWelcomeDesc || "";
  if (fontSelect) fontSelect.value = state.customFont || "";
  setMediaField(wallpaperInput, state.customWallpaperUrl);
  bannerInput?.addEventListener("input", () => delete bannerInput.dataset.localVideoSaved);
  wallpaperInput?.addEventListener("input", () => delete wallpaperInput.dataset.localVideoSaved);
  if (opacityInput) opacityInput.value = String(state.wallpaperOpacity || 62);
  if (opacityValEl) opacityValEl.textContent = `${state.wallpaperOpacity || 62}%`;
  if (soundInput) soundInput.value = state.customReadySoundUrl || "";
  if (alertSoundInput) alertSoundInput.value = state.customAlertSoundUrl || "";
  if (playlistInput) playlistInput.value = Array.isArray(state.wallpaperPlaylist) ? state.wallpaperPlaylist.join("\n") : "";

  opacityInput?.addEventListener("input", async () => {
    const val = Number(opacityInput.value) || 62;
    state.wallpaperOpacity = val;
    if (opacityValEl) opacityValEl.textContent = `${val}%`;
    await chrome.storage.local.set({ wallpaperOpacity: val });
  });

  document.getElementById("btn-upload-sound")?.addEventListener("click", () => soundFile?.click());
  soundFile?.addEventListener("change", async () => {
    const file = soundFile.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      flashStatus("brand-status", "Max 1.5MB");
      soundFile.value = "";
      return;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ""));
        r.onerror = () => reject(new Error("Read failed"));
        r.readAsDataURL(file);
      });
      if (soundInput) soundInput.value = dataUrl;
      state.customReadySoundUrl = dataUrl;
      await chrome.storage.local.set({ customReadySoundUrl: dataUrl });
      flashStatus("brand-status", t("brandSaved"));
    } catch {
      flashStatus("brand-status", "Error");
    }
    soundFile.value = "";
  });

  const readResizedImage = (file, maxW, maxH, asPng) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width, maxH / img.height);
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(asPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.85));
        };
        img.onerror = () => reject(new Error("Invalid image"));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error("Read failed"));
      reader.readAsDataURL(file);
    });

  document.getElementById("btn-upload-logo")?.addEventListener("click", () => logoFile?.click());
  document.getElementById("btn-upload-banner")?.addEventListener("click", () => bannerFile?.click());
  document.getElementById("btn-upload-wallpaper")?.addEventListener("click", () => wallpaperFile?.click());

  logoFile?.addEventListener("change", async () => {
    const file = logoFile.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readResizedImage(file, 128, 128, true);
      if (logoInput) logoInput.value = dataUrl;
      state.customLogoUrl = dataUrl;
      await chrome.storage.local.set({ customLogoUrl: dataUrl });
      flashStatus("brand-status", t("brandSaved"));
    } catch {
      flashStatus("brand-status", "Error");
    }
    logoFile.value = "";
  });

  bannerFile?.addEventListener("change", async () => {
    const file = bannerFile.files?.[0];
    if (!file) return;
    try {
      let dataUrl = "";
      if (file.type.startsWith("video/")) {
        if (file.size > 48 * 1024 * 1024) {
          flashStatus("brand-status", "Máximo 48 MB. Comprime el video o pega una URL MP4/WEBM directa.");
          bannerFile.value = "";
          return;
        }
        dataUrl = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.onerror = () => reject(new Error("Read failed"));
          r.readAsDataURL(file);
        });
      } else {
        dataUrl = await readResizedImage(file, 960, 480, false);
      }
      if (file.type.startsWith("video/")) {
        if (bannerInput) {
          bannerInput.value = "";
          bannerInput.dataset.localVideoSaved = "1";
          bannerInput.placeholder = "Video guardado (pega una URL para sustituirlo)";
        }
      } else if (bannerInput) {
        bannerInput.value = dataUrl;
        delete bannerInput.dataset.localVideoSaved;
      }
      state.customBannerUrl = dataUrl;
      await chrome.storage.local.set({ customBannerUrl: dataUrl });
      flashStatus("brand-status", t("brandSaved"));
    } catch {
      flashStatus("brand-status", "Error");
    }
    bannerFile.value = "";
  });

  wallpaperFile?.addEventListener("change", async () => {
    const file = wallpaperFile.files?.[0];
    if (!file) return;
    try {
      let dataUrl = "";
      if (file.type.startsWith("video/")) {
        if (file.size > 48 * 1024 * 1024) {
          flashStatus("brand-status", "Máximo 48 MB aquí. Para videos grandes usa 🎬 Video de fondo en la página.");
          wallpaperFile.value = "";
          return;
        }
        dataUrl = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.onerror = () => reject(new Error("Read failed"));
          r.readAsDataURL(file);
        });
      } else {
        dataUrl = await readResizedImage(file, 1600, 900, false);
      }
      if (file.type.startsWith("video/")) {
        if (wallpaperInput) {
          wallpaperInput.value = "";
          wallpaperInput.dataset.localVideoSaved = "1";
          wallpaperInput.placeholder = "Video guardado (pega una URL para sustituirlo)";
        }
      } else if (wallpaperInput) {
        wallpaperInput.value = dataUrl;
        delete wallpaperInput.dataset.localVideoSaved;
      }
      state.customWallpaperUrl = dataUrl;
      await chrome.storage.local.set({ customWallpaperUrl: dataUrl });
      flashStatus("brand-status", t("brandSaved"));
    } catch {
      flashStatus("brand-status", "Error");
    }
    wallpaperFile.value = "";
  });

  document.getElementById("btn-save-brand")?.addEventListener("click", async () => {
    state.customLogoUrl = (logoInput?.value || "").trim();
    const bannerFieldValue = (bannerInput?.value || "").trim();
    state.customBannerUrl = bannerFieldValue || (bannerInput?.dataset.localVideoSaved === "1" ? state.customBannerUrl : "");
    state.customBannerTitle = (titleInput?.value || "L4D2 CENTER").trim() || "L4D2 CENTER";
    state.customBannerBadge = (badgeInput?.value || "").trim();
    state.customHeaderTag = (headerTagInput?.value || "").trim();
    state.customWelcomeDesc = (welcomeDescInput?.value || "").trim();
    state.customFont = fontSelect?.value || "";
    const wallpaperFieldValue = (wallpaperInput?.value || "").trim();
    state.customWallpaperUrl = wallpaperFieldValue || (wallpaperInput?.dataset.localVideoSaved === "1" ? state.customWallpaperUrl : "");
    state.customReadySoundUrl = (soundInput?.value || "").trim();
    state.customAlertSoundUrl = (alertSoundInput?.value || "").trim();
    state.wallpaperPlaylist = (playlistInput?.value || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    await chrome.storage.local.set({
      customLogoUrl: state.customLogoUrl,
      customBannerUrl: state.customBannerUrl,
      customBannerTitle: state.customBannerTitle,
      customBannerBadge: state.customBannerBadge,
      customHeaderTag: state.customHeaderTag,
      customWelcomeDesc: state.customWelcomeDesc,
      customFont: state.customFont,
      customWallpaperUrl: state.customWallpaperUrl,
      customReadySoundUrl: state.customReadySoundUrl,
      customAlertSoundUrl: state.customAlertSoundUrl,
      wallpaperPlaylist: state.wallpaperPlaylist,
    });
    flashStatus("brand-status", t("brandSaved"));
  });

  document.getElementById("btn-reset-brand")?.addEventListener("click", async () => {
    state.customLogoUrl = "";
    state.customBannerUrl = "";
    state.customBannerTitle = "L4D2 CENTER";
    state.customBannerBadge = "COMPETITIVE HUB";
    state.customHeaderTag = "CUSTOM";
    state.customWallpaperUrl = "";
    if (logoInput) logoInput.value = "";
    if (bannerInput) { bannerInput.value = ""; delete bannerInput.dataset.localVideoSaved; bannerInput.placeholder = "URL de imagen/video (.mp4) o sube..."; }
    if (titleInput) titleInput.value = state.customBannerTitle;
    if (badgeInput) badgeInput.value = state.customBannerBadge;
    if (headerTagInput) headerTagInput.value = state.customHeaderTag;
    if (wallpaperInput) { wallpaperInput.value = ""; delete wallpaperInput.dataset.localVideoSaved; wallpaperInput.placeholder = "URL de imagen/video (.mp4) o sube..."; }
    await chrome.storage.local.set({
      customLogoUrl: "",
      customBannerUrl: "",
      customBannerTitle: state.customBannerTitle,
      customBannerBadge: state.customBannerBadge,
      customHeaderTag: state.customHeaderTag,
      customWallpaperUrl: "",
    });
    flashStatus("brand-status", t("brandReset"));
  });

  // Quick player lookup
  document.getElementById("btn-quick-profile")?.addEventListener("click", () => {
    const sid = (document.getElementById("quick-lookup-sid")?.value || "").trim();
    if (!/^7656119\d{10}$/.test(sid)) {
      flashStatus("avoid-status", "SteamID inválido");
      return;
    }
    chrome.tabs.create({ url: `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(sid)}` });
  });

  // Export / Import Avoids, Favorites & Notes
  document.getElementById("btn-export-lists")?.addEventListener("click", async () => {
    const data = await chrome.storage.local.get(["avoidList", "favoritePlayers", "playerNotes"]);
    const json = JSON.stringify(
      {
        avoidList: data.avoidList || [],
        favoritePlayers: data.favoritePlayers || {},
        playerNotes: data.playerNotes || {},
      },
      null,
      2
    );
    await navigator.clipboard.writeText(json).catch(() => {});
    flashStatus("avoid-status", "Copiado");
  });

  const importListsBox = document.getElementById("import-lists-box");
  document.getElementById("btn-import-lists")?.addEventListener("click", () => {
    if (importListsBox) importListsBox.style.display = "flex";
  });
  document.getElementById("cancel-import-lists")?.addEventListener("click", () => {
    if (importListsBox) importListsBox.style.display = "none";
  });
  document.getElementById("confirm-import-lists")?.addEventListener("click", async () => {
    const raw = (document.getElementById("import-lists-json")?.value || "").trim();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      const updates = {};
      if (Array.isArray(parsed.avoidList)) {
        state.avoidList = parsed.avoidList;
        updates.avoidList = parsed.avoidList;
      }
      if (parsed.favoritePlayers && typeof parsed.favoritePlayers === "object") {
        updates.favoritePlayers = parsed.favoritePlayers;
      }
      if (parsed.playerNotes && typeof parsed.playerNotes === "object") {
        updates.playerNotes = parsed.playerNotes;
      }
      await chrome.storage.local.set(updates);
      renderAvoidList();
      if (importListsBox) importListsBox.style.display = "none";
      flashStatus("avoid-status", "Importado");
    } catch {
      flashStatus("avoid-status", "JSON inválido");
    }
  });

  // Save / Export / Import theme
  const saveBox = document.getElementById("save-theme-box");
  const importBox = document.getElementById("import-theme-box");
  const actionBtns = document.getElementById("theme-action-buttons");

  document.getElementById("btn-show-save")?.addEventListener("click", () => {
    if (saveBox) saveBox.style.display = "flex";
    if (actionBtns) actionBtns.style.display = "none";
    document.getElementById("new-theme-name")?.focus();
  });

  document.getElementById("cancel-save-theme")?.addEventListener("click", () => {
    if (saveBox) saveBox.style.display = "none";
    if (actionBtns) actionBtns.style.display = "flex";
  });

  document.getElementById("confirm-save-theme")?.addEventListener("click", async () => {
    const nameInput = document.getElementById("new-theme-name");
    const name = nameInput?.value.trim();
    if (!name) return;
    const key = `custom_${Date.now()}`;
    state.savedThemes = {
      ...(state.savedThemes || {}),
      [key]: { name, colors: { ...state.themeColors } },
    };
    state.themePreset = key;
    await chrome.storage.local.set({
      savedThemes: state.savedThemes,
      themePreset: key,
    });
    if (nameInput) nameInput.value = "";
    if (saveBox) saveBox.style.display = "none";
    if (actionBtns) actionBtns.style.display = "flex";
    renderPresets();
    renderSavedThemes();
    showStatus("theme-status", "✓ Guardado");
  });

  document.getElementById("btn-export-theme")?.addEventListener("click", async () => {
    const exportObj = {
      name: state.themePreset.startsWith("custom_")
        ? state.savedThemes?.[state.themePreset]?.name || "Custom Theme"
        : state.themePreset,
      colors: state.themeColors,
    };
    await navigator.clipboard.writeText(JSON.stringify(exportObj, null, 2));
    showStatus("theme-status", t("copied"));
  });

  document.getElementById("btn-show-import")?.addEventListener("click", () => {
    if (importBox) importBox.style.display = "flex";
    if (actionBtns) actionBtns.style.display = "none";
    document.getElementById("import-theme-json")?.focus();
  });

  document.getElementById("cancel-import-theme")?.addEventListener("click", () => {
    if (importBox) importBox.style.display = "none";
    if (actionBtns) actionBtns.style.display = "flex";
  });

  document.getElementById("confirm-import-theme")?.addEventListener("click", async () => {
    const ta = document.getElementById("import-theme-json");
    try {
      const parsed = JSON.parse(ta?.value || "");
      if (!parsed || typeof parsed.colors !== "object") {
        throw new Error("Invalid");
      }
      const key = `custom_${Date.now()}`;
      state.themeColors = { ...THEMES.default, ...parsed.colors };
      state.savedThemes = {
        ...(state.savedThemes || {}),
        [key]: { name: parsed.name || "Imported", colors: state.themeColors },
      };
      state.themePreset = key;
      await chrome.storage.local.set({
        themeColors: state.themeColors,
        savedThemes: state.savedThemes,
        themePreset: key,
      });
      if (ta) ta.value = "";
      if (importBox) importBox.style.display = "none";
      if (actionBtns) actionBtns.style.display = "flex";
      renderPresets();
      renderSavedThemes();
      renderColorPickers();
      showStatus("theme-status", "✓ Importado");
    } catch {
      showStatus("theme-status", "JSON inválido", true);
    }
  });

  // Avoid manual add
  document.getElementById("avoid-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sidInput = document.getElementById("avoid-steamid");
    const nickInput = document.getElementById("avoid-nick");
    const sid = sidInput?.value.trim() || "";
    const nick = nickInput?.value.trim() || sid;
    if (!sid) return;
    if (state.avoidList.some((p) => String(p.steamId64 || p.steamId) === sid)) {
      showStatus("avoid-status", "Ya existe", true);
      return;
    }
    state.avoidList = [...state.avoidList, { steamId64: sid, nickname: nick, addedAt: Date.now() }];
    await chrome.storage.local.set({ avoidList: state.avoidList });
    if (sidInput) sidInput.value = "";
    if (nickInput) nickInput.value = "";
    renderAvoidList();
    showStatus("avoid-status", "✓ Añadido");
  });

  // Anticheat path browse & save
  const acInput = document.getElementById("anticheat-path");
  if (acInput) acInput.value = state.anticheatPath || "";

  document.getElementById("btn-browse-ac")?.addEventListener("click", async () => {
    try {
      const res = await chrome.runtime.sendMessage({ type: "browseAnticheat" });
      if (res && res.success && res.path) {
        state.anticheatPath = res.path;
        if (acInput) acInput.value = res.path;
        await chrome.storage.local.set({ anticheatPath: res.path });
        showStatus("ac-status", "✓ Ruta guardada");
      } else {
        showStatus("ac-status", res?.error || "Cancelado", true);
      }
    } catch (err) {
      showStatus("ac-status", err.message, true);
    }
  });

  document.getElementById("btn-save-ac")?.addEventListener("click", async () => {
    const val = acInput?.value.trim() || "";
    state.anticheatPath = val;
    await chrome.storage.local.set({ anticheatPath: val });
    showStatus("ac-status", val ? "✓ Ruta guardada" : "Ruta borrada");
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const manifest = chrome.runtime.getManifest();
  const verEl = document.getElementById("version-badge");
  if (verEl) verEl.textContent = `v${manifest.version}`;

  const extIdEl = document.getElementById("ext-id-text");
  if (extIdEl) extIdEl.textContent = chrome.runtime?.id || "";

  const stored = await chrome.storage.local.get(Object.keys(state));
  state = {
    ...state,
    ...stored,
    customTheme: stored.customTheme !== false,
    showSidebar: stored.showSidebar !== false,
    hideTopNav: stored.hideTopNav !== false,
    enforceMaxVolume: stored.enforceMaxVolume !== false,
    shareQueue: stored.shareQueue !== false,
    themeColors: stored.themeColors || { ...THEMES.default },
    savedThemes: stored.savedThemes || {},
    avoidList: Array.isArray(stored.avoidList) ? stored.avoidList : [],
  };

  bindEvents();
  applyTranslations();
  renderSavedThemes();
});

// Avatar GIF
document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("gif-avatar-file");
  const status = document.getElementById("gif-avatar-status");
  const preview = document.getElementById("gif-avatar-preview");
  const show = (url) => {
    preview.style.display = url ? "block" : "none";
    if (url) preview.src = url;
  };
  chrome.storage.local.get("customGifAvatar").then((s) => show(s.customGifAvatar));
  document.getElementById("btn-upload-gif").addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.type !== "image/gif") return void (status.textContent = "Elige un archivo .gif");
    if (file.size > 8 * 1024 * 1024) return void (status.textContent = "Máximo 8 MB");
    const reader = new FileReader();
    reader.onload = async () => {
      await chrome.storage.local.set({ customGifAvatar: reader.result });
      show(reader.result);
      status.textContent = "✓ Guardado. Recarga la página (F5)";
    };
    reader.readAsDataURL(file);
  });
  document.getElementById("btn-remove-gif").addEventListener("click", async () => {
    await chrome.storage.local.remove("customGifAvatar");
    show("");
    status.textContent = "Quitado. Recarga la página (F5)";
  });
});

// Respaldo de ajustes
document.addEventListener("DOMContentLoaded", () => {
  const status = document.getElementById("backup-status");
  const input = document.getElementById("restore-file");
  // Deja fuera los archivos subidos (base64), también dentro de listas
  const clean = (data) =>
    Object.fromEntries(
      Object.entries(data).filter(([k, v]) => k !== "userSteamId" && !JSON.stringify(v).includes('"data:'))
    );

  document.getElementById("btn-backup").addEventListener("click", async () => {
    const data = clean(await chrome.storage.local.get(null));
    const blob = new Blob([JSON.stringify({ app: "l4d2center-custom", data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `l4d2center-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    status.textContent = "✓ Respaldo descargado";
  });

  document.getElementById("btn-restore").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.app !== "l4d2center-custom" || !parsed.data) throw new Error("formato");
      await chrome.storage.local.set(clean(parsed.data));
      status.textContent = "✓ Restaurado. Recarga la página (F5)";
      setTimeout(() => location.reload(), 1200);
    } catch {
      status.textContent = "Ese archivo no es un respaldo válido";
    }
  });
});

// Blur de paneles
document.addEventListener("DOMContentLoaded", async () => {
  const $ = (id) => document.getElementById(id);
  const boxes = [...document.querySelectorAll(".blur-section")];
  const show = (blur, alpha) => {
    $("panel-blur").value = blur;
    $("panel-alpha").value = alpha;
    $("panel-blur-val").textContent = `${blur}px`;
    $("panel-alpha-val").textContent = `${alpha}%`;
  };
  const save = (blur, alpha) => {
    show(blur, alpha);
    chrome.storage.local.set({ panelBlur: Number(blur), panelBlurAlpha: Number(alpha) });
  };
  for (const id of ["panel-blur", "panel-alpha"]) {
    $(id).addEventListener("input", () => save($("panel-blur").value, $("panel-alpha").value));
  }
  document.querySelectorAll(".blur-preset").forEach((b) =>
    b.addEventListener("click", () => save(b.dataset.blur, b.dataset.alpha))
  );
  boxes.forEach((box) =>
    box.addEventListener("change", () =>
      chrome.storage.local.set({ panelBlurOff: boxes.filter((x) => !x.checked).map((x) => x.value) })
    )
  );
  const s = await chrome.storage.local.get(["panelBlur", "panelBlurAlpha", "panelBlurOff"]);
  show(s.panelBlur ?? 12, s.panelBlurAlpha ?? 55);
  boxes.forEach((x) => (x.checked = !(s.panelBlurOff || []).includes(x.value)));
});

// Exportar / importar el tema completo (colores, fuente, fondos, logo, sonido...)
document.addEventListener("DOMContentLoaded", () => {
  const KEYS = [
    "themePreset", "themeColors", "savedThemes", "customFont", "customLogoUrl",
    "customBannerUrl", "customBannerTitle", "customBannerBadge", "customHeaderTag",
    "customWelcomeDesc", "customWallpaperUrl", "wallpaperPlaylist", "wallpaperOpacity",
    "panelBlur", "panelBlurAlpha", "panelBlurOff", "pageLayout", "neonGlow", "snowParticles", "customReadySoundUrl",
    "customAlertSoundUrl", "customGifAvatar",
  ];
  const status = document.getElementById("theme-file-status");
  const input = document.getElementById("theme-file");

  document.getElementById("btn-theme-export").addEventListener("click", async () => {
    const theme = await chrome.storage.local.get(KEYS);
    const blob = new Blob([JSON.stringify({ app: "l4d2center-theme", theme })], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mi-tema-l4d2center.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    status.textContent = "✓ Tema exportado";
  });

  document.getElementById("btn-theme-import").addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const { app, theme } = JSON.parse(await file.text());
      if (app !== "l4d2center-theme" || !theme) throw new Error("formato");
      const next = Object.fromEntries(KEYS.filter((k) => k in theme).map((k) => [k, theme[k]]));
      await chrome.storage.local.set(next);
      await chrome.storage.local.remove(KEYS.filter((k) => !(k in theme)));
      status.textContent = "✓ Tema importado. Recarga la página (F5)";
      setTimeout(() => location.reload(), 1200);
    } catch {
      status.textContent = "No se pudo importar ese tema";
    }
  });
});

// Icono de la extensión (toolbar / pestaña)
document.addEventListener("DOMContentLoaded", async () => {
  const choiceEl = document.getElementById("ext-icon-choice");
  const urlEl = document.getElementById("ext-icon-url");
  const fileEl = document.getElementById("ext-icon-file");
  const statusEl = document.getElementById("ext-icon-status");
  const logoImg = document.querySelector(".header .logo");

  const DEFAULT_PATHS = {
    16: "icons/icon16.png",
    48: "icons/icon48.png",
    128: "icons/icon128.png",
  };
  const SHOTGUN_PATH = "icons/shotgun-logo.png";

  async function urlToImageData(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const make = (size) => {
          const c = document.createElement("canvas");
          c.width = size;
          c.height = size;
          const ctx = c.getContext("2d");
          const scale = Math.min(size / img.width, size / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          return ctx.getImageData(0, 0, size, size);
        };
        resolve({ 16: make(16), 32: make(32), 48: make(48) });
      };
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = url;
    });
  }

  async function applyIcon(choice, dataUrl) {
    try {
      if (choice === "default" || (!choice && !dataUrl)) {
        const imgData = await urlToImageData(chrome.runtime.getURL("icons/icon48.png"));
        await chrome.action.setIcon({ imageData: imgData });
        if (logoImg) logoImg.src = chrome.runtime.getURL("icons/icon48.png");
        await chrome.storage.local.set({ extIconChoice: "default", extIconDataUrl: "" });
        if (statusEl) statusEl.textContent = "Por defecto";
        return;
      }
      if (choice === "shotgun") {
        const imgData = await urlToImageData(chrome.runtime.getURL(SHOTGUN_PATH));
        await chrome.action.setIcon({ imageData: imgData });
        if (logoImg) logoImg.src = chrome.runtime.getURL(SHOTGUN_PATH);
        await chrome.storage.local.set({ extIconChoice: "shotgun", extIconDataUrl: "" });
        if (statusEl) statusEl.textContent = "Escopeta";
        return;
      }
      if (dataUrl) {
        const imgData = await urlToImageData(dataUrl);
        await chrome.action.setIcon({ imageData: imgData });
        if (logoImg) logoImg.src = dataUrl;
        await chrome.storage.local.set({ extIconChoice: "custom", extIconDataUrl: dataUrl });
        if (statusEl) statusEl.textContent = "Personalizado";
        return;
      }
    } catch (err) {
      console.warn("No se pudo cambiar el icono:", err);
      if (statusEl) statusEl.textContent = "Error al aplicar";
    }
  }

  // Restaurar al abrir el popup
  const saved = await chrome.storage.local.get(["extIconChoice", "extIconDataUrl"]);
  const choice = saved.extIconChoice || "default";
  if (choiceEl) choiceEl.value = choice === "custom" ? "default" : choice;
  if (urlEl && saved.extIconDataUrl && saved.extIconDataUrl.startsWith("http")) {
    urlEl.value = saved.extIconDataUrl;
  }
  if (choice === "shotgun") {
    if (logoImg) logoImg.src = chrome.runtime.getURL(SHOTGUN_PATH);
    if (statusEl) statusEl.textContent = "Escopeta";
  } else if (choice === "custom" && saved.extIconDataUrl) {
    if (logoImg) logoImg.src = saved.extIconDataUrl;
    if (statusEl) statusEl.textContent = "Personalizado";
  }

  document.getElementById("btn-upload-ext-icon")?.addEventListener("click", () => fileEl?.click());
  fileEl?.addEventListener("change", () => {
    const file = fileEl.files?.[0];
    fileEl.value = "";
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      if (statusEl) statusEl.textContent = "Máx. 2 MB";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (urlEl) urlEl.value = "";
      applyIcon("custom", reader.result);
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("btn-apply-ext-icon")?.addEventListener("click", async () => {
    const choice = choiceEl?.value || "default";
    const url = (urlEl?.value || "").trim();
    if (url && (url.startsWith("http") || url.startsWith("data:"))) {
      // Cargar URL como dataURL para setIcon
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        const reader = new FileReader();
        reader.onload = () => applyIcon("custom", reader.result);
        reader.readAsDataURL(blob);
      } catch {
        if (statusEl) statusEl.textContent = "No se pudo cargar la URL";
      }
      return;
    }
    applyIcon(choice);
  });

  document.getElementById("btn-reset-ext-icon")?.addEventListener("click", () => {
    if (choiceEl) choiceEl.value = "default";
    if (urlEl) urlEl.value = "";
    applyIcon("default");
  });
});

// Comprobar actualizaciones en GitHub al abrir el popup
document.addEventListener("DOMContentLoaded", async () => {
  const manifest = chrome.runtime.getManifest();
  const isNewerVersion = (latest, current) => {
    const a = String(latest || "").split(".").map((n) => parseInt(n, 10) || 0);
    const b = String(current || "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) > (b[i] || 0)) return true;
      if ((a[i] || 0) < (b[i] || 0)) return false;
    }
    return false;
  };
  const showUpdateBanner = (version, url, notes = "") => {
    const banner = document.getElementById("update-banner");
    const txt = document.getElementById("update-banner-text");
    const notesEl = document.getElementById("update-banner-notes");
    if (banner && txt && version && isNewerVersion(version, manifest.version)) {
      txt.textContent = `🚀 Nueva versión v${version} disponible`;
      if (notesEl && notes) notesEl.textContent = notes.slice(0, 140);
      banner.style.display = "flex";
      banner.onclick = () => chrome.tabs.create({ url });
    }
  };
  const { latestUpdateInfo } = await chrome.storage.local.get("latestUpdateInfo");
  if (latestUpdateInfo?.version) showUpdateBanner(latestUpdateInfo.version, latestUpdateInfo.url, latestUpdateInfo.notes);
  try {
    const res = await fetch("https://api.github.com/repos/MateoelproXD2020/L4D2-Enhanced-Custom/releases/latest");
    if (!res.ok) return;
    const data = await res.json();
    const latest = String(data?.tag_name || "").replace(/^v/i, "").trim();
    const url = data?.html_url || "https://github.com/MateoelproXD2020/L4D2-Enhanced-Custom/releases/latest";
    const notes = String(data?.body || "").replace(/\r?\n/g, " ").trim();
    if (latest && isNewerVersion(latest, manifest.version)) {
      await chrome.storage.local.set({ latestUpdateInfo: { version: latest, url, notes } });
      showUpdateBanner(latest, url, notes);
    }
  } catch {
    // Ignore
  }
});
