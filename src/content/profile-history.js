// L4D2Center-Custom - Shared history card & nickname button on /profile/?steam_id=...

(function initProfileHistory() {
  const CARD_ID = "l4d2c-profile-shared-history";

  function getTargetSteamId() {
    const m = window.location.search.match(/steam_id=(\d{17})/);
    return m ? m[1] : "";
  }

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  function formatDate(ts) {
    if (!ts) return "";
    const ms = Number(ts) > 1e12 ? Number(ts) : Number(ts) * 1000;
    return new Date(ms).toLocaleDateString();
  }

  async function render() {
    if (!window.location.pathname.includes("/profile")) return;
    const targetSid = getTargetSteamId();
    if (!targetSid) return;

    const mySid = await window.L4D2Api?.identifyCurrentUserAsync?.();
    if (!mySid || mySid === targetSid) return;

    if (document.getElementById(CARD_ID)) return;

    const container =
      document.querySelector(".profile__content, .profile, main, .container") || document.body;
    if (!container) return;

    const { localRecordedGames = [], localMmrHistory = {}, playerNotes = {} } =
      await chrome.storage.local.get(["localRecordedGames", "localMmrHistory", "playerNotes"]);

    let games = [];
    try {
      const prof = await window.L4D2Api.fetchMatchHistory(mySid);
      games = prof?.games?.history || [];
    } catch {
      games = [];
    }
    if (!games.length && Array.isArray(localRecordedGames)) {
      games = localRecordedGames;
    }

    const withGames = [];
    const vsGames = [];
    const recent = [];

    for (const g of games) {
      const meA = (g.playersA || []).some((p) => p.steamId === mySid);
      const meB = (g.playersB || []).some((p) => p.steamId === mySid);
      if (!meA && !meB) continue;
      const tA = (g.playersA || []).some((p) => p.steamId === targetSid);
      const tB = (g.playersB || []).some((p) => p.steamId === targetSid);
      if (!tA && !tB) continue;
      if (g.teamAScores === g.teamBScores) continue;

      const won = (meA && g.teamAScores > g.teamBScores) || (meB && g.teamBScores > g.teamAScores);
      const together = (meA && tA) || (meB && tB);
      const entry = {
        id: g.id,
        map: g.campaignName || g.map || "Mapa",
        won,
        together,
        mmrWon: localMmrHistory[g.id]?.mmrWon,
        date: formatDate(g.endedAt || g.createdAt),
      };
      if (together) withGames.push(entry);
      else vsGames.push(entry);
      if (recent.length < 5) recent.push(entry);
    }

    const withWins = withGames.filter((x) => x.won).length;
    const vsWins = vsGames.filter((x) => x.won).length;
    const withWr = withGames.length ? Math.round((withWins / withGames.length) * 100) : 0;
    const vsWr = vsGames.length ? Math.round((vsWins / vsGames.length) * 100) : 0;

    const card = document.createElement("div");
    card.id = CARD_ID;
    card.className = "l4d2c-prof-card p1824 br mb24";

    const targetNameEl = document.querySelector(".profile__name, .profile-header__name, h1, h2");
    const targetName = (targetNameEl?.textContent || "este jugador").trim();
    const currentNick = playerNotes[targetSid] || "";

    const barHtml = (pct, count, w) => `
      <strong class="l4d2c-prof-big">${pct} %</strong>
      <span class="l4d2c-prof-sub">de victorias en ${count} ${count === 1 ? "partida" : "partidas"}</span>
      <div class="l4d2c-prof-bar"><div class="l4d2c-prof-bar-fill ${pct >= 50 ? "is-win" : "is-loss"}" style="width:${pct}%"></div></div>
      <span class="l4d2c-prof-sub">${w} ganadas, ${count - w} perdidas</span>
    `;

    card.innerHTML = `
      <div class="l4d2c-prof-head">
        <h3>Tu historial con ${esc(targetName)}</h3>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="l4d2c-prof-nick-btn" id="l4d2c-prof-nick-btn">${currentNick ? `Apodo: ${esc(currentNick)}` : "Poner apodo"}</button>
          <button type="button" class="l4d2c-prof-nick-btn" id="l4d2c-prof-mystats-btn">Ver mis estadísticas</button>
        </div>
      </div>
      <div class="l4d2c-prof-grid">
        <div class="l4d2c-prof-box">
          <span class="l4d2c-prof-lbl">Juntos</span>
          ${withGames.length ? barHtml(withWr, withGames.length, withWins) : `<span class="l4d2c-prof-sub">Ninguna partida</span>`}
        </div>
        <div class="l4d2c-prof-box">
          <span class="l4d2c-prof-lbl">En contra</span>
          ${vsGames.length ? barHtml(vsWr, vsGames.length, vsWins) : `<span class="l4d2c-prof-sub">Ninguna partida</span>`}
        </div>
        <div class="l4d2c-prof-box">
          <span class="l4d2c-prof-lbl">Últimas partidas</span>
          <div class="l4d2c-prof-list">
            ${
              recent.length
                ? recent
                    .map((r) => {
                      const hasMmr = typeof r.mmrWon === "number" && Math.abs(r.mmrWon) <= 150;
                      const mmrText = hasMmr ? `${r.mmrWon > 0 ? "+" : ""}${r.mmrWon} MMR` : "";
                      const mmrColor = hasMmr ? (r.mmrWon >= 0 ? "#4ade80" : "#f87171") : "";
                      return `<div class="l4d2c-prof-row-wrap"><div class="l4d2c-prof-row"><span><span class="dot ${r.won ? "win" : "loss"}"></span> ${r.won ? "Ganada" : "Perdida"} · ${esc(r.map)}</span><span class="muted">${r.together ? "Juntos" : "En contra"}${mmrText ? ` · <strong style="color:${mmrColor}">${mmrText}</strong>` : ""} · ${esc(r.date)}</span></div>${r.id ? `<div class="l4d2c-prof-gid">ID: ${esc(r.id)}</div>` : ""}</div>`;
                    })
                    .join("")
                : `<span class="l4d2c-prof-sub">Sin partidas registradas aún</span>`
            }
          </div>
        </div>
      </div>
    `;

    const statsHeading = Array.from(document.querySelectorAll("h1, h2, h3, div, span")).find((el) =>
      /Competitive Stats/i.test(el.textContent || "") && el.children.length <= 2
    );
    let statsBlock = statsHeading;
    while (statsBlock && statsBlock.parentElement && statsBlock.parentElement !== container) {
      statsBlock = statsBlock.parentElement;
    }
    if (statsBlock && statsBlock.parentElement === container) {
      container.insertBefore(card, statsBlock);
    } else {
      container.prepend(card);
    }

    card.querySelector("#l4d2c-prof-mystats-btn")?.addEventListener("click", () => {
      window.L4D2MatchHistory?.openHistoryOverlay?.();
    });

    card.querySelector("#l4d2c-prof-nick-btn")?.addEventListener("click", async () => {
      const next = window.prompt("Apodo o nota para este jugador (vacío para borrar):", playerNotes[targetSid] || "");
      if (next === null) return;
      const trimmed = next.trim().slice(0, 60);
      if (trimmed) playerNotes[targetSid] = trimmed;
      else delete playerNotes[targetSid];
      await chrome.storage.local.set({ playerNotes });
      const btn = document.getElementById("l4d2c-prof-nick-btn");
      if (btn) btn.textContent = trimmed ? `Apodo: ${trimmed}` : "Poner apodo";
      if (targetNameEl && trimmed) targetNameEl.textContent = trimmed;
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    setTimeout(render, 600);
  }
})();
