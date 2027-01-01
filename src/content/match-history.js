// L4D2Center Enhanced Custom - Match History (Direct L4D2Center API + Local MMR Cache)

(function initMatchHistory() {
  const OVERLAY_ID = "l4d2-history-overlay";

  const END_REASONS = {
    0: "Desconocido",
    1: "Normal",
    2: "Alguien salió",
    3: "Todos salieron",
    4: "Jugador baneado",
    5: "Rendición (Resign)",
    6: "No se unió a tiempo",
    7: "Caída del servidor",
    8: "Servidor no encontrado",
    9: "Sin suplente",
    10: "Lista inválida",
  };

  let currentUser = null;
  let loadedGames = [];
  let totalMatchesCount = 0;
  let localMmrMap = {};
  let activeFilter = "all"; // all | comp | casual | win | loss
  let searchQuery = "";
  let processedGameIds = new Set();

  function formatTimestamp(ts) {
    const n = Number(ts) || 0;
    if (!n) return "";
    const ms = n < 1e12 ? n * 1000 : n;
    try {
      return new Intl.DateTimeFormat("es-MX", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(ms));
    } catch {
      return "";
    }
  }

  function determineOutcome(game, steamId) {
    if (!game.valid || game.endReason === 6 || game.endReason === 7 || game.endReason === 8 || game.endReason === 9) {
      return "void";
    }
    const inA = (game.playersA || []).some((p) => p.steamId === steamId);
    const inB = (game.playersB || []).some((p) => p.steamId === steamId);
    if (!inA && !inB) return "neutral";
    if (game.teamAScores === game.teamBScores) return "draw";
    const aWon = game.teamAScores > game.teamBScores;
    if (inA) return aWon ? "win" : "loss";
    return aWon ? "loss" : "win";
  }

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function renderSummary(summaryEl) {
    if (!summaryEl) return;
    summaryEl.innerHTML = "";

    let wins = 0;
    let losses = 0;
    let netLocalMmr = 0;
    let localMmrCount = 0;

    let totalDurationMs = 0;
    for (const game of loadedGames) {
      const start = Number(game.createdAt || 0);
      const end = Number(game.endedAt || 0);
      if (end > start && start > 0) {
        const diffMs = (end > 1e12 ? end : end * 1000) - (start > 1e12 ? start : start * 1000);
        if (diffMs > 0 && diffMs < 6 * 3600 * 1000) totalDurationMs += diffMs;
      }
      const outcome = determineOutcome(game, currentUser);
      if (outcome === "win") wins++;
      else if (outcome === "loss") losses++;

      const localEntry = localMmrMap[game.id];
      if (localEntry && typeof localEntry.mmrWon === "number" && Math.abs(localEntry.mmrWon) <= 150) {
        netLocalMmr += localEntry.mmrWon;
        localMmrCount++;
      }
    }

    const decided = wins + losses;
    const winrate = decided > 0 ? Math.round((wins / decided) * 100) : 0;

    const grid = createElement("div", "mh-summary__grid");

    const stats = [
      { label: "Total Partidas", value: String(totalMatchesCount || loadedGames.length), cls: "" },
      { label: "Victorias (50)", value: String(wins), cls: "mh-stat--positive" },
      { label: "Derrotas (50)", value: String(losses), cls: "mh-stat--negative" },
      {
        label: localMmrCount > 0 ? `Winrate / MMR (${localMmrCount})` : "Winrate (50)",
        value:
          localMmrCount > 0
            ? `${winrate}% (${netLocalMmr >= 0 ? "+" : ""}${netLocalMmr})`
            : `${winrate}%`,
        cls: winrate >= 50 ? "mh-stat--positive" : decided > 0 ? "mh-stat--negative" : "mh-stat--neutral",
      },
    ];

    const hoursPlayed = (totalDurationMs / 3600000).toFixed(1);
    if (totalDurationMs > 0) {
      stats.push({ label: "Tiempo (últ. 50)", value: `${hoursPlayed}h`, cls: "mh-stat--neutral" });
    }

    const mySid = window.L4D2Api.identifyCurrentUserSync();
    if (mySid && currentUser && mySid !== currentUser) {
      let withCount = 0;
      let withWins = 0;
      let vsCount = 0;
      let vsWins = 0;
      for (const g of loadedGames) {
        const meA = (g.playersA || []).some((p) => p.steamId === mySid);
        const meB = (g.playersB || []).some((p) => p.steamId === mySid);
        if (!meA && !meB) continue;
        const targetA = (g.playersA || []).some((p) => p.steamId === currentUser);
        const targetB = (g.playersB || []).some((p) => p.steamId === currentUser);
        if (!targetA && !targetB) continue;
        const iWon = (meA && g.teamAScores > g.teamBScores) || (meB && g.teamBScores > g.teamAScores);
        if ((meA && targetA) || (meB && targetB)) {
          withCount++;
          if (iWon) withWins++;
        } else {
          vsCount++;
          if (iWon) vsWins++;
        }
      }
      if (withCount > 0 || vsCount > 0) {
        stats.push({
          label: "En común (últ. 50)",
          value: `${withCount} con (${withCount ? Math.round((withWins / withCount) * 100) : 0}%) · ${vsCount} vs (${vsCount ? Math.round((vsWins / vsCount) * 100) : 0}%)`,
          cls: "mh-stat--neutral",
        });
      }
    }

    for (const st of stats) {
      const box = createElement("div", "mh-stat");
      box.appendChild(createElement("span", "mh-stat__label", st.label));
      box.appendChild(createElement("span", `mh-stat__value ${st.cls}`, st.value));
      grid.appendChild(box);
    }

    summaryEl.appendChild(grid);
    renderMapStats(summaryEl);
  }

  function renderMapStats(summaryEl) {
    const maps = {};
    for (const g of loadedGames) {
      const outcome = determineOutcome(g, currentUser);
      if (outcome !== "win" && outcome !== "loss" && outcome !== "draw") continue;
      const s = (maps[g.campaignName || "Desconocido"] ||= { games: 0, win: 0, loss: 0, draw: 0 });
      s.games++;
      s[outcome]++;
    }
    const rows = Object.entries(maps).sort((a, b) => b[1].games - a[1].games);
    if (!rows.length) return;
    const box = createElement("details", "mh-maps");
    box.appendChild(createElement("summary", "", `Estadísticas por mapa (últimas ${loadedGames.length} partidas)`));
    const table = createElement("table");
    const addRow = (cells, tag) => {
      const tr = createElement("tr");
      for (const c of cells) tr.appendChild(createElement(tag, "", c));
      table.appendChild(tr);
    };
    addRow(["Mapa", "Partidas", "V", "D", "E", "Winrate"], "th");
    for (const [name, s] of rows) {
      const decided = s.win + s.loss;
      addRow([name, s.games, s.win, s.loss, s.draw, decided ? `${Math.round((s.win / decided) * 100)}%` : "-"], "td");
    }
    box.appendChild(table);
    summaryEl.appendChild(box);
  }

  function renderTeamList(teamTitle, dotClass, players, localMmrs) {
    const teamDiv = createElement("div", "mh-card__team");
    const heading = createElement("h5", "mh-card__team-title");
    heading.appendChild(createElement("span", `mh-team-dot ${dotClass}`));
    heading.appendChild(document.createTextNode(teamTitle));
    teamDiv.appendChild(heading);

    const ul = createElement("ul", "mh-card__players");
    for (const p of players || []) {
      const li = createElement("li");
      if (p.steamId && p.steamId === currentUser) {
        li.classList.add("is-me");
      }

      const left = createElement("div", "mh-player-left");
      const avatar = document.createElement("img");
      avatar.className = "mh-player-avatar";
      avatar.src = window.L4D2Api.resolveAvatarUrl(p);
      avatar.alt = p.nickname || "";
      avatar.addEventListener("error", () => {
        avatar.src = window.L4D2Api.DEFAULT_AVATAR;
      });
      left.appendChild(avatar);

      const link = document.createElement("a");
      link.href = `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(p.steamId || "")}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.className = "mh-player-link";
      link.textContent = p.nickname || p.steamId || "Jugador";
      left.appendChild(link);
      li.appendChild(left);

      const mmrVal = localMmrs?.[p.steamId] || p.mmr || 0;
      if (mmrVal > 0) {
        li.appendChild(createElement("span", "mh-player-mmr", String(mmrVal)));
      }
      ul.appendChild(li);
    }

    teamDiv.appendChild(ul);
    return teamDiv;
  }

  function renderMatchCard(game) {
    const outcome = determineOutcome(game, currentUser);
    const localEntry = localMmrMap[game.id];
    const modeLabel = game.queueType === 2 ? "Casual" : "Competitive";
    const reasonText = !game.valid
      ? END_REASONS[game.endReason] || "Cancelada"
      : END_REASONS[game.endReason] || "Finalizada";

    const card = createElement("div", "mh-card");
    if (outcome === "win") card.classList.add("mh-card--win");
    else if (outcome === "loss") card.classList.add("mh-card--loss");

    // Header
    const header = createElement("div", "mh-card__header");
    const mapWrap = createElement("div", "mh-card__map");

    const mapThumb = document.createElement("img");
    mapThumb.className = "mh-card__map-thumb";
    const campaign = game.campaignName || "Random Map";
    mapThumb.src = `https://l4d2center.com/images/maps/${encodeURIComponent(campaign)}.avif`;
    mapThumb.alt = campaign;
    mapThumb.addEventListener("error", () => {
      mapThumb.src = "https://l4d2center.com/images/maps/Random%20Map.avif";
    });
    mapWrap.appendChild(mapThumb);

    const mapMeta = createElement("div", "mh-card__map-meta");
    mapMeta.appendChild(createElement("span", "mh-card__map-name", campaign));
    const subParts = [modeLabel, game.config, game.serverInfo].filter(Boolean);
    mapMeta.appendChild(createElement("span", "mh-card__config", subParts.join(" • ")));
    mapWrap.appendChild(mapMeta);

    const resultWrap = createElement("div", "mh-card__result-info");
    const outcomeLabel =
      outcome === "win"
        ? "Victoria"
        : outcome === "loss"
        ? "Derrota"
        : outcome === "draw"
        ? "Empate"
        : reasonText;
    resultWrap.appendChild(createElement("span", "mh-card__result", outcomeLabel));
    resultWrap.appendChild(
      createElement("span", "mh-card__date", formatTimestamp(game.endedAt || game.createdAt))
    );

    header.appendChild(mapWrap);
    header.appendChild(resultWrap);
    card.appendChild(header);

    // Scores + Reason / Local MMR row
    const scoresRow = createElement("div", "mh-card__scores");
    const scoreBlock = createElement("div", "mh-card__score-block");
    const scoreDiff = game.teamAScores - game.teamBScores;
    const diffLabel = scoreDiff > 0 ? `+${scoreDiff}` : String(scoreDiff);
    scoreBlock.appendChild(createElement("span", "mh-card__score-label", `Score (${reasonText})`));
    scoreBlock.appendChild(
      createElement("span", "mh-card__score-value", `${game.teamAScores} — ${game.teamBScores} (${diffLabel})`)
    );
    scoresRow.appendChild(scoreBlock);

    if (localEntry && typeof localEntry.mmrWon === "number" && Math.abs(localEntry.mmrWon) <= 150) {
      const sign = localEntry.mmrWon > 0 ? "+" : "";
      const mmrClass = localEntry.mmrWon > 0 ? "mh-mmr--up" : localEntry.mmrWon < 0 ? "mh-mmr--down" : "";
      const icon = localEntry.mmrWon > 0 ? "▲" : localEntry.mmrWon < 0 ? "▼" : "●";
      const mmrBlock = createElement("div", `mh-card__mmr-block ${mmrClass}`);
      mmrBlock.appendChild(createElement("span", "mh-card__mmr-icon", icon));
      mmrBlock.appendChild(createElement("span", "mh-card__mmr-value", `${sign}${localEntry.mmrWon} MMR`));
      scoresRow.appendChild(mmrBlock);
    } else {
      const idPill = createElement("div", "mh-card__mmr-block");
      idPill.appendChild(createElement("span", "mh-card__id-pill", game.id));
      scoresRow.appendChild(idPill);
    }

    card.appendChild(scoresRow);

    // Teams
    const teamsRow = createElement("div", "mh-card__teams");
    teamsRow.appendChild(
      renderTeamList("Team A", "mh-team-dot--blue", game.playersA, localEntry?.playerMmrs)
    );
    teamsRow.appendChild(
      renderTeamList("Team B", "mh-team-dot--red", game.playersB, localEntry?.playerMmrs)
    );
    card.appendChild(teamsRow);

    // Footer
    const footer = createElement("div", "mh-card__footer");
    const demoLink = document.createElement("a");
    demoLink.href = `https://l4d2center.com/demos/?search=${encodeURIComponent(game.id)}`;
    demoLink.target = "_blank";
    demoLink.rel = "noopener noreferrer";
    demoLink.className = "mh-card__demo-btn";
    demoLink.textContent = "▶ Ver Demo";
    footer.appendChild(demoLink);

    const profileLink = document.createElement("a");
    profileLink.href = `https://l4d2center.com/profile/?steam_id=${encodeURIComponent(currentUser || "")}`;
    profileLink.target = "_blank";
    profileLink.rel = "noopener noreferrer";
    profileLink.className = "mh-card__profile-btn";
    profileLink.textContent = "Abrir Perfil";
    footer.appendChild(profileLink);

    card.appendChild(footer);
    return card;
  }

  function renderFilteredList() {
    const body = document.getElementById("mh-body");
    const footer = document.getElementById("mh-footer");
    if (!body) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = loadedGames.filter((g) => {
      if (activeFilter === "comp" && g.queueType === 2) return false;
      if (activeFilter === "casual" && g.queueType !== 2) return false;
      if (activeFilter === "win" && determineOutcome(g, currentUser) !== "win") return false;
      if (activeFilter === "loss" && determineOutcome(g, currentUser) !== "loss") return false;

      if (q) {
        const hay = [
          g.campaignName,
          g.config,
          g.serverInfo,
          g.id,
          ...(g.playersA || []).map((p) => p.nickname),
          ...(g.playersB || []).map((p) => p.nickname),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    body.innerHTML = "";
    if (filtered.length === 0) {
      body.appendChild(
        createElement(
          "div",
          "mh-empty",
          loadedGames.length === 0
            ? "No hay partidas registradas en tu perfil todavía."
            : "No se encontraron partidas con ese filtro."
        )
      );
    } else {
      const frag = document.createDocumentFragment();
      for (const game of filtered) {
        frag.appendChild(renderMatchCard(game));
      }
      body.appendChild(frag);
    }

    if (footer) {
      footer.innerHTML = "";
      footer.appendChild(
        createElement(
          "span",
          "mh-footer-text",
          `Mostrando ${filtered.length} de las últimas ${loadedGames.length} partidas (Total jugadas: ${totalMatchesCount})`
        )
      );
    }
  }

  async function loadHistory() {
    const body = document.getElementById("mh-body");
    const summary = document.getElementById("mh-summary");
    if (!body) return;

    if (!currentUser) {
      currentUser = await window.L4D2Api.identifyCurrentUserAsync();
    }
    if (!currentUser) {
      if (summary) summary.innerHTML = "";
      body.innerHTML = "";
      body.appendChild(
        createElement(
          "div",
          "mh-error",
          "Inicia sesión con Steam en L4D2Center para ver tu Match History."
        )
      );
      return;
    }

    try {
      const storageRes = await chrome.storage.local.get(["localMmrHistory", "localRecordedGames"]);
      localMmrMap = storageRes?.localMmrHistory || {};
      const localGames = Array.isArray(storageRes?.localRecordedGames) ? storageRes.localRecordedGames : [];
      const mySid = window.L4D2Api.identifyCurrentUserSync();

      let profileData = null;
      try {
        profileData = await window.L4D2Api.fetchMatchHistory(currentUser);
      } catch {
        profileData = null;
      }

      if (profileData && profileData.games?.history?.length > 0) {
        totalMatchesCount = profileData.games?.count || 0;
        loadedGames = profileData.games.history;
      } else if ((!mySid || currentUser === mySid) && localGames.length > 0) {
        totalMatchesCount = localGames.length;
        loadedGames = localGames;
      } else if (profileData && !profileData.access) {
        if (summary) summary.innerHTML = "";
        body.innerHTML = "";
        body.appendChild(
          createElement(
            "div",
            "mh-error",
            profileData.error || "Sin suscripción: aquí aparecerán las partidas que juegues desde que instalaste la extensión."
          )
        );
        return;
      } else {
        totalMatchesCount = 0;
        loadedGames = [];
      }
      loadedGames = loadedGames.slice().sort((a, b) => {
        return (b.endedAt || b.createdAt || 0) - (a.endedAt || a.createdAt || 0);
      });

      renderSummary(summary);
      renderFilteredList();
    } catch (err) {
      if (summary) summary.innerHTML = "";
      body.innerHTML = "";
      body.appendChild(
        createElement("div", "mh-error", `No se pudo cargar el Match History: ${err.message}`)
      );
    }
  }

  async function openHistoryOverlay(targetSteamId = "") {
    if (document.getElementById(OVERLAY_ID)) {
      document.getElementById(OVERLAY_ID).remove();
    }
    currentUser = targetSteamId ? String(targetSteamId) : window.L4D2Api.identifyCurrentUserSync();
    if (!currentUser) {
      currentUser = await window.L4D2Api.identifyCurrentUserAsync();
    }
    activeFilter = "all";
    searchQuery = "";

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.className = "mh-overlay";
    overlay.innerHTML = `
      <div class="mh-modal" role="dialog" aria-modal="true" aria-label="Match History">
        <div class="mh-modal__header">
          <div class="mh-modal__title-wrap">
            <h2>${targetSteamId ? "Stats de Jugador" : "Match History"}</h2>
            <span class="mh-modal__subtitle">${targetSteamId ? `SteamID: ${targetSteamId}` : "Últimas 50 partidas en L4D2Center"}</span>
          </div>
          <div class="mh-modal__header-actions">
            <button type="button" class="mh-refresh-btn" id="mh-refresh-btn" title="Actualizar">↻</button>
            <button type="button" class="mh-modal__close" id="mh-close-btn" title="Cerrar">✕</button>
          </div>
        </div>
        <div class="mh-modal__summary" id="mh-summary">
          <div class="mh-summary__loading">Cargando estadísticas...</div>
        </div>
        <div class="mh-toolbar">
          <div class="mh-filters" id="mh-filters">
            <button type="button" class="mh-filter-pill is-active" data-mh-filter="all">Todas</button>
            <button type="button" class="mh-filter-pill" data-mh-filter="comp">Competitive</button>
            <button type="button" class="mh-filter-pill" data-mh-filter="casual">Casual</button>
            <button type="button" class="mh-filter-pill" data-mh-filter="win">Victorias</button>
            <button type="button" class="mh-filter-pill" data-mh-filter="loss">Derrotas</button>
          </div>
          <input type="search" id="mh-search-input" class="mh-search-input" placeholder="Buscar mapa o jugador..." />
        </div>
        <div class="mh-modal__body" id="mh-body">
          <div class="mh-loading">Cargando historial desde L4D2Center...</div>
        </div>
        <div class="mh-modal__footer" id="mh-footer"></div>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("mh-overlay--open"));

    const closeModal = () => {
      document.removeEventListener("keydown", onEsc);
      overlay.remove();
    };
    const onEsc = (e) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onEsc);

    overlay.querySelector("#mh-close-btn")?.addEventListener("click", closeModal);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });

    overlay.querySelector("#mh-refresh-btn")?.addEventListener("click", () => {
      const body = document.getElementById("mh-body");
      if (body) body.innerHTML = `<div class="mh-loading">Actualizando...</div>`;
      loadHistory();
    });

    overlay.querySelectorAll("[data-mh-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.getAttribute("data-mh-filter") || "all";
        overlay.querySelectorAll("[data-mh-filter]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderFilteredList();
      });
    });

    overlay.querySelector("#mh-search-input")?.addEventListener("input", (e) => {
      searchQuery = e.target.value || "";
      renderFilteredList();
    });

    await loadHistory();
  }

  // Capture local MMR change when a game finishes (`postgameresultspanel` / `ingamerenderpanel`)
  async function capturePostGameDom(panel) {
    if (!panel) return;
    const gameIdEl = panel.querySelector("._XPC-UhG strong, .match-panel__footer strong");
    const gameId = gameIdEl ? gameIdEl.textContent.trim() : "";
    if (!gameId || processedGameIds.has(gameId)) return;

    const captions = panel.querySelectorAll("._bzu67kC, .list__caption");
    let mmrWon = null;
    for (const cap of captions) {
      const txt = cap.textContent.trim();
      if (/^[+-]\d+$/.test(txt) || (txt.includes("MMR") && /[+-]?\d+/.test(txt))) {
        const m = txt.match(/([+-]?\d+)/);
        if (m) {
          mmrWon = parseInt(m[1], 10);
          break;
        }
      }
    }

    if (mmrWon === null || Math.abs(mmrWon) > 150) return;
    processedGameIds.add(gameId);

    const playerMmrs = {};
    panel.querySelectorAll("a[href*='steam_id=']").forEach((a) => {
      const sidMatch = a.href.match(/steam_id=(\d{17})/);
      if (!sidMatch) return;
      const row = a.closest("li") || a.parentElement;
      const badgeEl = row?.querySelector(".players-badge, [class*='badge'], .header__rate, .lobby__block_status");
      const mmrVal = badgeEl ? parseInt(badgeEl.textContent.replace(/\D/g, ""), 10) : 0;
      if (mmrVal > 0) playerMmrs[sidMatch[1]] = mmrVal;
    });

    try {
      const { localMmrHistory = {} } = await chrome.storage.local.get("localMmrHistory");
      localMmrHistory[gameId] = {
        mmrWon,
        playerMmrs,
        savedAt: Date.now(),
      };
      await chrome.storage.local.set({ localMmrHistory });
    } catch (err) {
      console.warn("L4D2 Custom: Could not persist local post-game MMR:", err);
    }
  }

  function init() {
    currentUser = window.L4D2Api.identifyCurrentUserSync();

    // Observe postgameresultspanel for local MMR delta capture
    let timer = null;
    const obs = new MutationObserver((records) => {
      const relevant = records.some((record) => {
        const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
        if (target?.closest?.("postgameresultspanel, ingamerenderpanel")) return true;
        return Array.from(record.addedNodes || []).some((node) =>
          node.nodeType === 1 && (node.matches?.("postgameresultspanel, ingamerenderpanel") || node.querySelector?.("postgameresultspanel, ingamerenderpanel"))
        );
      });
      if (!relevant || timer) return;
      timer = setTimeout(() => {
        timer = null;
        const postPanel =
          document.querySelector("postgameresultspanel") ||
          document.querySelector("ingamerenderpanel");
        if (postPanel && (postPanel.textContent.includes("Game Ended") || postPanel.querySelector('a[onclick*="_9252bb"], a[onclick*="GameResultSeenButton"]'))) {
          capturePostGameDom(postPanel);
        }
      }, 600);
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.L4D2MatchHistory = {
    init,
    openHistoryOverlay,
    capturePostGameDom,
  };
})();
