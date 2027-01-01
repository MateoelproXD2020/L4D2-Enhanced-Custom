// L4D2Center Enhanced Custom - Live Queue Monitor (General, Competitiva, Casual) & Avoid System

(function initQueueMonitor() {
  const PANEL_ID = "l4d2-queue-monitor";
  const LIVE_TICK_MS = 5000;
  const FULL_SCAN_MAX_AGE_MS = 45000;
  const LIVE_BACKOFF_MAX_MS = 30000;

  let queuePlayers = [];
  let currentMe = null;
  let counts = { online: 0, in_game: 0, in_queue: 0 };
  let activeTab = "all"; // "all" | "comp" | "casual"
  let selectedPartyFilter = "all"; // "all" | groupKey
  let avoidList = [];
  let playerNotes = {};
  let favoritePlayers = {};
  let isScanning = false;
  let pendingRescan = false;
  let lastAlertedKey = "";
  let lastFavAlertedKey = "";
  let customAlertSoundUrl = "";
  let refreshTimer = null;
  let lastObservedQueueCount = "";
  let lastObservedPlayerPanelMode = "";
  let sharedCount = 0;
  let queueStartedAt = 0;
  let queueTimerInterval = null;
  let liveTimer = null;
  let lastLiveCount = null;
  let lastFullScanAt = 0;
  let liveBackoffMs = LIVE_TICK_MS;
  let liveInFlight = false;

  const ICONS = {
    queue: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`,
    refresh: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`,
    avoid: `<svg width="14" height="14" viewBox="0 0 416 472" fill="currentColor"><path d="M10 402q19 27 53 27h288q32 0 53-27q21-32 5-67l-75-162l-71-132Q247 7 208 7q-40 0-55 34L82 173L5 333q-13 39 5 69m36-47l75-160l70-133q6-12 19-12t19 12l69 133l76 162q9 14-2 23q-9 9-17 9H63q-8 0-17-9q-6-16 0-25m162-75q21 0 21-21v-86q0-21-21-21t-21 21v86q0 21 21 21m21 43q0 8-6 14.5t-15 6.5t-15-6.5t-6-14.5q0-9 6-15.5t15-6.5t15 6.5t6 15.5"/></svg>`,
    remove: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>`,
    warning: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>`,
  };

  function showToast(message, type = "info", duration = 3200) {
    if (!document.body) return;
    const toast = document.createElement("div");
    toast.className = `l4d2-notification l4d2-notification--${type}`;

    const content = document.createElement("div");
    content.className = "l4d2-notification__content";

    const icon = document.createElement("span");
    icon.className = "l4d2-notification__icon";
    icon.textContent = type === "success" ? "✓" : type === "error" ? "⚠" : "ℹ";

    const msg = document.createElement("span");
    msg.className = "l4d2-notification__message";
    msg.textContent = message;

    content.appendChild(icon);
    content.appendChild(msg);
    toast.appendChild(content);
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("l4d2-notification--show"));
    setTimeout(() => {
      toast.classList.remove("l4d2-notification--show");
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  function isAvoided(steamId) {
    const sid = String(steamId || "");
    return avoidList.some((p) => String(p.steamId64 || p.steamId) === sid);
  }

  function playQueueAlertSound() {
    if (!customAlertSoundUrl) return;
    try {
      const a = new Audio(customAlertSoundUrl);
      a.volume = 1.0;
      a.play().catch(() => {});
    } catch {
      // Ignore audio errors
    }
  }

  async function loadAvoidList() {
    const res = await chrome.storage.local.get(["avoidList", "playerNotes", "favoritePlayers", "customAlertSoundUrl"]);
    avoidList = Array.isArray(res.avoidList) ? res.avoidList : [];
    playerNotes = res.playerNotes && typeof res.playerNotes === "object" ? res.playerNotes : {};
    favoritePlayers = res.favoritePlayers && typeof res.favoritePlayers === "object" ? res.favoritePlayers : {};
    customAlertSoundUrl = res.customAlertSoundUrl || "";
  }

  async function toggleFavorite(steamId, nickname) {
    const sid = String(steamId || "");
    if (!sid) return;
    if (favoritePlayers[sid]) {
      delete favoritePlayers[sid];
      showToast(`${nickname || sid} quitado de favoritos`, "info");
    } else {
      favoritePlayers[sid] = nickname || sid;
      showToast(`⭐ ${nickname || sid} agregado a favoritos`, "success");
    }
    await chrome.storage.local.set({ favoritePlayers });
    renderPanel();
    syncAllPlayersAvoidButtons();
  }

  async function editPlayerNote(steamId, nickname) {
    const sid = String(steamId || "");
    if (!sid) return;
    const current = playerNotes[sid] || "";
    const next = window.prompt(`Nota personal para ${nickname || sid} (deja vacío para borrar):`, current);
    if (next === null) return;
    const trimmed = next.trim().slice(0, 60);
    if (trimmed) {
      playerNotes[sid] = trimmed;
      showToast(`Nota guardada para ${nickname || sid}`, "success");
    } else {
      delete playerNotes[sid];
      showToast(`Nota eliminada`, "info");
    }
    await chrome.storage.local.set({ playerNotes });
    renderPanel();
  }

  async function saveAvoidList() {
    await chrome.storage.local.set({ avoidList });
  }

  async function addToAvoidList(steamId64, nickname) {
    const sid = String(steamId64 || "");
    if (!sid) return;
    if (isAvoided(sid)) {
      showToast(`${nickname || sid} ya está en tu lista de avoid`, "info");
      return;
    }
    avoidList = [
      ...avoidList,
      { steamId64: sid, nickname: nickname || sid, addedAt: Date.now() },
    ];
    await saveAvoidList();
    showToast(`${nickname || sid} agregado a tu lista de avoid`, "success");
    renderPanel();
    syncAllPlayersAvoidButtons();
  }

  async function removeFromAvoidList(steamId64) {
    const sid = String(steamId64 || "");
    const existing = avoidList.find((p) => String(p.steamId64 || p.steamId) === sid);
    avoidList = avoidList.filter((p) => String(p.steamId64 || p.steamId) !== sid);
    await saveAvoidList();
    if (existing) {
      showToast(`${existing.nickname || sid} eliminado de la lista de avoid`, "success");
    }
    renderPanel();
    syncAllPlayersAvoidButtons();
  }

  function updateStatusText(text) {
    const el = document.getElementById("qm-status-text");
    if (el) el.textContent = text;
  }

  function setActiveTab(tabName) {
    activeTab = tabName;
    selectedPartyFilter = "all";
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      panel.querySelectorAll("[data-qm-tab]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.getAttribute("data-qm-tab") === activeTab);
      });
    }
    renderPanel();
  }

  function triggerSearchForMode(queueType) {
    const leaveBtn = document.querySelector('.queue a._eXlsv-Z, .queue a[onclick*="_b60a0c"]');
    if (leaveBtn && currentMe?.isInQueue) {
      window.L4D2Api.setLastSelectedQueueType(0);
      leaveBtn.click();
      setTimeout(() => startScan(true), 600);
      setTimeout(() => startScan(true), 1800);
      return;
    }

    window.L4D2Api.setLastSelectedQueueType(queueType);

    const selector =
      queueType === 2
        ? '.search-main-item_casual a._679yzzq, a[onclick*="_ee4040(2)"]'
        : '.search-main-item_hunter a._679yzzq, a[onclick*="_ee4040(1)"]';
    const btn = document.querySelector(selector);
    if (btn) {
      btn.click();
      setTimeout(() => startScan(true), 700);
      setTimeout(() => startScan(true), 2000);
    } else {
      showToast(
        "El botón de búsqueda no está disponible ahora (verifica sesión o estado de partida).",
        "info"
      );
    }
  }

  function createPanelIfNeeded() {
    const playerPanel = document.getElementById("playerpanel");
    if (!playerPanel || !playerPanel.parentNode) return null;

    let panel = document.getElementById(PANEL_ID);
    if (panel) {
      if (!document.documentElement.dataset.l4d2cLayout && panel.previousElementSibling !== playerPanel) {
        playerPanel.parentNode.insertBefore(panel, playerPanel.nextSibling);
      }
      return panel;
    }

    panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.className = "queue-monitor-panel p1824 br mb24";
    panel.innerHTML = `
      <div class="qm-head">
        <div class="qm-head__left">
          <div class="qm-head__title">
            ${ICONS.queue}
            <span>Colas</span>
          </div>
          <div class="qm-tabs" role="tablist">
            <button type="button" class="qm-tab is-active" data-qm-tab="all">
              En Cola <span id="qm-count" class="qm-count-badge">0</span>
            </button>
          </div>
        </div>
        <div class="qm-head__right">
          <span id="qm-queue-timer" class="qm-status-text" style="display:none;color:var(--l4d2-accent1);font-weight:700;"></span>
          <span id="qm-status-text" class="qm-status-text"></span>
          <span id="qm-live" class="qm-live" title="La cola se consulta cada pocos segundos">EN VIVO</span>
          <button type="button" class="queue-monitor__refresh-btn" id="qm-refresh" title="Actualizar cola">
            ${ICONS.refresh}
          </button>
        </div>
      </div>
      <div class="queue-monitor__alert" id="qm-alert" style="display:none;">
        ${ICONS.warning}
        <span id="qm-alert-text"></span>
      </div>
      <div class="qm-info-banner" id="qm-info-banner" style="display:none;"></div>
      <div class="qm-mode-bar" id="qm-mode-bar" style="display:none;"></div>
      <div class="qm-party-filter-bar" id="qm-party-filters" style="display:none;"></div>
      <div class="qm-main">
        <div class="qm-list" id="qm-list">
          <div class="queue-monitor__empty">Escaneando jugadores en cola...</div>
        </div>
      </div>
    `;

    playerPanel.parentNode.insertBefore(panel, playerPanel.nextSibling);

    panel.querySelector("#qm-refresh")?.addEventListener("click", () => {
      startScan();
    });

    panel.querySelectorAll("[data-qm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setActiveTab(btn.getAttribute("data-qm-tab") || "all");
      });
    });

    return panel;
  }

  function renderPlayerRow(player) {
    const avoided = isAvoided(player.steamId);
    const row = document.createElement("div");
    row.className = `qm-player-row${avoided ? " qm-player-row--avoided" : ""}`;
    row.dataset.steamid = player.steamId;

    // Left: Avatar + Name + Meta
    const left = document.createElement("div");
    left.className = "qm-player-left";

    const avatarLink = document.createElement("a");
    avatarLink.href = `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(player.steamId)}`;
    avatarLink.target = "_blank";
    avatarLink.rel = "noopener noreferrer";
    avatarLink.className = "qm-player-avatar-link";

    const avatarImg = document.createElement("img");
    avatarImg.className = "qm-player-avatar is-inqueue";
    avatarImg.src = window.L4D2Api.resolveAvatarUrl(player);
    avatarImg.alt = player.nickname || "Player";
    avatarImg.addEventListener("error", () => {
      avatarImg.src = window.L4D2Api.DEFAULT_AVATAR;
    });
    avatarLink.appendChild(avatarImg);

    const info = document.createElement("div");
    info.className = "qm-player-info";

    const nameLink = document.createElement("a");
    nameLink.href = `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(player.steamId)}`;
    nameLink.target = "_blank";
    nameLink.rel = "noopener noreferrer";
    nameLink.className = "qm-player-name";
    nameLink.textContent = player.nickname || player.steamId;

    const steamIdLine = document.createElement("div");
    steamIdLine.className = "qm-player-steamid";
    steamIdLine.textContent = player.steamId;

    const meta = document.createElement("div");
    meta.className = "qm-player-meta";

    const statusTag = document.createElement("span");
    statusTag.className = "qm-status-tag qm-status-tag--inqueue";
    statusTag.textContent =
      player.queueType === 2
        ? "En Cola Casual"
        : player.queueType === 1
        ? "En Cola Competitiva"
        : "En Cola";
    meta.appendChild(statusTag);

    if (player.partyMembersCount > 1) {
      const partyTag = document.createElement("span");
      partyTag.className = "queue-monitor__party";
      partyTag.textContent = `En Party (${player.partyMembersCount})`;
      meta.appendChild(partyTag);
    }

    if (player.fromShared) {
      const sharedTag = document.createElement("span");
      sharedTag.className = "qm-source-pill qm-source-pill--shared";
      sharedTag.title = "Estado compartido por la extensión de este jugador";
      sharedTag.textContent = "Extensión";
      meta.appendChild(sharedTag);
    } else if (player.fromChat) {
      const chatTag = document.createElement("span");
      chatTag.className = "qm-source-pill";
      chatTag.textContent = "Chat";
      meta.appendChild(chatTag);
    }

    if (avoided) {
      const avoidBadge = document.createElement("span");
      avoidBadge.className = "queue-monitor__avoid-badge";
      avoidBadge.textContent = "AVOID";
      meta.appendChild(avoidBadge);
    }

    if (favoritePlayers[player.steamId]) {
      const favBadge = document.createElement("span");
      favBadge.className = "qm-fav-pill";
      favBadge.textContent = "★ Fav";
      meta.appendChild(favBadge);
    }

    if (playerNotes[player.steamId]) {
      const noteBadge = document.createElement("span");
      noteBadge.className = "qm-note-pill";
      noteBadge.title = playerNotes[player.steamId];
      noteBadge.textContent = `📝 ${playerNotes[player.steamId]}`;
      meta.appendChild(noteBadge);
    }

    info.appendChild(nameLink);
    info.appendChild(steamIdLine);
    info.appendChild(meta);
    left.appendChild(avatarLink);
    left.appendChild(info);

    // Right: Casual MMR + Ranked MMR + Avoid Action
    const right = document.createElement("div");
    right.className = "qm-player-right";

    if (player.casualMmr > 0) {
      const casualBadge = document.createElement("span");
      casualBadge.className = "qm-casual-mmr";
      casualBadge.title = "MMR en modo Casual";
      casualBadge.textContent = `Casual: ${player.casualMmr}`;
      right.appendChild(casualBadge);
    }

    if (player.mmr > 0) {
      const badgeNum = window.L4D2Api.getBadgeNumber(player.mmr);
      const mmrBadge = document.createElement("div");
      mmrBadge.className = `queue-monitor__mmr qm-badge qm-badge--${badgeNum}`;
      mmrBadge.title = "MMR en modo Competitivo";
      mmrBadge.style.backgroundImage = `url('https://l4d2center.com/images/badges/${badgeNum}.svg')`;
      mmrBadge.textContent = String(player.mmr);
      right.appendChild(mmrBadge);
    } else {
      const unrankedPill = document.createElement("div");
      unrankedPill.className = "queue-monitor__mmr qm-badge--calibrating";
      const cachedEst = window.L4D2Api.getCachedCalibrationEstimate?.(player.steamId);
      if (cachedEst && cachedEst.estimate > 0) {
        unrankedPill.textContent = `~${cachedEst.estimate} (Cal.)`;
        unrankedPill.title = `MMR estimado según sus últimas partidas (${cachedEst.gamesCount} jugadas)`;
      } else {
        unrankedPill.textContent = "Calibrando";
        unrankedPill.title = "Jugador unranked en calibración (calculando estimado...)";
        (async () => {
          const res = await window.L4D2Api.estimateCalibrationMmr?.(player.steamId);
          if (!res || !unrankedPill.isConnected) return;
          if (res.estimate > 0) {
            unrankedPill.textContent = `~${res.estimate} (Cal.)`;
            unrankedPill.title = `MMR estimado según sus últimas partidas (${res.gamesCount} jugadas)`;
          } else {
            unrankedPill.textContent = `Calibrando (${res.gamesCount}p)`;
            unrankedPill.title = "Sin partidas suficientes con MMR visible para estimar";
          }
        })();
      }
      right.appendChild(unrankedPill);
    }

    const statsBtn = document.createElement("button");
    statsBtn.type = "button";
    statsBtn.className = "l4d2c-row-extra-btn";
    statsBtn.title = "Ver Match History y Stats (sin suscripción)";
    statsBtn.textContent = "📊";
    statsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.L4D2MatchHistory?.openHistoryOverlay?.(player.steamId);
    });
    right.appendChild(statsBtn);

    const favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = `l4d2c-row-extra-btn${favoritePlayers[player.steamId] ? " is-active" : ""}`;
    favBtn.title = favoritePlayers[player.steamId] ? "Quitar de favoritos" : "Agregar a favoritos";
    favBtn.textContent = "★";
    favBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleFavorite(player.steamId, player.nickname);
    });
    right.appendChild(favBtn);

    const noteBtn = document.createElement("button");
    noteBtn.type = "button";
    noteBtn.className = `l4d2c-row-extra-btn${playerNotes[player.steamId] ? " is-active" : ""}`;
    noteBtn.title = playerNotes[player.steamId] ? `Nota: ${playerNotes[player.steamId]}` : "Agregar nota personal";
    noteBtn.textContent = "📝";
    noteBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      editPlayerNote(player.steamId, player.nickname);
    });
    right.appendChild(noteBtn);

    const avoidBtn = document.createElement("button");
    avoidBtn.type = "button";
    avoidBtn.className = `queue-monitor__action-btn ${avoided ? "queue-monitor__action-btn--remove" : "queue-monitor__action-btn--avoid"}`;
    avoidBtn.title = avoided ? "Quitar de avoid" : "Agregar a avoid";
    avoidBtn.innerHTML = avoided ? ICONS.remove : ICONS.avoid;
    avoidBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isAvoided(player.steamId)) {
        removeFromAvoidList(player.steamId);
      } else {
        addToAvoidList(player.steamId, player.nickname);
      }
    });
    right.appendChild(avoidBtn);

    row.appendChild(left);
    row.appendChild(right);
    return row;
  }

  function resolvePartyGroupKey(player) {
    if (player.isMyParty && player.partyGroupId) return player.partyGroupId;
    if (player.partyKey) return player.partyKey;
    if (Array.isArray(player.myParty) && player.myParty.length > 1) {
      const ids = Array.from(
        new Set([player.steamId, ...player.myParty.map((m) => m.steamId)].filter(Boolean))
      ).sort();
      if (ids.length > 1) return `roster:${ids.join(",")}`;
    }
    return "";
  }

  function renderGroupedQueueList(listEl, players) {
    const sortPlayers = (arr) =>
      [...arr].sort((a, b) => {
        const aAv = isAvoided(a.steamId) ? 0 : 1;
        const bAv = isAvoided(b.steamId) ? 0 : 1;
        if (aAv !== bAv) return aAv - bAv;
        return (b.mmr || 0) - (a.mmr || 0);
      });

    const groupsMap = new Map();
    const solos = [];

    for (const p of players) {
      const key = resolvePartyGroupKey(p);
      if (key) {
        if (!groupsMap.has(key)) {
          groupsMap.set(key, {
            key,
            isMyParty: Boolean(p.isMyParty),
            members: [],
          });
        }
        groupsMap.get(key).members.push(p);
      } else {
        solos.push(p);
      }
    }

    const frag = document.createDocumentFragment();
    const groups = Array.from(groupsMap.values()).filter((g) => g.members.length > 0);
    groups.sort((a, b) => (a.isMyParty === b.isMyParty ? 0 : a.isMyParty ? -1 : 1));

    let externalPartyIndex = 1;
    const labeledGroups = groups.map((group) => ({
      ...group,
      label: group.isMyParty ? "Tu Party" : `Party ${externalPartyIndex++}`,
    }));

    const filterBar = document.getElementById("qm-party-filters");
    if (filterBar) {
      if (labeledGroups.length > 0) {
        filterBar.innerHTML = "";
        filterBar.style.display = "flex";

        const allChip = document.createElement("button");
        allChip.type = "button";
        allChip.className = `qm-party-chip${selectedPartyFilter === "all" ? " is-active" : ""}`;
        allChip.textContent = `Todos (${players.length})`;
        allChip.addEventListener("click", () => {
          selectedPartyFilter = "all";
          renderPanel();
        });
        filterBar.appendChild(allChip);

        for (const grp of labeledGroups) {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = `qm-party-chip${selectedPartyFilter === grp.key ? " is-active" : ""}`;
          chip.textContent = `${grp.label} (${grp.members.length})`;
          chip.addEventListener("click", () => {
            selectedPartyFilter = grp.key;
            renderPanel();
          });
          filterBar.appendChild(chip);
        }
      } else {
        filterBar.style.display = "none";
      }
    }

    const visibleGroups =
      selectedPartyFilter === "all"
        ? labeledGroups
        : labeledGroups.filter((g) => g.key === selectedPartyFilter);

    for (const group of visibleGroups) {
      const card = document.createElement("div");
      card.className = `qm-party-group${group.isMyParty ? " is-my-party" : ""}`;

      const header = document.createElement("div");
      header.className = "qm-party-group__head";

      const title = document.createElement("span");
      title.className = "qm-party-group__title";
      title.textContent = `${group.label} (${group.members.length})`;

      const sub = document.createElement("span");
      sub.className = "qm-party-group__badge";
      sub.textContent = "Grupo en Party";

      header.appendChild(title);
      header.appendChild(sub);
      card.appendChild(header);

      const body = document.createElement("div");
      body.className = "qm-party-group__list";
      for (const m of sortPlayers(group.members)) {
        body.appendChild(renderPlayerRow(m));
      }
      card.appendChild(body);
      frag.appendChild(card);
    }

    if (selectedPartyFilter === "all" && solos.length > 0) {
      if (visibleGroups.length > 0) {
        const soloHeader = document.createElement("div");
        soloHeader.className = "qm-solo-divider";
        soloHeader.textContent = `Otros en cola (${solos.length})`;
        frag.appendChild(soloHeader);
      }
      for (const p of sortPlayers(solos)) {
        frag.appendChild(renderPlayerRow(p));
      }
    }

    listEl.innerHTML = "";
    listEl.appendChild(frag);
  }

  function renderModeBar(modeBar, modeType) {
    if (!modeBar) return;
    modeBar.innerHTML = "";
    modeBar.style.display = "flex";

    const isComp = modeType === 1;
    const isMyModeActive =
      Boolean(currentMe?.isInQueue) &&
      ((isComp && (currentMe.queueType || currentMe.partyQueueType || 1) !== 2) ||
        (!isComp && (currentMe.queueType || currentMe.partyQueueType) === 2));

    const leftInfo = document.createElement("div");
    leftInfo.className = "qm-mode-bar__info";

    const title = document.createElement("strong");
    title.textContent = isComp ? "Cola Competitiva (5v5 / Ranked)" : "Cola Casual";

    const sub = document.createElement("span");
    sub.textContent = isMyModeActive
      ? "Tu cuenta está buscando actualmente en este modo."
      : "L4D2Center solo expone el modo exacto para tu propia búsqueda/party.";

    leftInfo.appendChild(title);
    leftInfo.appendChild(sub);

    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = `qm-mode-bar__btn${isMyModeActive ? " is-danger" : ""}`;
    actionBtn.textContent = isMyModeActive
      ? "Salir de Cola"
      : isComp
      ? "Buscar Competitiva"
      : "Buscar Casual";
    actionBtn.addEventListener("click", () => triggerSearchForMode(modeType));

    modeBar.appendChild(leftInfo);
    modeBar.appendChild(actionBtn);
  }

  function renderPanel() {
    const panel = createPanelIfNeeded();
    if (!panel) return;

    const listEl = panel.querySelector("#qm-list");
    const queueCountEl = panel.querySelector("#qm-count");
    const compCountEl = panel.querySelector("#qm-comp-count");
    const casualCountEl = panel.querySelector("#qm-casual-count");
    const alertEl = panel.querySelector("#qm-alert");
    const alertTextEl = panel.querySelector("#qm-alert-text");
    const infoBanner = panel.querySelector("#qm-info-banner");
    const modeBar = panel.querySelector("#qm-mode-bar");

    const compPlayers = queuePlayers.filter((p) => p.queueType === 1);
    const casualPlayers = queuePlayers.filter((p) => p.queueType === 2);

    const qCountDisplay = Math.max(queuePlayers.length, counts.in_queue || 0);
    if (queueCountEl) queueCountEl.textContent = String(qCountDisplay);
    if (compCountEl) compCountEl.textContent = String(compPlayers.length);
    if (casualCountEl) casualCountEl.textContent = String(casualPlayers.length);

    const avoidedInQueue = queuePlayers.filter((p) => isAvoided(p.steamId));
    if (alertEl && alertTextEl) {
      if (avoidedInQueue.length > 0) {
        const names = avoidedInQueue.map((p) => p.nickname || p.steamId).join(", ");
        alertTextEl.textContent = `¡Jugadores en avoid en cola! ${names}`;
        alertEl.style.display = "flex";
      } else {
        alertEl.style.display = "none";
      }
    }

      if (activeTab === "comp" || activeTab === "casual") {
        const modeType = activeTab === "casual" ? 2 : 1;
        renderModeBar(modeBar, modeType);
        if (infoBanner) infoBanner.style.display = "none";
      } else {
        if (modeBar) modeBar.style.display = "none";
        if (infoBanner) {
          const expected = counts.in_queue || 0;
          const detected = queuePlayers.length;
          if (expected > detected && expected > 0) {
            infoBanner.textContent = `Mostrando ${detected} de ${expected} en cola. L4D2Center no publica la cola de los demás: aparecen tú/tu party y quienes hablen en Global Chat estando en cola.`;
            infoBanner.style.display = "block";
          } else {
            infoBanner.style.display = "none";
          }
        }
      }

    const activeList =
      activeTab === "comp"
        ? compPlayers
        : activeTab === "casual"
        ? casualPlayers
        : queuePlayers;

    if (!listEl) return;

    if (activeList.length === 0) {
      const filterBar = document.getElementById("qm-party-filters");
      if (filterBar) filterBar.style.display = "none";
      listEl.innerHTML = "";
      const empty = document.createElement("div");
      empty.className = "queue-monitor__empty";

      if (activeTab === "comp" || activeTab === "casual") {
        const modeName = activeTab === "casual" ? "Cola Casual" : "Cola Competitiva";
        const msg = document.createElement("div");
        msg.textContent =
          qCountDisplay > 0
            ? `No estás buscando en ${modeName}. Hay ${qCountDisplay} jugadores en cola general cuyo modo no publica el servidor.`
            : `No hay jugadores visibles en ${modeName}.`;
        empty.appendChild(msg);

        if (qCountDisplay > 0) {
          const switchBtn = document.createElement("button");
          switchBtn.type = "button";
          switchBtn.className = "qm-empty-switch-btn";
          switchBtn.textContent = `Ver ${qCountDisplay} en Cola General`;
          switchBtn.addEventListener("click", () => setActiveTab("all"));
          empty.appendChild(switchBtn);
        }
      } else {
        empty.textContent =
          (counts.in_queue || 0) > 0
            ? `Hay ${counts.in_queue} en cola según el servidor, pero L4D2Center no expuso sus perfiles individuales en la lista pública ni en el chat.`
            : "No hay jugadores en cola";
      }

      listEl.appendChild(empty);
      return;
    }

    renderGroupedQueueList(listEl, activeList);
  }

  async function startScan(forceQueue = false) {
    if (isScanning) {
      if (forceQueue) pendingRescan = true;
      return;
    }
    const panel = createPanelIfNeeded();
    if (!panel) return;

    isScanning = true;
    const refreshBtn = panel.querySelector("#qm-refresh");
    if (refreshBtn) refreshBtn.classList.add("is-spinning");
    updateStatusText("Actualizando...");

    try {
      const res = await window.L4D2Api.scanQueuePlayers();
      queuePlayers = res.inQueuePlayers || [];
      currentMe = res.me || null;
      counts = res.count || { online: 0, in_game: 0, in_queue: 0 };
      // Exponer contadores al banner Welcome (main.js los lee)
      try {
        window.__l4d2cCounts = { ...counts };
        window.dispatchEvent(new CustomEvent("l4d2c-counts", { detail: counts }));
      } catch (_) { /* ignore */ }
      lastLiveCount = counts.in_queue ?? lastLiveCount;
      sharedCount = res.sharedCount || 0;

      const isMeInQueue = Boolean(currentMe?.isInQueue || document.querySelector("#playerpanel .queue"));
      const timerEl = document.getElementById("qm-queue-timer");
      if (isMeInQueue) {
        if (!queueStartedAt) queueStartedAt = Date.now();
        if (!queueTimerInterval) {
          queueTimerInterval = setInterval(() => {
            const el = document.getElementById("qm-queue-timer");
            if (!el || !queueStartedAt) return;
            const sec = Math.floor((Date.now() - queueStartedAt) / 1000);
            const mm = String(Math.floor(sec / 60)).padStart(2, "0");
            const ss = String(sec % 60).padStart(2, "0");
            el.textContent = `⏱ ${mm}:${ss}`;
            el.style.display = "inline";
          }, 1000);
        }
      } else {
        queueStartedAt = 0;
        if (queueTimerInterval) {
          clearInterval(queueTimerInterval);
          queueTimerInterval = null;
        }
        if (timerEl) timerEl.style.display = "none";
      }

      const avoidedInQueue = queuePlayers.filter((p) => isAvoided(p.steamId));
      if (avoidedInQueue.length > 0) {
        const names = avoidedInQueue.map((p) => p.nickname || p.steamId).join(", ");
        const alertKey = avoidedInQueue.map((p) => p.steamId).sort().join(",");
        if (alertKey !== lastAlertedKey) {
          lastAlertedKey = alertKey;
          showToast(`⚠️ Avoid en cola: ${names}`, "error", 5500);
          playQueueAlertSound();
          chrome.runtime.sendMessage({ type: "avoidNotification", names }).catch(() => {});
        }
      } else {
        lastAlertedKey = "";
      }

      const favsInQueue = queuePlayers.filter((p) => Boolean(favoritePlayers[p.steamId]));
      if (favsInQueue.length > 0) {
        const fNames = favsInQueue.map((p) => p.nickname || p.steamId).join(", ");
        const fKey = favsInQueue.map((p) => p.steamId).sort().join(",");
        if (fKey !== lastFavAlertedKey) {
          lastFavAlertedKey = fKey;
          showToast(`⭐ Favorito en cola: ${fNames}`, "success", 5000);
          playQueueAlertSound();
        }
      } else {
        lastFavAlertedKey = "";
      }

      renderPanel();
      lastFullScanAt = Date.now();
      liveBackoffMs = LIVE_TICK_MS;
      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      updateStatusText(`${timeStr}`);
    } catch (err) {
      console.warn("L4D2 Custom: Queue scan error:", err);
      updateStatusText("Error al escanear");
      lastFullScanAt = Date.now();
      liveBackoffMs = Math.min(LIVE_BACKOFF_MAX_MS, Math.max(liveBackoffMs * 2, 10000));
    } finally {
      isScanning = false;
      const btn = document.getElementById("qm-refresh");
      if (btn) btn.classList.remove("is-spinning");
      if (pendingRescan) {
        pendingRescan = false;
        setTimeout(() => startScan(false), 300);
      }
    }
  }

  // Inject quick Avoid buttons onto the native #allplayers list (`a._FoUeGRr`)
  function injectAvoidButtonsOnPlayersList() {
    const rows = document.querySelectorAll('#allplayers a._FoUeGRr, #allplayers a[href*="steam_id="]');
    if (!rows.length) return;

    requestAnimationFrame(() => {
      rows.forEach((row) => {
        if (row.querySelector(".l4d2c-row-avoid-btn")) return;
        const match = (row.getAttribute("href") || "").match(/steam_id=(\d{17})/);
        if (!match) return;

        const targetSid = match[1];
        const nameEl = row.querySelector(".players-content__name");
        const nickname = nameEl ? nameEl.textContent.trim() : targetSid;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `l4d2c-row-avoid-btn${isAvoided(targetSid) ? " is-avoided" : ""}`;
        btn.dataset.steamid = targetSid;
        btn.title = isAvoided(targetSid) ? "Quitar de avoid list" : "Agregar a avoid list";
        btn.innerHTML = ICONS.avoid;

        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isAvoided(targetSid)) {
            removeFromAvoidList(targetSid);
          } else {
            addToAvoidList(targetSid, nickname);
          }
        });

        const statsBtn = document.createElement("button");
        statsBtn.type = "button";
        statsBtn.className = "l4d2c-row-extra-btn";
        statsBtn.title = "Ver Match History y Stats (sin suscripción)";
        statsBtn.textContent = "📊";
        statsBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          window.L4D2MatchHistory?.openHistoryOverlay?.(targetSid);
        });

        const badge = row.querySelector(".players-badge");
        if (badge && badge.parentNode === row) {
          row.insertBefore(statsBtn, badge);
          row.insertBefore(btn, badge);
        } else {
          row.appendChild(statsBtn);
          row.appendChild(btn);
        }
      });
    });
  }

  function syncAllPlayersAvoidButtons() {
    document.querySelectorAll(".l4d2c-row-avoid-btn").forEach((btn) => {
      const sid = btn.dataset.steamid;
      const avoided = isAvoided(sid);
      btn.classList.toggle("is-avoided", avoided);
      btn.title = avoided ? "Quitar de avoid list" : "Agregar a avoid list";
    });
  }

  async function init() {
    await loadAvoidList();

    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "local") {
        if (changes.avoidList) {
          avoidList = Array.isArray(changes.avoidList.newValue) ? changes.avoidList.newValue : [];
        }
        if (changes.playerNotes) {
          playerNotes = changes.playerNotes.newValue || {};
        }
        if (changes.favoritePlayers) {
          favoritePlayers = changes.favoritePlayers.newValue || {};
        }
        if (changes.customAlertSoundUrl) {
          customAlertSoundUrl = changes.customAlertSoundUrl.newValue || "";
        }
        if (changes.avoidList || changes.playerNotes || changes.favoritePlayers) {
          renderPanel();
          syncAllPlayersAvoidButtons();
        }
      }
    });

    if (document.getElementById("playerpanel")) {
      createPanelIfNeeded();
      startScan();
    }

    injectAvoidButtonsOnPlayersList();

    // Track clicks on site's native Find Game / Create Party / Leave Queue buttons
    document.addEventListener(
      "click",
      (e) => {
        const target = e.target?.closest?.("a, button");
        if (!target) return;
        const onclickAttr = target.getAttribute("onclick") || "";
        if (onclickAttr.includes("_ee4040(1)") || target.closest(".search-main-item_hunter")) {
          window.L4D2Api.setLastSelectedQueueType(1);
          setTimeout(() => startScan(true), 600);
          setTimeout(() => startScan(true), 2000);
        } else if (onclickAttr.includes("_ee4040(2)") || target.closest(".search-main-item_casual")) {
          window.L4D2Api.setLastSelectedQueueType(2);
          setTimeout(() => startScan(true), 600);
          setTimeout(() => startScan(true), 2000);
        } else if (onclickAttr.includes("_b60a0c") || target.closest('.queue a._eXlsv-Z, .queue button')) {
          window.L4D2Api.setLastSelectedQueueType(0);
          setTimeout(() => startScan(true), 600);
          setTimeout(() => startScan(true), 1800);
        }
      },
      true
    );

    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = null;
    if (liveTimer) clearTimeout(liveTimer);

    // Un solo ciclo. El pulso pide solo el contador. La lista completa se pide
    // si el número cambió, si el usuario actúa, o como mucho cada 45 s
    // (alguien puede entrar y otro salir sin cambiar el total).
    const armLive = (delay) => {
      if (liveTimer) clearTimeout(liveTimer);
      liveTimer = setTimeout(liveTick, delay);
    };

    async function liveTick() {
      liveTimer = null;
      if (document.hidden || !document.getElementById("playerpanel")) {
        armLive(LIVE_TICK_MS);
        return;
      }
      if (isScanning || liveInFlight) {
        armLive(1000);
        return;
      }
      if (!window.L4D2Api?.fetchCurrentMeAndCounts) {
        armLive(LIVE_TICK_MS);
        return;
      }
      const stale = Date.now() - lastFullScanAt >= FULL_SCAN_MAX_AGE_MS;
      if (stale && lastFullScanAt) {
        startScan(false);
        armLive(LIVE_TICK_MS);
        return;
      }
      liveInFlight = true;
      const liveEl = document.getElementById("qm-live");
      try {
        const data = await window.L4D2Api.fetchCurrentMeAndCounts(true);
        const n = data?.count?.in_queue;
        liveBackoffMs = LIVE_TICK_MS;
        if (Number.isFinite(n)) {
          const badge = document.getElementById("qm-count");
          if (badge) badge.textContent = String(Math.max(n, queuePlayers.length));
          counts = { ...counts, ...(data.count || {}), in_queue: n };
          try {
            window.__l4d2cCounts = { ...counts };
            window.dispatchEvent(new CustomEvent("l4d2c-counts", { detail: counts }));
          } catch (_) { /* ignore */ }
          const changed = lastLiveCount !== null && n !== lastLiveCount;
          if (liveEl) {
            liveEl.textContent = "EN VIVO";
            liveEl.classList.toggle("is-changed", changed);
          }
          lastLiveCount = n;
          if (changed) startScan(true);
        }
      } catch {
        liveBackoffMs = Math.min(LIVE_BACKOFF_MAX_MS, liveBackoffMs * 2);
        if (liveEl) liveEl.textContent = "RECONECTANDO";
      } finally {
        liveInFlight = false;
        armLive(liveBackoffMs);
      }
    }

    armLive(1200);

    let domTimer = null;
    let chatScanTimer = null;
    let stateScanTimer = null;
    let lastChatScanAt = 0;
    let pendingPanelMutation = false;
    let pendingPlayersMutation = false;

    const getPlayerPanelMode = () => {
      const pp = document.getElementById("playerpanel");
      if (!pp) return "";
      if (pp.querySelector(".sign")) return "ready";
      if (pp.querySelector(".queue")) return "queue";
      if (pp.querySelector(".private")) return "party";
      if (pp.querySelector(".search")) return "search";
      return "other";
    };

    lastObservedQueueCount = document.getElementById("_SyQObOa")?.textContent?.trim() || "";
    lastObservedPlayerPanelMode = getPlayerPanelMode();

    const containsSelector = (node, selector) =>
      node?.nodeType === 1 && (node.matches?.(selector) || node.querySelector?.(selector));

    const observer = new MutationObserver((mutations) => {
      let panelChanged = false;
      let playersChanged = false;
      let hasChatUpdate = false;

      for (const mutation of mutations) {
        const target = mutation.target?.nodeType === 1 ? mutation.target : mutation.target?.parentElement;
        if (target?.closest?.("#playerpanel, #_SyQObOa")) panelChanged = true;
        if (target?.closest?.("#allplayers")) playersChanged = true;
        if (target?.closest?.("#globalchat")) {
          if (Array.from(mutation.addedNodes || []).some((node) => containsSelector(node, "._HGzDD00"))) {
            hasChatUpdate = true;
          }
        }
        for (const node of mutation.addedNodes || []) {
          if (containsSelector(node, "#playerpanel, #_SyQObOa")) panelChanged = true;
          if (containsSelector(node, "#allplayers")) playersChanged = true;
        }
      }

      pendingPanelMutation ||= panelChanged;
      pendingPlayersMutation ||= playersChanged;
      if ((pendingPanelMutation || pendingPlayersMutation) && !domTimer) {
        domTimer = setTimeout(() => {
          domTimer = null;
          const refreshPanel = pendingPanelMutation;
          const refreshPlayers = pendingPlayersMutation;
          pendingPanelMutation = false;
          pendingPlayersMutation = false;
          if (refreshPanel && document.getElementById("playerpanel") && !document.getElementById(PANEL_ID)) {
            createPanelIfNeeded();
            renderPanel();
            startScan(true);
          }
          if (refreshPlayers) injectAvoidButtonsOnPlayersList();
        }, 200);
      }

      if (panelChanged) {
        const currentQCount = document.getElementById("_SyQObOa")?.textContent?.trim() || "";
        const currentMode = getPlayerPanelMode();
        if (currentQCount !== lastObservedQueueCount || currentMode !== lastObservedPlayerPanelMode) {
          lastObservedQueueCount = currentQCount;
          lastObservedPlayerPanelMode = currentMode;
          if (!stateScanTimer) {
            stateScanTimer = setTimeout(() => {
              stateScanTimer = null;
              startScan(true);
            }, 500);
          }
        }
      }

      if (hasChatUpdate && !chatScanTimer) {
        const wait = Math.max(8000, 15000 - (Date.now() - lastChatScanAt));
        chatScanTimer = setTimeout(() => {
          chatScanTimer = null;
          lastChatScanAt = Date.now();
          if (!isScanning) startScan(false);
        }, wait);
      }
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  window.L4D2QueueMonitor = {
    init,
    startScan,
    renderPanel,
    showToast,
    addToAvoidList,
    removeFromAvoidList,
  };
})();
