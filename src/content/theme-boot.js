// Early boot script (document_start) — prevents FOUC and applies theme variables immediately.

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

  function applySettings(settings) {
    const root = document.documentElement;
    const body = document.body;

    const customTheme = settings.customTheme !== false;
    const hideTopNav = settings.hideTopNav !== false;
    const showSidebar = settings.showSidebar !== false;
    const streamerMode = Boolean(settings.streamerMode);
    const colors = settings.themeColors || THEMES[settings.themePreset || "default"] || THEMES.default;

    if (customTheme) {
      root.classList.add("l4d2c-themed");
      if (body) body.classList.add("l4d2c-themed");
      root.style.setProperty("--l4d2-bg-color", colors.bg || THEMES.default.bg);
      root.style.setProperty("--l4d2-top-color", colors.top || THEMES.default.top);
      root.style.setProperty("--l4d2-text-color", colors.text || THEMES.default.text);
      root.style.setProperty("--l4d2-border-color", colors.border || THEMES.default.border);
      root.style.setProperty("--l4d2-accent1", colors.accent1 || THEMES.default.accent1);
      root.style.setProperty("--l4d2-accent2", colors.accent2 || THEMES.default.accent2);
      root.style.setProperty("--l4d2-play-text", colors.playText || THEMES.default.playText);
    } else {
      root.classList.remove("l4d2c-themed");
      if (body) body.classList.remove("l4d2c-themed");
      [
        "--l4d2-bg-color",
        "--l4d2-top-color",
        "--l4d2-text-color",
        "--l4d2-border-color",
        "--l4d2-accent1",
        "--l4d2-accent2",
        "--l4d2-play-text",
      ].forEach((prop) => root.style.removeProperty(prop));
    }

    root.classList.toggle("l4d2c-hide-topnav", showSidebar && hideTopNav);
    root.classList.toggle("l4d2c-has-sidebar", showSidebar);
    root.classList.toggle("streamer-mode", streamerMode);

    if (body) {
      body.classList.toggle("l4d2c-hide-topnav", showSidebar && hideTopNav);
      body.classList.toggle("l4d2c-has-sidebar", showSidebar);
      body.classList.toggle("streamer-mode", streamerMode);
    }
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

  // Run immediately at document_start and again once body is available
  window.L4D2ThemeBoot.refresh();
  document.addEventListener("DOMContentLoaded", () => {
    window.L4D2ThemeBoot.refresh();
  });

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
