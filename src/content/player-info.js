// Tarjeta de información al pasar el mouse sobre un enlace de jugador
(function initPlayerInfo() {
  let card, timer, current, historyCache;

  async function myGames() {
    const me = window.L4D2Api.identifyCurrentUserSync();
    if (!me) return { me: "", games: [] };
    if (!historyCache || historyCache.me !== me || Date.now() - historyCache.at > 5 * 60000) {
      let games = [];
      try {
        games = (await window.L4D2Api.fetchMatchHistory(me)).games?.history || [];
      } catch {}
      if (!games.length) games = (await chrome.storage.local.get("localRecordedGames")).localRecordedGames || [];
      historyCache = { me, games, at: Date.now() };
    }
    return historyCache;
  }

  function hide() {
    clearTimeout(timer);
    current = null;
    card?.remove();
    card = null;
  }

  async function show(link, sid) {
    const [{ me, games }, data] = await Promise.all([
      myGames(),
      chrome.storage.local.get(["favoritePlayers", "playerNotes", "avoidList"]),
    ]);
    if (current !== link || !link.isConnected) return;

    let withN = 0, withW = 0, vsN = 0, vsW = 0, mmr = 0, name = "";
    for (const g of games) {
      const a = g.playersA || [], b = g.playersB || [];
      const other = [...a, ...b].find((p) => p.steamId === sid);
      if (!other) continue;
      name ||= other.nickname;
      mmr ||= other.mmr;
      const meA = a.some((p) => p.steamId === me);
      if (!meA && !b.some((p) => p.steamId === me)) continue;
      // Igual que el historial: partidas anuladas no cuentan
      if (!g.valid || [6, 7, 8, 9].includes(g.endReason)) continue;
      const won = meA ? g.teamAScores > g.teamBScores : g.teamBScores > g.teamAScores;
      if (meA === a.some((p) => p.steamId === sid)) { withN++; if (won) withW++; }
      else { vsN++; if (won) vsW++; }
    }

    const lines = [name || link.textContent.trim() || sid];
    if (mmr) lines.push(`MMR (en tu historial): ${mmr}`);
    if (sid !== me) {
      lines.push(`Juntos: ${withN}${withN ? ` (${withW} victorias)` : ""}`);
      lines.push(`En contra: ${vsN}${vsN ? ` (${vsW} victorias tuyas)` : ""}`);
    }
    if (data.favoritePlayers?.[sid]) lines.push("⭐ Favorito");
    if ((data.avoidList || []).some((p) => String(p.steamId64 || p.steamId) === sid)) lines.push("🚫 En tu lista de evitados");
    if (data.playerNotes?.[sid]) lines.push(`📝 ${data.playerNotes[sid]}`);

    card?.remove();
    card = document.createElement("div");
    card.className = "l4d2c-player-card";
    for (const text of lines) {
      const row = document.createElement("div");
      row.textContent = text;
      card.append(row);
    }
    document.body.append(card);
    const r = link.getBoundingClientRect();
    card.style.left = `${Math.max(8, Math.min(r.left, innerWidth - card.offsetWidth - 8))}px`;
    card.style.top = `${r.bottom + card.offsetHeight + 8 > innerHeight ? r.top - card.offsetHeight - 6 : r.bottom + 6}px`;
  }

  document.addEventListener("mouseover", (e) => {
    const link = e.target.closest?.('a[href*="steam_id="]');
    if (link === current) return;
    hide();
    const sid = link?.href.match(/steam_id=(\d{17})/)?.[1];
    if (!sid) return;
    current = link;
    timer = setTimeout(() => show(link, sid), 350);
  });
  addEventListener("scroll", hide, true);
  addEventListener("click", hide, true);
})();
