// L4D2Center Enhanced Custom - Manifest V3 Service Worker

const ALARM_NAME = "autoReadyAlarm";
const ALARM_PERIOD_MINUTES = 0.5;
const L4D2_PLAY_PATTERN = "https://l4d2center.com/play.html*";
const NATIVE_HOST_NAME = "com.l4d2center.enhanced";

const DEFAULT_THEME_COLORS = {
  bg: "#111318",
  top: "#1d2024",
  text: "#e1e2e8",
  border: "#373b43",
  accent1: "#a8c7fa",
  accent2: "#d3e3fd",
  playText: "#062e6f",
};

const DEFAULT_SETTINGS = {
  customTheme: true,
  hideTopNav: true,
  showSidebar: true,
  autoReady: false,
  streamerMode: false,
  enforceMaxVolume: true,
  themePreset: "default",
  themeColors: DEFAULT_THEME_COLORS,
  avoidList: [],
  localMmrHistory: {},
};

// Allow content scripts to read/write session storage safely
if (chrome.storage?.session?.setAccessLevel) {
  chrome.storage.session.setAccessLevel({
    accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS",
  });
}

async function ensureDefaultSettings() {
  try {
    const current = await chrome.storage.local.get(Object.keys(DEFAULT_SETTINGS));
    const updates = {};
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (current[key] === undefined) {
        updates[key] = val;
      }
    }
    if (Object.keys(updates).length > 0) {
      await chrome.storage.local.set(updates);
    }
  } catch (err) {
    console.warn("L4D2 Custom [BG]: Failed to initialize default settings:", err);
  }
}

async function setAutoReadyAlarm(enabled) {
  try {
    if (enabled) {
      await chrome.alarms.create(ALARM_NAME, {
        delayInMinutes: ALARM_PERIOD_MINUTES,
        periodInMinutes: ALARM_PERIOD_MINUTES,
      });
    } else {
      await chrome.alarms.clear(ALARM_NAME);
    }
  } catch (err) {
    console.warn("L4D2 Custom [BG]: Failed to update alarm:", err);
  }
}

async function syncAlarmWithStorage() {
  try {
    const { autoReady = false } = await chrome.storage.local.get("autoReady");
    await setAutoReadyAlarm(Boolean(autoReady));
  } catch (err) {
    console.warn("L4D2 Custom [BG]: Error syncing alarm state:", err);
  }
}

async function clickReadyOnL4D2Tabs() {
  try {
    const tabs = await chrome.tabs.query({ url: L4D2_PLAY_PATTERN });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            const readyBtn =
              document.querySelector('#playerpanel .sign a._LoesJIN') ||
              document.querySelector('#playerpanel a[onclick*="_1d7f51"]') ||
              document.querySelector('a[onclick*="ReadyUpButton"]') ||
              document.querySelector('.sign a[onclick*="ReadyUpButton"]') ||
              document.querySelector('.sign .btn-white') ||
              document.querySelector('#playerpanel .ready__btn') ||
              document.querySelector('.ready__btn');
            if (readyBtn) {
              readyBtn.click();
            }
          },
        });
      } catch (err) {
        console.warn(`L4D2 Custom [BG]: Could not execute Ready script on tab ${tab.id}:`, err.message);
      }
    }
  } catch (err) {
    console.error("L4D2 Custom [BG]: Error querying L4D2 tabs:", err);
  }
}

async function isAnticheatAlive() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2000);
  try {
    await fetch("http://localhost:51115", {
      method: "HEAD",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

function sendNativeMessageAsync(payload) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendNativeMessage(NATIVE_HOST_NAME, payload, (response) => {
        if (chrome.runtime.lastError) {
          resolve({
            success: false,
            error: chrome.runtime.lastError.message,
          });
          return;
        }
        resolve(response || { success: false, error: "Empty response from native host" });
      });
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
}

async function handleLaunchAnticheat() {
  const alive = await isAnticheatAlive();
  if (alive) {
    await chrome.storage.session.set({ anticheatRunning: true });
    return { success: true, alreadyRunning: true };
  }

  await chrome.storage.session.set({ anticheatRunning: false });
  const { anticheatPath = "" } = await chrome.storage.local.get("anticheatPath");
  if (!anticheatPath) {
    return {
      success: false,
      error: "Ruta de Anticheat no configurada. Configúrala en el popup de la extensión.",
    };
  }

  return await sendNativeMessageAsync({ action: "launch", path: anticheatPath });
}

async function handleAvoidNotification(namesText) {
  try {
    await chrome.notifications.create(`avoid_${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "L4D2Center Enhanced — Alerta Avoid",
      message: `Jugadores en avoid detectados en cola: ${namesText}`,
      priority: 2,
    });
  } catch (err) {
    console.warn("L4D2 Custom [BG]: Notification failed:", err.message);
  }
}

// --- Top-level synchronous listener registrations ---

const GITHUB_REPO = "MateoelproXD2020/L4D2-Enhanced-Custom";

function isNewerVersion(latest, current) {
  const a = String(latest || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const b = String(current || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

async function checkGitHubUpdate() {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return;
    const data = await res.json();
    const latestTag = String(data.tag_name || "").replace(/^v/i, "").trim();
    const current = chrome.runtime.getManifest().version;
    if (!latestTag || !isNewerVersion(latestTag, current)) return;

    const { lastNotifiedVersion } = await chrome.storage.local.get("lastNotifiedVersion");
    if (lastNotifiedVersion === latestTag) return;

    await chrome.storage.local.set({
      lastNotifiedVersion: latestTag,
      latestGitHubVersion: latestTag,
      latestGitHubUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
    });

    await chrome.notifications.create(`gh_update_${latestTag}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: `L4D2Center-Custom v${latestTag}`,
      message: `He sacado nueva actualizacion (v${latestTag}). Descárgala desde GitHub.`,
      priority: 1,
    });
  } catch {
    // Ignore network/rate-limit errors
  }
}

async function urlToImageDataBG(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);
  const imageData = {};
  for (const size of [16, 32, 48]) {
    const canvas = new OffscreenCanvas(size, size);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bmp, 0, 0, size, size);
    imageData[size] = ctx.getImageData(0, 0, size, size);
  }
  bmp.close?.();
  return imageData;
}

async function restoreExtensionIcon() {
  try {
    const { extIconChoice = "default", extIconDataUrl = "" } = await chrome.storage.local.get([
      "extIconChoice",
      "extIconDataUrl",
    ]);
    if (extIconChoice === "shotgun") {
      const imageData = await urlToImageDataBG(chrome.runtime.getURL("icons/shotgun-logo.png"));
      await chrome.action.setIcon({ imageData });
    } else if (extIconChoice === "custom" && extIconDataUrl) {
      const imageData = await urlToImageDataBG(extIconDataUrl);
      await chrome.action.setIcon({ imageData });
    } else {
      const imageData = await urlToImageDataBG(chrome.runtime.getURL("icons/icon128.png"));
      await chrome.action.setIcon({ imageData });
    }
  } catch (err) {
    console.warn("L4D2 Custom [BG]: no se pudo restaurar el icono:", err);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureDefaultSettings();
  await syncAlarmWithStorage();
  await restoreExtensionIcon();
  await checkGitHubUpdate();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureDefaultSettings();
  await syncAlarmWithStorage();
  await restoreExtensionIcon();
  await checkGitHubUpdate();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await clickReadyOnL4D2Tabs();
  }
});

chrome.storage.onChanged.addListener(async (changes, namespace) => {
  if (namespace === "local" && changes.autoReady) {
    await setAutoReadyAlarm(Boolean(changes.autoReady.newValue));
  }
  if (namespace === "local" && (changes.extIconChoice || changes.extIconDataUrl)) {
    await restoreExtensionIcon();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === "launchAnticheat") {
    (async () => {
      const res = await handleLaunchAnticheat();
      sendResponse(res);
    })();
    return true;
  }

  if (message.type === "browseAnticheat") {
    (async () => {
      const res = await sendNativeMessageAsync({ action: "browse" });
      sendResponse(res);
    })();
    return true;
  }

  if (message.type === "avoidNotification") {
    (async () => {
      await handleAvoidNotification(message.names || "");
      sendResponse({ success: true });
    })();
    return true;
  }

  if (message.type === "readyNotification") {
    (async () => {
      try {
        await chrome.notifications.create(`ready_${Date.now()}`, {
          type: "basic",
          iconUrl: "icons/icon128.png",
          title: "L4D2Center Custom — ¡Partida encontrada!",
          message: "Tu partida está lista. ¡Dale Ready Up!",
          priority: 2,
        });
      } catch {
        // Ignore notification errors
      }
      sendResponse({ success: true });
    })();
    return true;
  }

  return false;
});
