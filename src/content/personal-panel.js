// L4D2Center Enhanced Custom - Personal Player Card (play.html)

(function initPersonalPanel() {
  const MOUNT_ID = "l4d2-enhanced-personal-panel";
  let acLoading = false;
  let acRunning = false;
  let lastUserSignature = "";
  let dropdownTimer = null;

  function getBadgeClass(rateText, explicitBadgeClass) {
    if (explicitBadgeClass) return explicitBadgeClass;
    const num = parseInt(String(rateText || "").replace(/\D/g, ""), 10);
    if (isNaN(num) || num < 1000) return "badge0";
    if (num >= 9000) return "badge9";
    return `badge${Math.floor(num / 1000)}`;
  }

  async function resolveUserData() {
    const domUser = window.L4D2Api.getDomUserInfo();
    if (domUser && domUser.isLoggedIn) {
      return domUser;
    }

    try {
      const res = await window.L4D2Api.fetchCurrentMeAndCounts();
      if (res?.me?.steamId) {
        const mmrStr = res.me.mmr ? String(res.me.mmr) : "";
        return {
          steamId: res.me.steamId,
          nickname: res.me.nickname || "Jugador",
          avatar: window.L4D2Api.resolveAvatarUrl(res.me),
          mmr: mmrStr,
          badgeClass: `badge${window.L4D2Api.getBadgeNumber(res.me.mmr)}`,
          profileUrl: `https://l4d2center.com/profile/?steam_id=${res.me.steamId}`,
          memberImgs: [],
          isLoggedIn: true,
        };
      }
    } catch {
      // User not logged in or API unavailable
    }

    return null;
  }

  function findMountTarget() {
    const playerPanel = document.getElementById("playerpanel");
    if (!playerPanel || !playerPanel.parentNode) return null;
    return { parent: playerPanel.parentNode, beforeNode: playerPanel };
  }

  function setHeaderCompactState(isMounted) {
    document.documentElement.classList.toggle("l4d2c-personal-mounted", isMounted);
    if (document.body) {
      document.body.classList.toggle("l4d2c-personal-mounted", isMounted);
    }
  }

  async function authenticateAnticheat(btn) {
    const csrf = window.L4D2Api.getCsrfToken();
    const apiUrl = `${window.L4D2Api.API_ORIGIN}/v2/get_ac_login${csrf ? `?csrf=${encodeURIComponent(csrf)}` : ""}`;

    let token = "";
    try {
      const response = await fetch(apiUrl, { method: "GET", credentials: "include" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const decoded = window.L4D2Proto.decodeAntiCheatToken(bytes);
      if (!decoded.success || !decoded.token) {
        throw new Error(decoded.error || "No se recibió token de Anticheat");
      }
      token = decoded.token;
    } catch (err) {
      acLoading = false;
      updateAcButton(btn);
      window.L4D2QueueMonitor?.showToast?.(`Anticheat login: ${err.message}`, "info", 4000);
      return;
    }

    let authenticated = false;
    for (let attempt = 1; attempt <= 12; attempt++) {
      try {
        await fetch("http://localhost:51115/auth", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `key=${encodeURIComponent(token)}`,
        });
        authenticated = true;
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    acLoading = false;
    if (authenticated) {
      acRunning = true;
      await chrome.storage.session.set({ anticheatRunning: true });
      window.L4D2QueueMonitor?.showToast?.("Anticheat conectado correctamente", "success");
    } else {
      window.L4D2QueueMonitor?.showToast?.(
        "No se pudo conectar con localhost:51115. Verifica que el Anticheat esté abierto.",
        "error",
        4000
      );
    }
    updateAcButton(btn);
  }

  function updateAcButton(btn) {
    if (!btn) return;
    btn.disabled = acLoading;
    btn.classList.toggle("active", acRunning);
    const label = btn.querySelector("span");
    if (label) {
      label.textContent = acRunning ? "Anticheat Activo" : acLoading ? "Iniciando..." : "Anticheat";
    }
  }

  async function handleLaunchAnticheat(btn) {
    acLoading = true;
    updateAcButton(btn);

    const res = await chrome.runtime.sendMessage({ type: "launchAnticheat" });
    if (res && res.alreadyRunning) {
      await authenticateAnticheat(btn);
      return;
    }
    if (res && !res.success) {
      acLoading = false;
      updateAcButton(btn);
      window.L4D2QueueMonitor?.showToast?.(res.error || "Error al iniciar Anticheat", "error", 4500);
      return;
    }

    setTimeout(() => authenticateAnticheat(btn), 2500);
  }

  function renderCard(mountDiv, user) {
    const signature = JSON.stringify({
      steamId: user.steamId,
      nickname: user.nickname,
      avatar: user.avatar,
      mmr: user.mmr,
      badgeClass: user.badgeClass,
      acRunning,
      acLoading,
    });
    if (signature === lastUserSignature && mountDiv.querySelector(".l4d2-personal-card")) {
      return;
    }
    lastUserSignature = signature;

    mountDiv.innerHTML = "";

    const card = document.createElement("div");
    card.className = "l4d2-personal-card p1824 br mb24";

    // Left: Avatar + Dropdown + Name + MMR
    const left = document.createElement("div");
    left.className = "l4d2-personal-left";

    const avatarWrap = document.createElement("div");
    avatarWrap.className = "l4d2-avatar-wrapper";

    const avatarLink = document.createElement("a");
    avatarLink.href = user.profileUrl;
    avatarLink.target = "_blank";
    avatarLink.rel = "noopener noreferrer";
    avatarLink.className = "l4d2-personal-avatar-link";
    avatarLink.title = "Ver perfil";

    const avatarImg = document.createElement("img");
    avatarImg.src = user.avatar || window.L4D2Api.DEFAULT_AVATAR;
    avatarImg.alt = user.nickname || "Perfil";
    avatarImg.addEventListener("error", () => {
      avatarImg.src = window.L4D2Api.DEFAULT_AVATAR;
    });
    avatarLink.appendChild(avatarImg);

    const dropdown = document.createElement("div");
    dropdown.className = "l4d2-avatar-dropdown";
    dropdown.style.display = "none";

    const profileItem = document.createElement("a");
    profileItem.href = user.profileUrl;
    profileItem.target = "_blank";
    profileItem.rel = "noopener noreferrer";
    profileItem.className = "l4d2-drop-item";
    profileItem.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg><span>Profile</span>`;

    const updateItem = document.createElement("button");
    updateItem.type = "button";
    updateItem.className = "l4d2-drop-item";
    updateItem.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg><span>Update Info</span>`;
    updateItem.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nativeBtn = document.getElementById("_x-dViHO") || document.getElementById("header-update-info");
      if (nativeBtn) nativeBtn.click();
      dropdown.style.display = "none";
    });

    const logoutItem = document.createElement("button");
    logoutItem.type = "button";
    logoutItem.className = "l4d2-drop-item l4d2-drop-item--danger";
    logoutItem.innerHTML = `<svg viewBox="0 0 24 24"><path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"/></svg><span>Log Out</span>`;
    logoutItem.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nativeBtn = document.getElementById("_YUEh9Yu") || document.getElementById("header-log-out");
      if (nativeBtn) {
        nativeBtn.click();
      } else {
        window.location.href = "https://l4d2center.com/logout";
      }
      dropdown.style.display = "none";
    });

    dropdown.appendChild(profileItem);
    dropdown.appendChild(updateItem);
    dropdown.appendChild(logoutItem);

    avatarWrap.addEventListener("mouseenter", () => {
      if (dropdownTimer) clearTimeout(dropdownTimer);
      dropdown.style.display = "flex";
    });
    avatarWrap.addEventListener("mouseleave", () => {
      dropdownTimer = setTimeout(() => {
        dropdown.style.display = "none";
      }, 160);
    });

    avatarWrap.appendChild(avatarLink);
    avatarWrap.appendChild(dropdown);

    const info = document.createElement("div");
    info.className = "l4d2-personal-info";

    const nameLink = document.createElement("a");
    nameLink.href = user.profileUrl;
    nameLink.target = "_blank";
    nameLink.rel = "noopener noreferrer";
    nameLink.className = "l4d2-personal-name";
    nameLink.textContent = user.nickname || "Jugador";
    info.appendChild(nameLink);

    for (const m of user.memberImgs || []) {
      if (!m.src) continue;
      const icon = document.createElement("img");
      icon.src = m.src;
      icon.alt = m.alt || "";
      icon.className = "l4d2c-personal-member-icon";
      info.appendChild(icon);
    }

    if (user.mmr) {
      const rateBadge = document.createElement("div");
      const badgeCls = getBadgeClass(user.mmr, user.badgeClass);
      rateBadge.className = `header__rate ${badgeCls}`;
      rateBadge.textContent = user.mmr;
      info.appendChild(rateBadge);
    }

    left.appendChild(avatarWrap);
    left.appendChild(info);

    // Right: Anticheat & Match History buttons
    const right = document.createElement("div");
    right.className = "l4d2-personal-right";

    const acBtn = document.createElement("button");
    acBtn.type = "button";
    acBtn.id = "anticheat-panel-btn";
    acBtn.className = "l4d2-personal-btn l4d2-btn-ac";
    acBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/></svg><span>Anticheat</span>`;
    acBtn.addEventListener("click", () => handleLaunchAnticheat(acBtn));
    updateAcButton(acBtn);

    const mhBtn = document.createElement("button");
    mhBtn.type = "button";
    mhBtn.id = "l4d2-history-btn";
    mhBtn.className = "l4d2-personal-btn l4d2-btn-history";
    mhBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg><span>Match History</span>`;
    mhBtn.addEventListener("click", () => {
      window.L4D2MatchHistory?.openHistoryOverlay?.();
    });

    right.appendChild(acBtn);
    right.appendChild(mhBtn);

    card.appendChild(left);
    card.appendChild(right);
    mountDiv.appendChild(card);
  }

  async function ensureMounted() {
    const target = findMountTarget();
    if (!target) {
      setHeaderCompactState(false);
      return;
    }

    const user = await resolveUserData();
    if (!user || !user.isLoggedIn) {
      document.getElementById(MOUNT_ID)?.remove();
      setHeaderCompactState(false);
      return;
    }

    let mountDiv = document.getElementById(MOUNT_ID);
    if (!mountDiv) {
      mountDiv = document.createElement("div");
      mountDiv.id = MOUNT_ID;
    }

    if (mountDiv.parentNode !== target.parent || mountDiv.nextSibling !== target.beforeNode) {
      target.parent.insertBefore(mountDiv, target.beforeNode);
    }

    renderCard(mountDiv, user);
    setHeaderCompactState(true);
    loadQuickStats(mountDiv, user.steamId);
  }

  let lastStatsSid = "";
  async function loadQuickStats(mountDiv, steamId) {
    if (!steamId || lastStatsSid === steamId) return;
    lastStatsSid = steamId;
    try {
      const prof = await window.L4D2Api.fetchMatchHistory(steamId);
      const games = prof?.games?.history || [];
      if (!games.length) return;

      let wins = 0;
      let validCount = 0;
      let streak = 0;
      let streakType = null;

      for (const g of games) {
        const inA = (g.playersA || []).some((p) => p.steamId === steamId);
        const inB = (g.playersB || []).some((p) => p.steamId === steamId);
        if (!inA && !inB) continue;
        if (g.teamAScores === g.teamBScores) continue;
        const won = (inA && g.teamAScores > g.teamBScores) || (inB && g.teamBScores > g.teamAScores);
        validCount++;
        if (won) wins++;
        if (streakType === null) {
          streakType = won;
          streak = 1;
        } else if (streakType === won && validCount === streak + (games.indexOf(g) === streak ? 0 : 0)) {
          streak++;
        }
      }

      if (validCount === 0) return;
      const winrate = Math.round((wins / validCount) * 100);
      const card = mountDiv.querySelector(".l4d2-personal-panel") || mountDiv;
      let qs = card.querySelector(".l4d2c-quick-stats");
      if (!qs) {
        qs = document.createElement("div");
        qs.className = "l4d2c-quick-stats";
        card.appendChild(qs);
      }
      const streakLabel = streakType ? `🔥 ${streak}W` : `❄️ ${streak}L`;
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const todayMs = startOfToday.getTime();
      let todayW = 0;
      let todayL = 0;
      for (const g of games) {
        const rawTs = Number(g.endedAt || g.createdAt || 0);
        const tsMs = rawTs > 1e12 ? rawTs : rawTs * 1000;
        if (tsMs < todayMs) continue;
        const inA = (g.playersA || []).some((p) => p.steamId === steamId);
        const inB = (g.playersB || []).some((p) => p.steamId === steamId);
        if ((!inA && !inB) || g.teamAScores === g.teamBScores) continue;
        const won = (inA && g.teamAScores > g.teamBScores) || (inB && g.teamBScores > g.teamAScores);
        if (won) todayW++;
        else todayL++;
      }
      const todayChip =
        todayW + todayL > 0
          ? `<span class="l4d2c-qs-chip">Hoy: <strong>${todayW}W-${todayL}L</strong></span>`
          : "";

      const lastGame = games[0];
      const lastMap = lastGame?.campaignName || lastGame?.map || "";
      const lastScore = lastGame ? `${lastGame.teamAScores}-${lastGame.teamBScores}` : "";
      const lastChip = lastGame
        ? `<span class="l4d2c-qs-chip">Última: <strong>${lastMap ? `${lastMap} ` : ""}(${lastScore})</strong></span>`
        : "";
      qs.innerHTML = `
        <span class="l4d2c-qs-chip">Winrate: <strong>${winrate}%</strong></span>
        <span class="l4d2c-qs-chip">Racha: <strong>${streakLabel}</strong></span>
        <span class="l4d2c-qs-chip">Últimas: <strong>${wins}W - ${validCount - wins}L</strong></span>
        ${todayChip}
        ${lastChip}
        <button type="button" class="l4d2c-qs-chip" id="l4d2c-copy-my-profile" style="cursor:pointer;" title="Copiar enlace de tu perfil">📋 Copiar Perfil</button>
      `;
      qs.querySelector("#l4d2c-copy-my-profile")?.addEventListener("click", async () => {
        const url = `https://l4d2center.com/profile/?steam_id=${steamId}`;
        await navigator.clipboard.writeText(url).catch(() => {});
        window.L4D2QueueMonitor?.showToast?.("Enlace de tu perfil copiado", "success");
      });
    } catch {
      // Ignore stats error
    }
  }

  async function init() {
    try {
      const res = await chrome.storage.session.get("anticheatRunning");
      acRunning = Boolean(res?.anticheatRunning);
    } catch {
      acRunning = false;
    }

    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "session" && changes.anticheatRunning) {
        acRunning = Boolean(changes.anticheatRunning.newValue);
        const btn = document.getElementById("anticheat-panel-btn");
        updateAcButton(btn);
      }
    });

    await ensureMounted();

    let debounceTimer = null;
    const observer = new MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
        return !target?.closest?.("#globalchat");
      });
      if (!relevant || debounceTimer) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        ensureMounted();
      }, 250);
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.L4D2PersonalPanel = { init, ensureMounted };
})();
