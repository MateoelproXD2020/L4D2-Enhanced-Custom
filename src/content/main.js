// L4D2Center Enhanced Custom - Main Content Orchestrator

(function initMain() {
  let autoReadyIntervalId = null;
  let enforceVolumeEnabled = true;
  let customReadySoundUrl = "";
  let wasReadyVisible = false;
  let chatAvoidSet = new Set();
  let chatFavSet = new Set();
  let brandConfig = {
    customLogoUrl: "",
    customBannerUrl: "",
    customBannerTitle: "L4D2 CENTER",
    customBannerBadge: "COMPETITIVE HUB",
    customHeaderTag: "CUSTOM",
    customWallpaperUrl: "",
    wallpaperOpacity: 62,
    compactMode: false,
    hideMmr: false,
    neonGlow: false,
    snowParticles: false,
    streamerMode: false,
    customFont: "",
    customWelcomeDesc: "",
  };

  let particlesCanvas = null;
  let particlesRaf = 0;
  let backgroundVideosPaused = (() => {
    try { return localStorage.getItem("l4d2c-video-paused") === "1"; }
    catch { return false; }
  })();
  const managedMediaUrls = new Map();
  let largeWallpaperObjectUrl = "";

  function releaseManagedMediaUrl(key) {
    const oldUrl = managedMediaUrls.get(key);
    if (oldUrl) URL.revokeObjectURL(oldUrl);
    managedMediaUrls.delete(key);
  }

  function playBackgroundVideo(video) {
    if (!video || backgroundVideosPaused || document.hidden || !video.isConnected) return;
    const playPromise = video.play();
    if (playPromise?.catch) {
      playPromise.catch((error) => {
        // Autoplay can be rejected by the browser; only report actual media failures.
        if (error?.name !== "NotAllowedError" && error?.name !== "AbortError") {
          console.warn("L4D2 Custom: background video could not start:", error);
        }
      });
    }
  }

  function setParticlesEnabled(enabled) {
    if (!enabled) {
      if (particlesRaf) cancelAnimationFrame(particlesRaf);
      particlesRaf = 0;
      if (particlesCanvas) {
        particlesCanvas.remove();
        particlesCanvas = null;
      }
      return;
    }
    if (particlesCanvas || !document.body) return;
    particlesCanvas = document.createElement("canvas");
    particlesCanvas.id = "l4d2c-particles";
    particlesCanvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:-1;";
    document.body.prepend(particlesCanvas);
    const ctx = particlesCanvas.getContext("2d");
    const resize = () => {
      if (!particlesCanvas) return;
      particlesCanvas.width = window.innerWidth;
      particlesCanvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);
    const dots = Array.from({ length: 45 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2 + 0.8,
      vy: Math.random() * 0.6 + 0.25,
      vx: (Math.random() - 0.5) * 0.3,
      a: Math.random() * 0.45 + 0.2,
    }));
    const tick = () => {
      if (!particlesCanvas || !ctx) return;
      ctx.clearRect(0, 0, particlesCanvas.width, particlesCanvas.height);
      for (const d of dots) {
        d.y += d.vy;
        d.x += d.vx;
        if (d.y > particlesCanvas.height) { d.y = -4; d.x = Math.random() * particlesCanvas.width; }
        if (d.x < 0) d.x = particlesCanvas.width;
        if (d.x > particlesCanvas.width) d.x = 0;
        ctx.fillStyle = `rgba(255,255,255,${d.a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      particlesRaf = requestAnimationFrame(tick);
    };
    tick();
  }

  function enhanceGlobalChat() {
    const rows = document.querySelectorAll("#globalchat ._HGzDD00");
    if (!rows.length) return;
    const myName = (window.L4D2Api?.getDomUserInfo?.()?.nickname || "").trim().toLowerCase();

    rows.forEach((row) => {
      const link = row.querySelector('a._NZCAewS[href*="steam_id="], a[href*="steam_id="]');
      const m = (link?.getAttribute("href") || link?.href || "").match(/steam_id=(\d{17})/);
      const sid = m ? m[1] : "";

      row.classList.toggle("l4d2c-chat-avoided", Boolean(sid && chatAvoidSet.has(sid)));
      row.classList.toggle("l4d2c-chat-fav", Boolean(sid && chatFavSet.has(sid)));

      if (myName && myName.length >= 2) {
        const text = (row.textContent || "").toLowerCase();
        row.classList.toggle("l4d2c-chat-mention", text.includes(myName));
      }
    });
  }

  function playReadySoundIfNeeded() {
    const signEl = document.querySelector('#playerpanel .sign, #playerpanel .ready__btn');
    const isVisible = Boolean(signEl);
    if (isVisible && !wasReadyVisible) {
      chrome.runtime.sendMessage({ type: "readyNotification" }).catch(() => {});
      if (customReadySoundUrl) {
        try {
          const audio = new Audio(customReadySoundUrl);
          audio.volume = 1.0;
          audio.play().catch(() => {});
        } catch {
          // Ignore audio errors
        }
      }
    }
    wasReadyVisible = isVisible;
  }

  // Convierte videos base64 de forma asíncrona y migra el archivo a IndexedDB.
  // Así, después de la primera carga, Chrome ya no tiene que leer un texto base64 enorme.
  async function compactVideo(value, key) {
    const marker = `l4d2c-indexeddb:${key}`;
    try {
      let blob = null;
      if (value === marker) {
        blob = await videoDb("readonly", (store) => store.get(key)).catch(() => null);
        if (!blob) return "";
      } else if (value?.startsWith("data:video/")) {
        const response = await fetch(value);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        blob = await response.blob();
        // Migration of legacy base64 data: the setting becomes a tiny marker.
        try {
          await videoDb("readwrite", (store) => store.put(blob, key));
          const storageKey = key === "banner" ? "customBannerUrl" : "customWallpaperUrl";
          chrome.storage.local.set({ [storageKey]: marker }).catch((error) => {
            console.warn(`L4D2 Custom: could not save ${key} video reference:`, error);
          });
        } catch (storageError) {
          // Keep playback working for this session even when IndexedDB is full/unavailable.
          console.warn(`L4D2 Custom: could not persist ${key} video in IndexedDB:`, storageError);
        }
      } else {
        releaseManagedMediaUrl(key);
        return value || "";
      }

      const type = blob.type || "video/mp4";
      const ext = /webm/i.test(type) ? "webm" : /ogg/i.test(type) ? "ogg" : "mp4";
      const objectUrl = URL.createObjectURL(blob);
      releaseManagedMediaUrl(key);
      managedMediaUrls.set(key, objectUrl);
      return `${objectUrl}#.${ext}`;
    } catch (error) {
      console.warn(`L4D2 Custom: could not prepare ${key} video:`, error);
      return value === marker ? "" : value || "";
    }
  }

  // Pausa los videos cuando la pestaña no está visible o el usuario los pausó.
  document.addEventListener("visibilitychange", () => {
    document.querySelectorAll("#l4d2c-hero-bg-video, #l4d2c-page-wallpaper-video").forEach((video) => {
      if (document.hidden || backgroundVideosPaused) video.pause();
      else playBackgroundVideo(video);
    });
  });

  // Video grande: se guarda como archivo (Blob) en IndexedDB, sin límite propio
  function videoDb(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("l4d2c-media", 1);
      open.onupgradeneeded = () => {
        if (!open.result.objectStoreNames.contains("files")) open.result.createObjectStore("files");
      };
      open.onerror = () => reject(open.error || new Error("IndexedDB open failed"));
      open.onblocked = () => reject(new Error("IndexedDB is blocked by another tab"));
      open.onsuccess = () => {
        let tx;
        let req;
        try {
          tx = open.result.transaction("files", mode);
          req = action(tx.objectStore("files"));
        } catch (error) {
          open.result.close();
          reject(error);
          return;
        }
        tx.oncomplete = () => { open.result.close(); resolve(req?.result); };
        tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error || new Error("IndexedDB transaction failed")); };
      };
    });
  }

  async function initLargeVideo() {
    const use = (blob) => {
      releaseManagedMediaUrl("wallpaper");
      if (largeWallpaperObjectUrl) URL.revokeObjectURL(largeWallpaperObjectUrl);
      largeWallpaperObjectUrl = URL.createObjectURL(blob);
      const ext = /webm/i.test(blob.type) ? "webm" : /ogg/i.test(blob.type) ? "ogg" : "mp4";
      brandConfig.customWallpaperUrl = `${largeWallpaperObjectUrl}#.${ext}`;
      applyBrandToDom();
    };
    const bar = document.createElement("div");
    bar.className = "l4d2c-video-picker";
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/mp4,video/webm,video/ogg";
    input.hidden = true;
    const button = (text, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.addEventListener("click", onClick);
      bar.append(b);
    };
    button("🎬 Video de fondo", () => input.click());
    button("✕", async () => {
      try {
        await videoDb("readwrite", (st) => st.delete("wallpaper"));
        location.reload();
      } catch (error) {
        console.warn("L4D2 Custom: could not remove saved wallpaper video:", error);
        alert("No se pudo borrar el video guardado. Revisa el espacio disponible del navegador.");
      }
    });
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      use(file);
      try {
        await videoDb("readwrite", (st) => st.put(file, "wallpaper"));
      } catch {
        alert("El navegador no pudo guardar el video (¿poco espacio en disco?). Se perderá al recargar.");
      }
    });
    // Pausa manual: se recuerda al recargar y vale para fondo y banner
    const VIDEOS = "#l4d2c-hero-bg-video, #l4d2c-page-wallpaper-video";
    button("", () => {
      backgroundVideosPaused = !backgroundVideosPaused;
      try { localStorage.setItem("l4d2c-video-paused", backgroundVideosPaused ? "1" : "0"); }
      catch { /* storage can be unavailable in private/restricted contexts */ }
      sync();
    });
    const toggle = bar.lastElementChild;
    function sync() {
      toggle.textContent = backgroundVideosPaused ? "▶ Reanudar" : "⏸ Pausar";
      document.querySelectorAll(VIDEOS).forEach((video) => {
        if (backgroundVideosPaused) video.pause();
        else playBackgroundVideo(video);
      });
    }
    // Evita que otra parte de la extensión lo vuelva a arrancar
    document.addEventListener("play", (e) => {
      if (backgroundVideosPaused && e.target.matches?.(VIDEOS)) e.target.pause();
    }, true);
    sync();
    bar.append(input);
    document.body.append(bar);
    const saved = await videoDb("readonly", (st) => st.get("wallpaper")).catch(() => null);
    // When a migrated marker has already loaded the same IndexedDB Blob, do not create a second URL.
    if (saved && !managedMediaUrls.has("wallpaper")) use(saved);
  }

  function isVideoSource(url) {
    if (!url) return false;
    return url.startsWith("data:video/") || /\.(mp4|webm|ogg)(\?|#|$)/i.test(url);
  }

  function applyBrandTextToWordmark(el, rawTitle, tagText) {
    if (!el) return;
    const title = (rawTitle || "L4D2 CENTER").trim();
    const parts = title.split(/\s+/);
    const titleHtml =
      parts.length >= 2 && parts[0].toUpperCase() === "L4D2"
        ? `<span class="l4d2c-brand-l4d2">L4D2</span><span class="l4d2c-brand-center">${parts.slice(1).join(" ")}</span>`
        : `<span class="l4d2c-brand-center">${title}</span>`;
    const tagHtml = tagText ? `<span class="l4d2c-brand-tag">${tagText}</span>` : "";
    el.innerHTML = `${titleHtml}${tagHtml}`;
  }

  function getEffectiveLogoUrl() {
    return brandConfig.customLogoUrl || chrome.runtime.getURL("icons/shotgun-logo.png");
  }

  function applyBrandToDom() {
    const logoUrl = getEffectiveLogoUrl();
    const headerImg = document.querySelector(".l4d2c-header-brand .l4d2c-brand-emblem img");
    if (headerImg && headerImg.src !== logoUrl) headerImg.src = logoUrl;

    const sidebarImg = document.querySelector(".l4d2-sidebar__logo img");
    if (sidebarImg && sidebarImg.src !== logoUrl) sidebarImg.src = logoUrl;

    const heroImg = document.querySelector("#l4d2c-hero-brand .l4d2c-hero-emblem img");
    if (heroImg && heroImg.src !== logoUrl) heroImg.src = logoUrl;

    const headerWordmark = document.querySelector(".l4d2c-header-brand .l4d2c-brand-wordmark");
    if (headerWordmark) {
      applyBrandTextToWordmark(
        headerWordmark,
        brandConfig.customBannerTitle,
        (brandConfig.customHeaderTag ?? "CUSTOM").trim()
      );
    }

    const titleWrap = document.getElementById("l4d2c-hero-title-text");
    if (titleWrap) {
      applyBrandTextToWordmark(titleWrap, brandConfig.customBannerTitle, "");
    }

    const chipEl = document.getElementById("l4d2c-hero-chip");
    if (chipEl) {
      const badge = (brandConfig.customBannerBadge || "").trim();
      chipEl.textContent = badge;
      chipEl.style.display = badge ? "inline-flex" : "none";
    }

    const hero = document.querySelector("div.newlook");
    if (hero) {
      const mediaUrl = (brandConfig.customBannerUrl || "").trim();
      let videoEl = document.getElementById("l4d2c-hero-bg-video");

      if (mediaUrl && isVideoSource(mediaUrl)) {
        hero.classList.add("has-custom-banner", "has-custom-video");
        hero.style.removeProperty("--l4d2c-custom-banner");
        if (!videoEl) {
          videoEl = document.createElement("video");
          videoEl.id = "l4d2c-hero-bg-video";
          videoEl.className = "l4d2c-hero-bg-video";
          videoEl.autoplay = !backgroundVideosPaused;
          videoEl.muted = true;
          videoEl.loop = true;
          videoEl.playsInline = true;
          videoEl.preload = "metadata";
          videoEl.setAttribute("preload", "metadata");
          videoEl.setAttribute("playsinline", "");
          videoEl.disablePictureInPicture = true;
          hero.prepend(videoEl);
        }
        if (videoEl.src !== mediaUrl) {
          videoEl.src = mediaUrl;
          videoEl.load();
          playBackgroundVideo(videoEl);
        }
      } else {
        if (videoEl) videoEl.remove();
        hero.classList.remove("has-custom-video");
        if (mediaUrl) {
          hero.classList.add("has-custom-banner");
          hero.style.setProperty("--l4d2c-custom-banner", `url("${mediaUrl.replace(/"/g, '\\"')}")`);
        } else {
          hero.classList.remove("has-custom-banner");
          hero.style.removeProperty("--l4d2c-custom-banner");
        }
      }
    }

    // Compact mode, Anti-Tilt (hide MMR), Neon Glow, Streamer Mode & wallpaper opacity
    document.body?.classList.toggle("l4d2c-compact-mode", Boolean(brandConfig.compactMode));
    document.body?.classList.toggle("l4d2c-hide-mmr", Boolean(brandConfig.hideMmr));
    document.body?.classList.toggle("l4d2c-neon-glow", Boolean(brandConfig.neonGlow));
    document.body?.classList.toggle("l4d2c-streamer-mode", Boolean(brandConfig.streamerMode));
    setParticlesEnabled(Boolean(brandConfig.snowParticles));

    if (brandConfig.customFont) {
      document.documentElement.style.setProperty("--l4d2-custom-font", brandConfig.customFont);
      document.body?.classList.add("has-custom-font");
    } else {
      document.documentElement.style.removeProperty("--l4d2-custom-font");
      document.body?.classList.remove("has-custom-font");
    }

    if (hero) applyWelcomeDesc(hero);
    const alpha = Math.min(92, Math.max(15, Number(brandConfig.wallpaperOpacity) || 62));
    document.documentElement.style.setProperty("--l4d2-panel-alpha", `${alpha}%`);

    // Full-page wallpaper (image or video)
    const wpUrl = (brandConfig.customWallpaperUrl || "").trim();
    let wpVideo = document.getElementById("l4d2c-page-wallpaper-video");
    let wpImg = document.getElementById("l4d2c-page-wallpaper-img");
    let wpOverlay = document.getElementById("l4d2c-page-wallpaper-overlay");

    if (!wpUrl) {
      if (wpVideo) wpVideo.remove();
      if (wpImg) wpImg.remove();
      if (wpOverlay) wpOverlay.remove();
      document.body?.classList.remove("has-custom-wallpaper");
    } else if (document.body) {
      document.body.classList.add("has-custom-wallpaper");
      if (!wpOverlay) {
        wpOverlay = document.createElement("div");
        wpOverlay.id = "l4d2c-page-wallpaper-overlay";
        wpOverlay.className = "l4d2c-page-wallpaper-overlay";
        document.body.prepend(wpOverlay);
      }
      if (isVideoSource(wpUrl)) {
        if (wpImg) wpImg.remove();
        if (!wpVideo) {
          wpVideo = document.createElement("video");
          wpVideo.id = "l4d2c-page-wallpaper-video";
          wpVideo.className = "l4d2c-page-wallpaper-media";
          wpVideo.autoplay = !backgroundVideosPaused;
          wpVideo.muted = true;
          wpVideo.loop = true;
          wpVideo.playsInline = true;
          wpVideo.preload = "metadata";
          wpVideo.setAttribute("preload", "metadata");
          wpVideo.setAttribute("muted", "");
          wpVideo.setAttribute("loop", "");
          wpVideo.setAttribute("playsinline", "");
          wpVideo.disablePictureInPicture = true;
          document.body.prepend(wpVideo);
        }
        if (wpVideo.src !== wpUrl) {
          wpVideo.src = wpUrl;
          wpVideo.load();
          playBackgroundVideo(wpVideo);
        }
      } else {
        if (wpVideo) wpVideo.remove();
        if (!wpImg) {
          wpImg = document.createElement("div");
          wpImg.id = "l4d2c-page-wallpaper-img";
          wpImg.className = "l4d2c-page-wallpaper-media";
          document.body.prepend(wpImg);
        }
        wpImg.style.backgroundImage = `url("${wpUrl.replace(/"/g, '\\"')}")`;
      }
    }
  }

  function checkAndClickReady() {
    try {
      const readyBtn =
        document.querySelector('#playerpanel .sign a._LoesJIN') ||
        document.querySelector('#playerpanel a[onclick*="_1d7f51"]') ||
        document.querySelector('a[onclick*="ReadyUpButton"]') ||
        document.querySelector('.sign a[onclick*="ReadyUpButton"]') ||
        document.querySelector('.sign .btn-white') ||
        document.querySelector('#playerpanel .ready__btn') ||
        document.querySelector('.ready__btn');
      // Máximo un clic por segundo
      if (readyBtn && Date.now() - lastReadyClick > 1000) {
        lastReadyClick = Date.now();
        readyBtn.click();
      }
    } catch {
      // Ignore transient DOM states
    }
  }

  // Chrome frena los temporizadores en segundo plano; este observador
  // reacciona en cuanto la página muestra el botón, sin necesitar foco
  let lastReadyClick = 0;
  let readyObserver = null;

  function setAutoReady(enabled) {
    if (enabled && !readyObserver) {
      readyObserver = new MutationObserver(checkAndClickReady);
      readyObserver.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "disabled", "hidden"] });
      checkAndClickReady();
    } else if (!enabled && readyObserver) {
      readyObserver.disconnect();
      readyObserver = null;
    }
    if (enabled) {
      if (!autoReadyIntervalId) {
        autoReadyIntervalId = setInterval(checkAndClickReady, 1000);
      }
    } else if (autoReadyIntervalId) {
      clearInterval(autoReadyIntervalId);
      autoReadyIntervalId = null;
    }
  }

  function enforceMaxVolume() {
    if (!enforceVolumeEnabled) return;
    const inputs = document.querySelectorAll('#RUPvolume, input.styled-slider[type="range"]');
    inputs.forEach((input) => {
      const maxVal = input.max !== "" ? input.max : "100";
      if (input.value !== maxVal) {
        input.value = maxVal;
        input.style.setProperty("--value", maxVal);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        try {
          if (maxVal === "1" || Number(maxVal) <= 1) {
            localStorage.setItem("RUPvolume", maxVal);
          }
        } catch {
          // Ignore storage errors
        }
      }
    });
  }

  function updateFavicon() {
    const iconUrl = chrome.runtime.getURL("icons/icon48.png");
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head?.appendChild(link);
    }
    if (link.href !== iconUrl) {
      link.href = iconUrl;
    }
  }

  function enhanceHeaderBrand() {
    const logoLink = document.querySelector("header.header a._Ex-pel3, header .header__logo");
    if (!logoLink || logoLink.dataset.l4d2cBranded === "1") return;
    logoLink.dataset.l4d2cBranded = "1";

    const shotgunUrl = getEffectiveLogoUrl();
    logoLink.classList.add("l4d2c-header-brand");
    logoLink.innerHTML = "";

    const badge = document.createElement("span");
    badge.className = "l4d2c-brand-emblem";
    const img = document.createElement("img");
    img.src = shotgunUrl;
    img.alt = "L4D2Center";
    badge.appendChild(img);

    const textWrap = document.createElement("span");
    textWrap.className = "l4d2c-brand-wordmark";
    textWrap.innerHTML = `<span class="l4d2c-brand-l4d2">L4D2</span><span class="l4d2c-brand-center">CENTER</span><span class="l4d2c-brand-tag">CUSTOM</span>`;

    logoLink.appendChild(badge);
    logoLink.appendChild(textWrap);
  }

  // Siempre edita el mismo elemento, aunque el texto nuevo sea corto
  function applyWelcomeDesc(hero) {
    const custom = (brandConfig.customWelcomeDesc || "").trim();
    let el = hero.querySelector("[data-l4d2c-desc]");
    if (!el) {
      if (!custom) return;
      el = Array.from(hero.children).find(
        (c) =>
          c.id !== "l4d2c-hero-brand" &&
          !c.matches("._8KPKWEq, ._Tm9vP2M, h1, video, .l4d2c-neon-ring") &&
          (c.textContent || "").trim().length > 10
      );
      if (!el) return;
      el.dataset.l4d2cDesc = "1";
      el.l4d2cOriginal = el.innerHTML;
    }
    if (custom) {
      if (el.textContent !== custom) el.textContent = custom;
    } else {
      el.innerHTML = el.l4d2cOriginal;
      delete el.dataset.l4d2cDesc;
    }
  }

  function readCountNearLabel(root, labelRe) {
    if (!root) return null;
    // Texto "Online: 136" / "In Game: 24" en el bloque Players (no el banner propio)
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (parent?.closest?.("#l4d2c-hero-brand, .l4d2c-hero-stats, .l4d2c-hero-enhanced")) continue;
      const text = (walker.currentNode.textContent || "").replace(/\s+/g, " ").trim();
      if (!labelRe.test(text)) continue;
      const m = text.match(/(\d[\d\s.,]*)\s*$/);
      if (m) {
        const n = m[1].replace(/[^\d]/g, "");
        if (n) return n;
      }
      let node = parent;
      for (let i = 0; i < 4 && node; i++, node = node.parentElement) {
        if (node.closest?.("#l4d2c-hero-brand, .l4d2c-hero-stats")) continue;
        const full = (node.textContent || "").replace(/\s+/g, " ");
        const mm = full.match(labelRe);
        if (!mm) continue;
        const after = full.slice(mm.index + mm[0].length);
        const num = after.match(/(\d[\d\s.,]*)/);
        if (num) {
          const n = num[1].replace(/[^\d]/g, "");
          if (n) return n;
        }
      }
    }
    return null;
  }

  function syncHeroLiveCounters() {
    const onlineOut = document.getElementById("l4d2c-hero-online");
    const gameOut = document.getElementById("l4d2c-hero-ingame");
    const queueOut = document.getElementById("l4d2c-hero-inqueue");
    if (!onlineOut && !gameOut && !queueOut) return;

    const pick = (...candidates) => {
      for (const c of candidates) {
        if (c == null || c === "") continue;
        const n = String(c).replace(/[^\d]/g, "");
        if (n !== "") return n;
      }
      return null;
    };

    // Bloque Players de la página (Online / In Game / In Queue)
    const playersRoot =
      document.querySelector(".players") ||
      document.getElementById("allplayers") ||
      document.body;

    const fromDomOnline = readCountNearLabel(playersRoot, /online\s*:/i);
    const fromDomGame =
      readCountNearLabel(playersRoot, /in\s*game\s*:/i) ||
      readCountNearLabel(playersRoot, /en\s*partida\s*:/i);
    const fromDomQueue =
      readCountNearLabel(playersRoot, /in\s*queue\s*:/i) ||
      readCountNearLabel(playersRoot, /en\s*cola\s*:/i);

    // IDs antiguos de la web (por si vuelven)
    const onlineSrc = document.getElementById("_PsIBcj2")?.textContent?.trim();
    const gameSrc = document.getElementById("_T3NzoQO")?.textContent?.trim();
    const queueSrc = document.getElementById("_SyQObOa")?.textContent?.trim();

    const apiCounts = window.__l4d2cCounts;

    // Preferir DOM de Players; si sale 0 vacío, usar API o ids legacy
    const online = pick(
      fromDomOnline && fromDomOnline !== "0" ? fromDomOnline : null,
      apiCounts?.online,
      fromDomOnline,
      onlineSrc
    );
    const ingame = pick(
      fromDomGame && fromDomGame !== "0" ? fromDomGame : null,
      apiCounts?.in_game,
      fromDomGame,
      gameSrc
    );
    const inqueue = pick(
      fromDomQueue && fromDomQueue !== "0" ? fromDomQueue : null,
      apiCounts?.in_queue,
      fromDomQueue,
      queueSrc
    );

    if (onlineOut && online != null) onlineOut.textContent = online;
    if (gameOut && ingame != null) gameOut.textContent = ingame;
    if (queueOut && inqueue != null) queueOut.textContent = inqueue;
  }

  function enhanceWelcomeHero() {
    const hero = document.querySelector("div.newlook");
    if (!hero) return;

    hero.classList.add("l4d2c-hero-enhanced");

    if (!hero.querySelector(".l4d2c-neon-ring")) {
      const ring = document.createElement("span");
      ring.className = "l4d2c-neon-ring";
      ring.setAttribute("aria-hidden", "true");
      hero.append(ring);
    }

    if (!document.getElementById("l4d2c-hero-brand")) {
      const shotgunUrl = getEffectiveLogoUrl();
      const titleEl = hero.querySelector("._8KPKWEq");

      const brandBar = document.createElement("div");
      brandBar.id = "l4d2c-hero-brand";
      brandBar.className = "l4d2c-hero-brand";
      brandBar.innerHTML = `
        <span class="l4d2c-hero-emblem">
          <img src="${shotgunUrl}" alt="L4D2Center" />
        </span>
        <div class="l4d2c-hero-titles">
          <div class="l4d2c-hero-heading">
            <span id="l4d2c-hero-title-text"><span class="l4d2c-brand-l4d2">L4D2</span><span class="l4d2c-brand-center">CENTER</span></span>
            <span id="l4d2c-hero-chip" class="l4d2c-hero-chip">COMPETITIVE HUB</span>
          </div>
          <div class="l4d2c-hero-stats">
            <span class="l4d2c-hero-stat"><i class="dot-online"></i>Online: <strong id="l4d2c-hero-online">-</strong></span>
            <span class="l4d2c-hero-stat"><i class="dot-ingame"></i>En Partida: <strong id="l4d2c-hero-ingame">-</strong></span>
            <span class="l4d2c-hero-stat"><i class="dot-inqueue"></i>En Cola: <strong id="l4d2c-hero-inqueue">-</strong></span>
          </div>
        </div>
      `;

      if (titleEl && titleEl.parentNode === hero) {
        hero.insertBefore(brandBar, titleEl);
      } else {
        hero.prepend(brandBar);
      }
    }

    const actionsWrap = hero.querySelector("._Tm9vP2M");
    if (actionsWrap && !document.getElementById("l4d2c-hero-history-btn")) {
      const histBtn = document.createElement("button");
      histBtn.type = "button";
      histBtn.id = "l4d2c-hero-history-btn";
      histBtn.className = "l4d2c-hero-cta";
      histBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg><span>Match History</span>`;
      histBtn.addEventListener("click", () => {
        window.L4D2MatchHistory?.openHistoryOverlay?.();
      });
      actionsWrap.appendChild(histBtn);
    }

    syncHeroLiveCounters();
    applyBrandToDom();
  }

  function isNewerVersion(latest, current) {
    const a = String(latest || "").split(".").map((n) => parseInt(n, 10) || 0);
    const b = String(current || "").split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) > (b[i] || 0)) return true;
      if ((a[i] || 0) < (b[i] || 0)) return false;
    }
    return false;
  }

  async function checkPageUpdateBanner() {
    if (!chrome.runtime?.id || document.getElementById("l4d2c-page-update-banner")) return;
    const current = chrome.runtime.getManifest().version;
    const show = (ver, url, notes = "") => {
      if (!ver || !isNewerVersion(ver, current) || !document.body || document.getElementById("l4d2c-page-update-banner")) return;
      const box = document.createElement("div");
      box.id = "l4d2c-page-update-banner";
      box.style.cssText =
        "position:fixed;top:16px;right:16px;z-index:99999;display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:12px;background:var(--l4d2-panel-color,#1d2024);color:var(--l4d2-text-color,#fff);border:2px solid var(--l4d2-accent1,#a8c7fa);box-shadow:0 8px 28px rgba(0,0,0,0.45);font-size:13px;max-width:380px;";
      const safeNotes = String(notes || "").replace(/</g, "&lt;").slice(0, 140);
      box.innerHTML = `
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;color:var(--l4d2-accent1,#a8c7fa);">🚀 ¡Nueva actualización v${ver}!</div>
          <div style="font-size:11.5px;opacity:0.85;">${safeNotes || "Hay una versión nueva de L4D2Center-Custom en GitHub."}</div>
        </div>
        <a href="${url}" target="_blank" rel="noopener noreferrer" style="padding:6px 12px;border-radius:8px;background:var(--l4d2-accent1,#a8c7fa);color:var(--l4d2-play-text,#062e6f);font-weight:700;font-size:12px;text-decoration:none;white-space:nowrap;">Descargar</a>
        <button type="button" id="l4d2c-close-upd" style="background:transparent;border:none;color:inherit;cursor:pointer;font-size:15px;opacity:0.7;">✕</button>
      `;
      document.body.appendChild(box);
      box.querySelector("#l4d2c-close-upd")?.addEventListener("click", () => box.remove());
    };

    try {
      const { latestUpdateInfo, lastPageUpdCheck = 0 } = await chrome.storage.local.get(["latestUpdateInfo", "lastPageUpdCheck"]);
      if (latestUpdateInfo?.version && isNewerVersion(latestUpdateInfo.version, current)) {
        show(latestUpdateInfo.version, latestUpdateInfo.url, latestUpdateInfo.notes);
        return;
      }
      if (Date.now() - lastPageUpdCheck < 1800000) return;
      await chrome.storage.local.set({ lastPageUpdCheck: Date.now() });
      const res = await fetch("https://api.github.com/repos/MateoelproXD2020/L4D2-Enhanced-Custom/releases/latest");
      if (!res.ok) return;
      const data = await res.json();
      const latest = String(data?.tag_name || "").replace(/^v/i, "").trim();
      const url = data?.html_url || "https://github.com/MateoelproXD2020/L4D2-Enhanced-Custom/releases/latest";
      const notes = String(data?.body || "").replace(/\r?\n/g, " ").trim();
      if (latest && isNewerVersion(latest, current)) {
        await chrome.storage.local.set({ latestUpdateInfo: { version: latest, url, notes } });
        show(latest, url, notes);
      }
    } catch {
      // Ignore network errors
    }
  }

  async function init() {
    const settings = await chrome.storage.local.get([
      "autoReady",
      "enforceMaxVolume",
      "customLogoUrl",
      "customBannerUrl",
      "customBannerTitle",
      "customBannerBadge",
      "customHeaderTag",
      "customWallpaperUrl",
      "wallpaperPlaylist",
      "wallpaperOpacity",
      "compactMode",
      "hideMmr",
      "neonGlow",
      "snowParticles",
      "streamerMode",
      "customFont",
      "customWelcomeDesc",
      "customReadySoundUrl",
      "avoidList",
      "favoritePlayers",
    ]);
    setAutoReady(Boolean(settings.autoReady));
    enforceMaxVolumeEnabled = settings.enforceMaxVolume !== false;
    customReadySoundUrl = settings.customReadySoundUrl || "";
    chatAvoidSet = new Set((settings.avoidList || []).map((p) => String(p.steamId64 || p.steamId || "")));
    chatFavSet = new Set(Object.keys(settings.favoritePlayers || {}));
    const wallpaperChoices = Array.isArray(settings.wallpaperPlaylist)
      ? settings.wallpaperPlaylist.filter(Boolean)
      : [];
    const selectedWallpaper = wallpaperChoices.length
      ? wallpaperChoices[Math.floor(Math.random() * wallpaperChoices.length)]
      : settings.customWallpaperUrl || "";
    const [preparedBanner, preparedWallpaper] = await Promise.all([
      compactVideo(settings.customBannerUrl || "", "banner"),
      compactVideo(selectedWallpaper, "wallpaper"),
    ]);

    brandConfig = {
      customLogoUrl: settings.customLogoUrl || "",
      customBannerUrl: preparedBanner,
      customBannerTitle: settings.customBannerTitle || "L4D2 CENTER",
      customBannerBadge: settings.customBannerBadge ?? "COMPETITIVE HUB",
      customHeaderTag: settings.customHeaderTag ?? "CUSTOM",
      customWallpaperUrl: preparedWallpaper,
      wallpaperOpacity: Number(settings.wallpaperOpacity) || 62,
      compactMode: Boolean(settings.compactMode),
      hideMmr: Boolean(settings.hideMmr),
      neonGlow: Boolean(settings.neonGlow),
      snowParticles: Boolean(settings.snowParticles),
      streamerMode: Boolean(settings.streamerMode),
      customFont: settings.customFont || "",
      customWelcomeDesc: settings.customWelcomeDesc || "",
    };

    chrome.storage.onChanged.addListener(async (changes, namespace) => {
      if (namespace !== "local") return;
      if (changes.autoReady) {
        setAutoReady(Boolean(changes.autoReady.newValue));
      }
      if (changes.enforceMaxVolume) {
        enforceMaxVolumeEnabled = changes.enforceMaxVolume.newValue !== false;
        if (enforceVolumeEnabled) enforceMaxVolume();
      }
      if (changes.customReadySoundUrl) {
        customReadySoundUrl = changes.customReadySoundUrl.newValue || "";
      }
      if (changes.avoidList) {
        chatAvoidSet = new Set((changes.avoidList.newValue || []).map((p) => String(p.steamId64 || p.steamId || "")));
        enhanceGlobalChat();
      }
      if (changes.favoritePlayers) {
        chatFavSet = new Set(Object.keys(changes.favoritePlayers.newValue || {}));
        enhanceGlobalChat();
      }
      if (
        changes.customLogoUrl ||
        changes.customBannerUrl ||
        changes.customBannerTitle ||
        changes.customBannerBadge ||
        changes.customHeaderTag ||
        changes.customWallpaperUrl ||
        changes.wallpaperPlaylist ||
        changes.wallpaperOpacity ||
        changes.compactMode ||
        changes.hideMmr ||
        changes.neonGlow ||
        changes.snowParticles ||
        changes.streamerMode ||
        changes.customFont ||
        changes.customWelcomeDesc
      ) {
        if (changes.customLogoUrl) brandConfig.customLogoUrl = changes.customLogoUrl.newValue || "";
        if (changes.customBannerUrl) {
          brandConfig.customBannerUrl = await compactVideo(changes.customBannerUrl.newValue, "banner");
          if (!changes.customBannerUrl.newValue) videoDb("readwrite", (store) => store.delete("banner")).catch(() => {});
        }
        if (changes.customBannerTitle) brandConfig.customBannerTitle = changes.customBannerTitle.newValue || "L4D2 CENTER";
        if (changes.customBannerBadge) brandConfig.customBannerBadge = changes.customBannerBadge.newValue ?? "COMPETITIVE HUB";
        if (changes.customHeaderTag) brandConfig.customHeaderTag = changes.customHeaderTag.newValue ?? "CUSTOM";
        if (changes.customWallpaperUrl) {
          brandConfig.customWallpaperUrl = await compactVideo(changes.customWallpaperUrl.newValue, "wallpaper");
          if (!changes.customWallpaperUrl.newValue) videoDb("readwrite", (store) => store.delete("wallpaper")).catch(() => {});
        }
        if (changes.wallpaperPlaylist && !changes.customWallpaperUrl) {
          const list = Array.isArray(changes.wallpaperPlaylist.newValue)
            ? changes.wallpaperPlaylist.newValue.filter(Boolean)
            : [];
          const selected = list.length ? list[Math.floor(Math.random() * list.length)] : "";
          brandConfig.customWallpaperUrl = await compactVideo(selected, "wallpaper");
        }
        if (changes.wallpaperOpacity) brandConfig.wallpaperOpacity = Number(changes.wallpaperOpacity.newValue) || 62;
        if (changes.compactMode) brandConfig.compactMode = Boolean(changes.compactMode.newValue);
        if (changes.hideMmr) brandConfig.hideMmr = Boolean(changes.hideMmr.newValue);
        if (changes.neonGlow) brandConfig.neonGlow = Boolean(changes.neonGlow.newValue);
        if (changes.snowParticles) brandConfig.snowParticles = Boolean(changes.snowParticles.newValue);
        if (changes.streamerMode) brandConfig.streamerMode = Boolean(changes.streamerMode.newValue);
        if (changes.customFont) brandConfig.customFont = changes.customFont.newValue || "";
        if (changes.customWelcomeDesc) brandConfig.customWelcomeDesc = changes.customWelcomeDesc.newValue || "";
        applyBrandToDom();
      }
    });

    initLargeVideo();

    updateFavicon();
    enhanceHeaderBrand();
    enhanceWelcomeHero();
    enhanceGlobalChat();
    checkPageUpdateBanner();

    // Contadores del banner: refrescar desde el bloque Players / API
    syncHeroLiveCounters();
    setInterval(syncHeroLiveCounters, 2000);
    window.addEventListener("l4d2c-counts", () => syncHeroLiveCounters());

    await window.L4D2Sidebar?.init?.();
    await window.L4D2PersonalPanel?.init?.();
    window.L4D2MatchHistory?.init?.();
    await window.L4D2QueueMonitor?.init?.();

    // Prime user identity from API even on non-play pages (e.g., /profile/, /players/)
    window.L4D2Api?.identifyCurrentUserAsync?.();

    // Keyboard shortcuts: Alt+H (Match History), Alt+Q (Refresh Queue), Alt+C (Focus Chat)
    document.addEventListener("keydown", (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === "h") {
        e.preventDefault();
        window.L4D2MatchHistory?.openHistoryOverlay?.();
      } else if (key === "q") {
        e.preventDefault();
        window.L4D2QueueMonitor?.startScan?.(true);
      } else if (key === "c") {
        e.preventDefault();
        const chatInput = document.querySelector("#globalchat input, #globalchat textarea, .chat-input input");
        chatInput?.focus();
      }
    });

    let brandTimer = null;
    let pendingHeaderUpdate = false;
    let pendingHeroUpdate = false;
    let pendingChatUpdate = false;
    let pendingReadyUpdate = false;
    const containsSelector = (node, selector) =>
      node?.nodeType === 1 && (node.matches?.(selector) || node.querySelector?.(selector));
    const obs = new MutationObserver((records) => {
      for (const record of records) {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
        if (target?.closest?.("header.header, .header")) pendingHeaderUpdate = true;
        if (target?.closest?.("div.newlook")) pendingHeroUpdate = true;
        if (target?.closest?.("#globalchat")) pendingChatUpdate = true;
        if (target?.closest?.("#playerpanel")) pendingReadyUpdate = true;
        for (const node of record.addedNodes || []) {
          if (containsSelector(node, "header.header, .header")) pendingHeaderUpdate = true;
          if (containsSelector(node, "div.newlook")) pendingHeroUpdate = true;
          if (containsSelector(node, "#globalchat")) pendingChatUpdate = true;
          if (containsSelector(node, "#playerpanel")) pendingReadyUpdate = true;
        }
      }
      if (!pendingHeaderUpdate && !pendingHeroUpdate && !pendingChatUpdate && !pendingReadyUpdate) return;
      if (brandTimer) return;
      brandTimer = setTimeout(() => {
        brandTimer = null;
        if (pendingHeaderUpdate) enhanceHeaderBrand();
        if (pendingHeroUpdate) enhanceWelcomeHero();
        if (pendingChatUpdate) enhanceGlobalChat();
        if (pendingReadyUpdate) playReadySoundIfNeeded();
        pendingHeaderUpdate = pendingHeroUpdate = pendingChatUpdate = pendingReadyUpdate = false;
      }, 250);
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true });
    }

    enforceMaxVolume();
    setInterval(enforceMaxVolume, 1200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
