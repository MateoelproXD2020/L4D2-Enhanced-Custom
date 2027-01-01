// Early boot script (document_start) — restores saved theme and repairs page-side resets.

(function initThemeBoot() {
  const THEMES = {
    default: {
      bg: "#111318",
      top: "#1d2024",
      text: "#e1e2e8",
      border: "#373b43",
      accent1: "#a8c7fa",
      accent2: "#d3e3fd",
      playText: "#062e6f",
    },
    orange: {
      bg: "#121316",
      top: "#1c1f24",
      text: "#f0f2f5",
      border: "#363a42",
      accent1: "#ff9800",
      accent2: "#ffb74d",
      playText: "#1a1100",
    },
    purple: {
      bg: "#141218",
      top: "#211f26",
      text: "#e6e0e9",
      border: "#49454f",
      accent1: "#d0bcff",
      accent2: "#e8def8",
      playText: "#381e72",
    },
    blue: {
      bg: "#0f141a",
      top: "#1a1f26",
      text: "#e0e2e8",
      border: "#42474e",
      accent1: "#9ecaed",
      accent2: "#c2e7ff",
      playText: "#00325b",
    },
    red: {
      bg: "#1d1414",
      top: "#281d1c",
      text: "#ede0de",
      border: "#534341",
      accent1: "#ffb4ab",
      accent2: "#ffdad6",
      playText: "#410002",
    },
    green: {
      bg: "#121411",
      top: "#1a1c19",
      text: "#e3e3e0",
      border: "#424940",
      accent1: "#a8dab5",
      accent2: "#c4f7d1",
      playText: "#00391c",
    },
  };

  const VARS = {
    bg: "--l4d2-bg-color",
    top: "--l4d2-top-color",
    text: "--l4d2-text-color",
    border: "--l4d2-border-color",
    accent1: "--l4d2-accent1",
    accent2: "--l4d2-accent2",
    playText: "--l4d2-play-text",
  };
  const CLASS_FLAGS = [
    ["l4d2c-themed", (s) => s.customTheme !== false],
    ["l4d2c-hide-topnav", (s) => s.showSidebar !== false && s.hideTopNav !== false],
    ["l4d2c-has-sidebar", (s) => s.showSidebar !== false],
    ["streamer-mode", (s) => Boolean(s.streamerMode)],
  ];

  let lastSettings = null;
  let observer = null;
  const observed = new WeakSet();

  function resolvedColors(settings) {
    const preset = THEMES[settings.themePreset || "default"] || THEMES.default;
    return Object.fromEntries(Object.keys(VARS).map((key) => [key, settings.themeColors?.[key] || preset[key] || THEMES.default[key]]));
  }

  function setClassIfNeeded(element, className, enabled) {
    if (!element) return;
    const has = element.classList.contains(className);
    if (has !== enabled) element.classList.toggle(className, enabled);
  }

  function applySettings(settings) {
    if (!settings || typeof settings !== "object") return;
    lastSettings = settings;
    const root = document.documentElement;
    const body = document.body;
    const customTheme = settings.customTheme !== false;

    for (const [className, enabledFor] of CLASS_FLAGS) {
      const enabled = enabledFor(settings);
      setClassIfNeeded(root, className, enabled);
      setClassIfNeeded(body, className, enabled);
    }

    if (customTheme) {
      const colors = resolvedColors(settings);
      for (const [key, variable] of Object.entries(VARS)) {
        if (root.style.getPropertyValue(variable).trim() !== colors[key]) {
          root.style.setProperty(variable, colors[key]);
        }
      }
    } else {
      for (const variable of Object.values(VARS)) {
        if (root.style.getPropertyValue(variable)) root.style.removeProperty(variable);
      }
    }
  }

  function needsRepair(settings) {
    if (!settings) return false;
    const root = document.documentElement;
    const body = document.body;
    const customTheme = settings.customTheme !== false;

    for (const [className, enabledFor] of CLASS_FLAGS) {
      const expected = enabledFor(settings);
      if (root.classList.contains(className) !== expected) return true;
      if (body && body.classList.contains(className) !== expected) return true;
    }

    if (customTheme) {
      const colors = resolvedColors(settings);
      for (const [key, variable] of Object.entries(VARS)) {
        if (root.style.getPropertyValue(variable).trim() !== colors[key]) return true;
      }
    } else if (Object.values(VARS).some((variable) => root.style.getPropertyValue(variable))) {
      return true;
    }
    return false;
  }

  function observeNode(node) {
    if (!node || observed.has(node)) return;
    if (!observer) {
      observer = new MutationObserver(() => {
        // Solo reparamos si la web realmente quitó una clase o variable de la extensión.
        // Los cambios normales del sitio no provocan una nueva lectura ni un bucle de mutaciones.
        if (lastSettings && needsRepair(lastSettings)) applySettings(lastSettings);
      });
    }
    observer.observe(node, { attributes: true, attributeFilter: ["class", "style"] });
    observed.add(node);
  }

  window.L4D2ThemeBoot = {
    THEMES,
    applySettings,
    refresh: async function () {
      try {
        const res = await chrome.storage.local.get([
          "customTheme",
          "hideTopNav",
          "showSidebar",
          "streamerMode",
          "themePreset",
          "themeColors",
        ]);
        applySettings(res || {});
      } catch (err) {
        console.warn("L4D2 Custom: Theme boot error:", err);
      }
    },
  };

  observeNode(document.documentElement);
  window.L4D2ThemeBoot.refresh();
  document.addEventListener("DOMContentLoaded", () => {
    observeNode(document.body);
    window.L4D2ThemeBoot.refresh();
  }, { once: true });

  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (
      namespace === "local" &&
      (changes.customTheme ||
        changes.hideTopNav ||
        changes.showSidebar ||
        changes.streamerMode ||
        changes.themePreset ||
        changes.themeColors)
    ) {
      window.L4D2ThemeBoot.refresh();
    }
  });
})();
