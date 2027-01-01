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
    hideGlobalChat: false,
  };

  let particlesCanvas = null;
  let particlesRaf = 0;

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

  // Convierte un video base64 (texto enorme) en un Blob compacto
  function compactVideo(value, previous) {
    if (previous?.startsWith("blob:")) URL.revokeObjectURL(previous.split("#")[0]);
    if (!value?.startsWith("data:video/")) return value || "";
    try {
      const comma = value.indexOf(",");
      const type = value.slice(5, value.indexOf(";"));
      const bin = atob(value.slice(comma + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      // El sufijo permite que isVideoSource lo siga reconociendo
      return `${URL.createObjectURL(new Blob([bytes], { type }))}#.mp4`;
    } catch {
      return value;
    }
  }

  // Pausa los videos cuando la pestaña no está visible
  document.addEventListener("visibilitychange", () => {
    document.querySelectorAll("#l4d2c-hero-bg-video, #l4d2c-page-wallpaper-video").forEach((v) => {
      if (document.hidden) v.pause();
      else v.play().catch(() => {});
    });
  });

  // Video grande: se guarda como archivo (Blob) en IndexedDB, sin límite propio
  function videoDb(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open("l4d2c-media", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("files");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("files", mode);
        const req = action(tx.objectStore("files"));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
      };
    });
  }

  async function initLargeVideo() {
    const use = (blob) => {
      brandConfig.customWallpaperUrl = `${URL.createObjectURL(blob)}#.mp4`;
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
      await videoDb("readwrite", (st) => st.delete("wallpaper"));
      location.reload();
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
    let paused = localStorage.getItem("l4d2c-video-paused") === "1";
    button("", () => {
      paused = !paused;
      localStorage.setItem("l4d2c-video-paused", paused ? "1" : "0");
      sync();
    });
    const toggle = bar.lastElementChild;
    function sync() {
      toggle.textContent = paused ? "▶ Reanudar" : "⏸ Pausar";
      document.querySelectorAll(VIDEOS).forEach((v) => {
        if (paused) v.pause();
        else if (!document.hidden) v.play().catch(() => {});
      });
    }
    // Evita que otra parte de la extensión lo vuelva a arrancar
    document.addEventListener("play", (e) => {
      if (paused && e.target.matches?.(VIDEOS)) e.target.pause();
    }, true);
    sync();
    bar.append(input);
    document.body.append(bar);
    const saved = await videoDb("readonly", (st) => st.get("wallpaper")).catch(() => null);
    if (saved) use(saved);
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
    if (brandConfig.customLogoUrl) return brandConfig.customLogoUrl;
    if (!chrome.runtime?.id) return "";
    return chrome.runtime.getURL("icons/shotgun-logo.png");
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
          videoEl.autoplay = true;
          videoEl.muted = true;
          videoEl.loop = true;
          videoEl.playsInline = true;
          hero.prepend(videoEl);
        }
        if (videoEl.src !== mediaUrl) {
          videoEl.src = mediaUrl;
          videoEl.play().catch(() => {});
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
    document.body?.classList.toggle("l4d2c-hide-chat", Boolean(brandConfig.hideGlobalChat));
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
          wpVideo.autoplay = true;
          wpVideo.muted = true;
          wpVideo.loop = true;
          wpVideo.playsInline = true;
          wpVideo.setAttribute("autoplay", "");
          wpVideo.setAttribute("muted", "");
          wpVideo.setAttribute("loop", "");
          wpVideo.setAttribute("playsinline", "");
          document.body.prepend(wpVideo);
        }
        if (wpVideo.src !== wpUrl) {
          wpVideo.src = wpUrl;
          wpVideo.play().catch(() => {});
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

  function syncHeroLiveCounters() {
    const onlineSrc = document.getElementById("_PsIBcj2");
    const gameSrc = document.getElementById("_T3NzoQO");
    const queueSrc = document.getElementById("_SyQObOa");

    const onlineOut = document.getElementById("l4d2c-hero-online");
    const gameOut = document.getElementById("l4d2c-hero-ingame");
    const queueOut = document.getElementById("l4d2c-hero-inqueue");

    if (onlineOut && onlineSrc) onlineOut.textContent = onlineSrc.textContent.trim() || "0";
    if (gameOut && gameSrc) gameOut.textContent = gameSrc.textContent.trim() || "0";
    if (queueOut && queueSrc) queueOut.textContent = queueSrc.textContent.trim() || "0";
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
      "hideGlobalChat",
      "customReadySoundUrl",
      "avoidList",
      "favoritePlayers",
    ]);
    setAutoReady(Boolean(settings.autoReady));
    enforceMaxVolumeEnabled = settings.enforceMaxVolume !== false;
    customReadySoundUrl = settings.customReadySoundUrl || "";
    chatAvoidSet = new Set((settings.avoidList || []).map((p) => String(p.steamId64 || p.steamId || "")));
    chatFavSet = new Set(Object.keys(settings.favoritePlayers || {}));
    brandConfig = {
      customLogoUrl: settings.customLogoUrl || "",
      customBannerUrl: compactVideo(settings.customBannerUrl),
      customBannerTitle: settings.customBannerTitle || "L4D2 CENTER",
      customBannerBadge: settings.customBannerBadge ?? "COMPETITIVE HUB",
      customHeaderTag: settings.customHeaderTag ?? "CUSTOM",
      customWallpaperUrl: compactVideo((() => {
        const list = Array.isArray(settings.wallpaperPlaylist)
          ? settings.wallpaperPlaylist.filter(Boolean)
          : [];
        if (list.length > 0) {
          return list[Math.floor(Math.random() * list.length)];
        }
        return settings.customWallpaperUrl || "";
      })()),
      wallpaperOpacity: Number(settings.wallpaperOpacity) || 62,
      compactMode: Boolean(settings.compactMode),
      hideMmr: Boolean(settings.hideMmr),
      neonGlow: Boolean(settings.neonGlow),
      snowParticles: Boolean(settings.snowParticles),
      streamerMode: Boolean(settings.streamerMode),
      customFont: settings.customFont || "",
      customWelcomeDesc: settings.customWelcomeDesc || "",
      hideGlobalChat: Boolean(settings.hideGlobalChat),
    };

    chrome.storage.onChanged.addListener((changes, namespace) => {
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
        changes.wallpaperOpacity ||
        changes.compactMode ||
        changes.hideMmr ||
        changes.neonGlow ||
        changes.snowParticles ||
        changes.streamerMode ||
        changes.customFont ||
        changes.customWelcomeDesc ||
        changes.hideGlobalChat
      ) {
        if (changes.customLogoUrl) brandConfig.customLogoUrl = changes.customLogoUrl.newValue || "";
        if (changes.customBannerUrl) brandConfig.customBannerUrl = compactVideo(changes.customBannerUrl.newValue, brandConfig.customBannerUrl);
        if (changes.customBannerTitle) brandConfig.customBannerTitle = changes.customBannerTitle.newValue || "L4D2 CENTER";
        if (changes.customBannerBadge) brandConfig.customBannerBadge = changes.customBannerBadge.newValue ?? "COMPETITIVE HUB";
        if (changes.customHeaderTag) brandConfig.customHeaderTag = changes.customHeaderTag.newValue ?? "CUSTOM";
        if (changes.customWallpaperUrl) brandConfig.customWallpaperUrl = compactVideo(changes.customWallpaperUrl.newValue, brandConfig.customWallpaperUrl);
        if (changes.wallpaperOpacity) brandConfig.wallpaperOpacity = Number(changes.wallpaperOpacity.newValue) || 62;
        if (changes.compactMode) brandConfig.compactMode = Boolean(changes.compactMode.newValue);
        if (changes.hideMmr) brandConfig.hideMmr = Boolean(changes.hideMmr.newValue);
        if (changes.neonGlow) brandConfig.neonGlow = Boolean(changes.neonGlow.newValue);
        if (changes.snowParticles) brandConfig.snowParticles = Boolean(changes.snowParticles.newValue);
        if (changes.streamerMode) brandConfig.streamerMode = Boolean(changes.streamerMode.newValue);
        if (changes.customFont) brandConfig.customFont = changes.customFont.newValue || "";
        if (changes.customWelcomeDesc) brandConfig.customWelcomeDesc = changes.customWelcomeDesc.newValue || "";
        if (changes.hideGlobalChat) brandConfig.hideGlobalChat = Boolean(changes.hideGlobalChat.newValue);
        applyBrandToDom();
      }
    });

    initLargeVideo();

    updateFavicon();
    enhanceHeaderBrand();
    enhanceWelcomeHero();
    enhanceGlobalChat();
    checkPageUpdateBanner();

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
    const obs = new MutationObserver(() => {
      if (brandTimer) return;
      brandTimer = setTimeout(() => {
        brandTimer = null;
        enhanceHeaderBrand();
        enhanceWelcomeHero();
        enhanceGlobalChat();
        playReadySoundIfNeeded();
      }, 250);
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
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
