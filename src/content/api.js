// L4D2Center Enhanced Custom - Direct API v2 & User Identity Module

(function initL4D2Api() {
  const API_ORIGIN = "https://api.l4d2center.com";
  const DEFAULT_AVATAR = "https://avatars.steamstatic.com/fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb_medium.jpg";

  let cachedMe = null;
  let lastMeFetchAt = 0;
  let meFetchPromise = null;
  let lastSelectedQueueType = 0; // 1 = Competitive, 2 = Casual
  let discoveredQueueType; // undefined = not probed yet, null = none found, string = working type
  const recentChatQueueMap = new Map(); // steamId -> { player, seenAt }
  const CHAT_QUEUE_TTL_MS = 120000; // 2 min rolling window for recent lobby chatters
  const calibrationEstimateCache = new Map(); // steamId -> { estimate, gamesCount, fetchedAt }
  const CALIBRATION_CACHE_TTL_MS = 300000; // 5 min cache

  function getCsrfToken() {
    try {
      return localStorage.getItem("auth3") || "";
    } catch {
      return "";
    }
  }

  function extractSteamIdFromHref(href) {
    if (!href) return "";
    const match = String(href).match(/steam_id=(\d{17})/);
    return match ? match[1] : "";
  }

  function getDomUserInfo() {
    // New site layout (#_r6sGraO)
    const headerRight = document.getElementById("_r6sGraO") || document.querySelector("header.header");
    if (headerRight) {
      const profileLink = headerRight.querySelector('a[href*="/profile/?steam_id="], a[href*="steam_id="]');
      const steamId = extractSteamIdFromHref(profileLink?.href);
      if (steamId) {
        const nameEl = document.getElementById("_CAEwu1D") || headerRight.querySelector("._R3yy_3B, #header-player-name, .header-profile__name");
        const avatarEl = headerRight.querySelector("._4TSiBaS img, .header-profile__img img, .header__avatar img");
        const rateEl = headerRight.querySelector(".header__rate");
        const rateText = rateEl ? rateEl.textContent.replace(/\D/g, "").trim() : "";
        let badgeClass = "";
        if (rateEl) {
          const badgeMatch = rateEl.className.match(/\bbadge\d+\b/);
          if (badgeMatch) badgeClass = badgeMatch[0];
        }
        const memberImgs = Array.from(headerRight.querySelectorAll("._jnatAkU, .member-icon"))
          .map((img) => ({ src: img.getAttribute("src") || "", alt: img.getAttribute("alt") || "" }));

        return {
          steamId,
          nickname: nameEl ? nameEl.textContent.trim() : "",
          avatar: avatarEl ? avatarEl.src : "",
          mmr: rateText,
          badgeClass,
          profileUrl: `https://l4d2center.com/profile/?steam_id=${steamId}`,
          memberImgs,
          isLoggedIn: true,
        };
      }
    }

    // Legacy fallback selectors
    const legacyHeader = document.querySelector("#headerplayer, .header-profile, .header__right");
    if (legacyHeader) {
      const link = legacyHeader.querySelector('a[href*="steam_id="]');
      const steamId = extractSteamIdFromHref(link?.href);
      if (steamId) {
        const nameEl = legacyHeader.querySelector("#header-player-name, .header-profile__name, .header__name");
        const avatarEl = legacyHeader.querySelector(".header-profile__img img, .header__avatar img");
        const rateEl = legacyHeader.querySelector(".header__rate");
        return {
          steamId,
          nickname: nameEl ? nameEl.textContent.trim() : "",
          avatar: avatarEl ? avatarEl.src : "",
          mmr: rateEl ? rateEl.textContent.replace(/\D/g, "").trim() : "",
          badgeClass: rateEl?.className.match(/\bbadge\d+\b/)?.[0] || "",
          profileUrl: `https://l4d2center.com/profile/?steam_id=${steamId}`,
          memberImgs: [],
          isLoggedIn: true,
        };
      }
    }

    return null;
  }

  function identifyCurrentUserSync() {
    const domInfo = getDomUserInfo();
    if (domInfo && domInfo.steamId) {
      chrome.storage.local.set({ userSteamId: domInfo.steamId });
      return domInfo.steamId;
    }
    if (cachedMe && cachedMe.steamId) {
      return cachedMe.steamId;
    }
    return null;
  }

  async function fetchProto(endpoint, params = {}, timeoutMs = 8000) {
    const url = new URL(`${API_ORIGIN}${endpoint}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }
    const csrf = getCsrfToken();
    if (csrf) {
      url.searchParams.set("csrf", csrf);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        credentials: "include",
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const buffer = await response.arrayBuffer();
      return new Uint8Array(buffer);
    } finally {
      clearTimeout(timer);
    }
  }

  async function recordPostGameLocally(postGame) {
    if (!postGame || !postGame.id) return;
    try {
      const { localMmrHistory = {} } = await chrome.storage.local.get("localMmrHistory");
      if (localMmrHistory[postGame.id]) return;

      const playerMmrs = {};
      for (const p of [...(postGame.playersA || []), ...(postGame.playersB || [])]) {
        if (p.steamId) playerMmrs[p.steamId] = p.mmr || 0;
      }

      localMmrHistory[postGame.id] = {
        mmrWon: postGame.mmrWon,
        won: postGame.won,
        scoresA: postGame.scoresA,
        scoresB: postGame.scoresB,
        playerMmrs,
        savedAt: Date.now(),
      };

      // Keep the latest 150 entries to stay compact
      const keys = Object.keys(localMmrHistory);
      if (keys.length > 150) {
        keys
          .sort((a, b) => (localMmrHistory[a].savedAt || 0) - (localMmrHistory[b].savedAt || 0))
          .slice(0, keys.length - 150)
          .forEach((oldKey) => delete localMmrHistory[oldKey]);
      }

      await chrome.storage.local.set({ localMmrHistory });

      // Also store full game record locally so users without subscription build their own Match History
      const { localRecordedGames = [] } = await chrome.storage.local.get("localRecordedGames");
      if (!localRecordedGames.some((g) => g.id === postGame.id)) {
        localRecordedGames.unshift({
          id: postGame.id,
          valid: true,
          createdAt: Date.now(),
          endedAt: Date.now(),
          endReason: postGame.endReason || 0,
          playersA: postGame.playersA || [],
          playersB: postGame.playersB || [],
          teamAScores: postGame.scoresA || 0,
          teamBScores: postGame.scoresB || 0,
          config: postGame.config || "",
          campaignName: postGame.map || "",
          serverInfo: "Local",
          queueType: postGame.queueType || 1,
        });
        await chrome.storage.local.set({ localRecordedGames: localRecordedGames.slice(0, 50) });
      }
    } catch (err) {
      console.warn("L4D2 Custom: Failed to store local postGame MMR:", err);
    }
  }

  async function fetchCurrentMeAndCounts(force = false) {
    const now = Date.now();
    if (!force && cachedMe && now - lastMeFetchAt < 8000) {
      return { me: cachedMe, cached: true };
    }
    if (meFetchPromise) {
      return await meFetchPromise;
    }

    meFetchPromise = (async () => {
      try {
        const bytes = await fetchProto("/v2/getplayers", { low: 0, high: 0, type: "main" });
        const decoded = window.L4D2Proto.decodePlayerList(bytes);
        if (decoded.me && decoded.me.steamId) {
          cachedMe = decoded.me;
          lastMeFetchAt = Date.now();
          chrome.storage.local.set({ userSteamId: decoded.me.steamId });
          if (decoded.me.postGame && decoded.me.postGame.id) {
            await recordPostGameLocally(decoded.me.postGame);
          }
        }
        return decoded;
      } finally {
        meFetchPromise = null;
      }
    })();

    return await meFetchPromise;
  }

  async function identifyCurrentUserAsync() {
    const syncId = identifyCurrentUserSync();
    if (syncId) return syncId;

    try {
      const data = await fetchCurrentMeAndCounts();
      if (data?.me?.steamId) return data.me.steamId;
    } catch {
      // Ignore if unauthenticated
    }

    try {
      const stored = await chrome.storage.local.get("userSteamId");
      if (stored?.userSteamId) return stored.userSteamId;
    } catch {
      // Ignore
    }
    return null;
  }

  function setLastSelectedQueueType(queueType) {
    if (queueType === 0 || queueType === 1 || queueType === 2) {
      lastSelectedQueueType = queueType;
    }
  }

  function detectActiveQueueTypeFromDom() {
    if (lastSelectedQueueType === 1 || lastSelectedQueueType === 2) return lastSelectedQueueType;
    if (document.querySelector('#allplayers [class*="badge"][class$="c"]')) return 2;
    const partyTitle = document.querySelector(".private ._YDj5Rt8, .private__title")?.textContent || "";
    if (/casual/i.test(partyTitle)) return 2;
    if (/competitive/i.test(partyTitle)) return 1;
    return 0;
  }

  function extractPlayersFromGlobalChat(allMap) {
    const chatRows = document.querySelectorAll("#globalchat ._HGzDD00");
    const now = Date.now();
    const latestStatusByUser = new Map();

    chatRows.forEach((row) => {
      const link = row.querySelector('a._NZCAewS[href*="steam_id="], a[href*="steam_id="]');
      const sid = extractSteamIdFromHref(link?.getAttribute("href") || link?.href);
      if (!sid) return;

      const isLobby = Boolean(row.querySelector(".chat-content__stat_lobby, .chat-content__stat_queue"));
      const isGame = Boolean(row.querySelector(".chat-content__stat_game"));
      const isOnline = Boolean(row.querySelector(".chat-content__stat_online"));
      const isOffline = Boolean(row.querySelector(".chat-content__stat_offline"));

      const img = row.querySelector("a._NZCAewS img, img");
      const nameEl = row.querySelector(".__rmFyfj > span:first-child, ._3_iS-Uv span");
      const existing = allMap.get(sid);

      const player = existing
        ? {
            ...existing,
            isInQueue: isLobby,
            isInGame: isGame,
            fromChat: true,
          }
        : {
            steamId: sid,
            avatarSmall: img?.src || "",
            avatarBig: img?.src || "",
            nickname: nameEl ? nameEl.textContent.trim() : sid,
            mmr: 0,
            casualMmr: 0,
            isOnline: isOnline || isLobby || isGame,
            isInGame: isGame,
            isInQueue: isLobby,
            partyMembersCount: 0,
            fromChat: true,
          };

      latestStatusByUser.set(sid, { player, isLobby, isGame, isOnline, isOffline });
    });

    // Update rolling cache: add queued chatters, remove those who switched to online/game/offline
    for (const [sid, info] of latestStatusByUser.entries()) {
      if (info.isLobby && !info.isGame) {
        recentChatQueueMap.set(sid, { player: info.player, seenAt: now });
      } else if (info.isGame || info.isOnline || info.isOffline) {
        recentChatQueueMap.delete(sid);
      }
    }

    const chatQueue = [];
    const chatGame = [];

    for (const [sid, entry] of recentChatQueueMap.entries()) {
      if (now - entry.seenAt > CHAT_QUEUE_TTL_MS) {
        recentChatQueueMap.delete(sid);
        continue;
      }
      const enriched = allMap.get(sid)
        ? { ...allMap.get(sid), isInQueue: true, fromChat: true }
        : entry.player;
      chatQueue.push(enriched);
    }

    for (const info of latestStatusByUser.values()) {
      if (info.isGame) chatGame.push(info.player);
    }

    return { chatQueue, chatGame };
  }

  async function scanQueuePlayers() {
    const PAGE_SIZE = 100;
    const MAX_PAGES = 30;
    const CONCURRENCY = 3;

    const firstBytes = await fetchProto("/v2/getplayers", {
      low: 0,
      high: PAGE_SIZE - 1,
      type: "main",
    });
    const first = window.L4D2Proto.decodePlayerList(firstBytes);

    if (first.me && first.me.steamId) {
      cachedMe = first.me;
      lastMeFetchAt = Date.now();
      chrome.storage.local.set({ userSteamId: first.me.steamId });
      if (first.me.postGame && first.me.postGame.id) {
        await recordPostGameLocally(first.me.postGame);
      }
    }

    const inQueueMap = new Map();
    const inGameMap = new Map();
    const allMap = new Map();

    const collectPlayers = (list) => {
      for (const p of list || []) {
        if (!p.steamId) continue;
        allMap.set(p.steamId, p);
        if (p.isInQueue) inQueueMap.set(p.steamId, p);
        if (p.isInGame) inGameMap.set(p.steamId, p);
      }
    };

    collectPlayers(first.list);

    // Also include current user / party members if active in queue (or if DOM .queue panel is open)
    const domInQueue = Boolean(document.querySelector("#playerpanel .queue"));
    if (first.me && first.me.steamId) {
      const inferredQueueType =
        first.me.queueType ||
        first.me.partyQueueType ||
        detectActiveQueueTypeFromDom() ||
        ((first.me.isInQueue || domInQueue) ? 1 : 0);
      const isMeQueued = Boolean(first.me.isInQueue || domInQueue);
      const hasMyParty = (first.me.myParty || []).length > 1 || (first.me.partyMembersCount || 0) > 1;
      const myPartyGroupId = hasMyParty ? "my_party" : "";
      const enrichedMe = {
        ...first.me,
        isInQueue: isMeQueued,
        queueType: inferredQueueType,
        isMyParty: hasMyParty,
        partyGroupId: myPartyGroupId,
      };
      first.me = enrichedMe;
      allMap.set(first.me.steamId, enrichedMe);
      if (isMeQueued) inQueueMap.set(first.me.steamId, enrichedMe);
      if (first.me.isInGame) inGameMap.set(first.me.steamId, enrichedMe);
      for (const member of first.me.myParty || []) {
        if (!member.steamId) continue;
        const enrichedMember = {
          ...member,
          isInQueue: Boolean(isMeQueued || member.isInQueue),
          queueType: member.queueType || inferredQueueType,
          partyMembersCount: first.me.partyMembersCount || (first.me.myParty || []).length,
          isMyParty: true,
          partyGroupId: "my_party",
        };
        allMap.set(member.steamId, enrichedMember);
        if (enrichedMember.isInQueue) {
          inQueueMap.set(member.steamId, enrichedMember);
        }
      }
    }

    // Use actual page step returned by server so we never skip rows if server caps page size (e.g. 60)
    const stepSize = first.list.length > 0 && first.list.length < PAGE_SIZE ? first.list.length : PAGE_SIZE;
    const expectedQueue = first.count?.in_queue ?? null;
    const totalPlayers = Math.max(first.totalPlayers || 0, first.list.length);
    const totalPages = Math.min(MAX_PAGES, Math.ceil(totalPlayers / stepSize));

    const isSatisfied = () => {
      if (expectedQueue === null) return false;
      return inQueueMap.size >= expectedQueue;
    };

    for (let page = 1; page < totalPages && !isSatisfied(); page += CONCURRENCY) {
      const batch = [];
      for (let offset = 0; offset < CONCURRENCY && page + offset < totalPages; offset++) {
        const pIdx = page + offset;
        const low = pIdx * stepSize;
        const high = low + stepSize - 1;
        batch.push(
          (async () => {
            try {
              const bytes = await fetchProto("/v2/getplayers", { low, high, type: "main" });
              return window.L4D2Proto.decodePlayerList(bytes);
            } catch (err) {
              console.warn(`L4D2 Custom: Queue scan page ${pIdx} failed:`, err.message);
              return null;
            }
          })()
        );
      }

      const results = await Promise.all(batch);
      for (const res of results) {
        if (res && res.list) collectPlayers(res.list);
      }

      if (!isSatisfied() && page + CONCURRENCY < totalPages) {
        await new Promise((r) => setTimeout(r, 50));
      }
    }

    // Adaptive probe: if type=main exposed 0 other queued players while server count > 0, check 1 page of type=all
    const nonMeQueuedCount = Array.from(inQueueMap.values()).filter((p) => !p.isMyParty && p.steamId !== first.me?.steamId).length;
    if (nonMeQueuedCount === 0 && (expectedQueue || 0) > 0) {
      try {
        const probeBytes = await fetchProto("/v2/getplayers", { low: 0, high: 99, type: "all" });
        const probe = window.L4D2Proto.decodePlayerList(probeBytes);
        if (probe && probe.list) {
          const probeQueued = probe.list.filter((p) => p.isInQueue);
          if (probeQueued.length > 0) {
            collectPlayers(probe.list);
            const allTotal = Math.min(2000, Math.max(probe.totalPlayers || 0, probe.list.length));
            const probeStep = probe.list.length > 0 ? probe.list.length : 100;
            const probePages = Math.ceil(allTotal / probeStep);
            for (let p = 1; p < probePages && !isSatisfied(); p += CONCURRENCY) {
              const batch = [];
              for (let off = 0; off < CONCURRENCY && p + off < probePages; off++) {
                const idx = p + off;
                const low = idx * probeStep;
                const high = low + probeStep - 1;
                batch.push(
                  (async () => {
                    try {
                      const b = await fetchProto("/v2/getplayers", { low, high, type: "all" });
                      return window.L4D2Proto.decodePlayerList(b);
                    } catch {
                      return null;
                    }
                  })()
                );
              }
              const resList = await Promise.all(batch);
              for (const r of resList) {
                if (r && r.list) collectPlayers(r.list);
              }
            }
          }
        }
      } catch {
        // Ignore if type=all probe fails
      }
    }

    // Best-effort discovery: probe undocumented getplayers types once per page load.
    // If the server ever returns rows with IsInQueue/QueueType for one of them, use it.
    if (discoveredQueueType === undefined) {
      discoveredQueueType = null;
      for (const t of ["queue", "inqueue", "lobby", "online"]) {
        try {
          const b = await fetchProto("/v2/getplayers", { low: 0, high: 99, type: t }, 5000);
          const r = window.L4D2Proto.decodePlayerList(b);
          const hits = (r.list || []).filter((p) => p.isInQueue || p.queueType > 0);
          console.info(`L4D2 Custom: probe type=${t} rows=${(r.list || []).length} queued=${hits.length}`);
          if (hits.length > 0) {
            discoveredQueueType = t;
            break;
          }
        } catch (err) {
          console.info(`L4D2 Custom: probe type=${t} failed: ${err.message}`);
        }
      }
    }
    if (discoveredQueueType) {
      try {
        const b = await fetchProto("/v2/getplayers", { low: 0, high: 199, type: discoveredQueueType });
        const r = window.L4D2Proto.decodePlayerList(b);
        for (const p of r.list || []) {
          if (!p.steamId || !(p.isInQueue || p.queueType > 0)) continue;
          const merged = { ...(allMap.get(p.steamId) || {}), ...p, isInQueue: true };
          allMap.set(p.steamId, merged);
          inQueueMap.set(p.steamId, merged);
        }
      } catch {
        // ignore
      }
    }

    const sharedCount = 0;

    // Enrich queue/game lists with active players visible in Global Chat
    const { chatQueue, chatGame } = extractPlayersFromGlobalChat(allMap);
    for (const p of chatQueue) {
      if (!inQueueMap.has(p.steamId)) inQueueMap.set(p.steamId, p);
    }
    for (const p of chatGame) {
      if (!inGameMap.has(p.steamId)) inGameMap.set(p.steamId, p);
    }

    return {
      success: first.success,
      authorized: first.authorized,
      csrfValid: first.csrfValid,
      me: first.me,
      count: first.count || {},
      sharedCount,
      totalPlayers,
      inQueuePlayers: Array.from(inQueueMap.values()),
      inGamePlayers: Array.from(inGameMap.values()),
      allPlayers: Array.from(allMap.values()),
    };
  }

  async function fetchMatchHistory(steamId) {
    if (!steamId) {
      throw new Error("No se pudo identificar tu SteamID.");
    }
    const bytes = await fetchProto("/v2/getprofile", {
      steam_id: steamId,
      no_games: "false",
    });
    const decoded = window.L4D2Proto.decodePlayerProfile(bytes);
    if (!decoded.success && decoded.error) {
      throw new Error(decoded.error);
    }
    return decoded;
  }

  async function estimateCalibrationMmr(steamId) {
    if (!steamId) return null;
    const cached = calibrationEstimateCache.get(steamId);
    if (cached && Date.now() - cached.fetchedAt < CALIBRATION_CACHE_TTL_MS) {
      return cached;
    }
    try {
      const prof = await fetchMatchHistory(steamId);
      const history = prof?.games?.history || [];
      const recent = history.slice(0, 5);
      const lobbyAvgs = [];
      for (const g of recent) {
        const mmrs = [...(g.playersA || []), ...(g.playersB || [])]
          .map((p) => Number(p.mmr) || 0)
          .filter((m) => m > 0);
        if (mmrs.length > 0) {
          const avg = mmrs.reduce((a, b) => a + b, 0) / mmrs.length;
          lobbyAvgs.push(avg);
        }
      }
      const estimate =
        lobbyAvgs.length > 0
          ? Math.round(lobbyAvgs.reduce((a, b) => a + b, 0) / lobbyAvgs.length)
          : 0;
      const result = {
        estimate,
        gamesCount: prof?.games?.count || history.length,
        fetchedAt: Date.now(),
      };
      calibrationEstimateCache.set(steamId, result);
      return result;
    } catch {
      return null;
    }
  }

  function getCachedCalibrationEstimate(steamId) {
    const cached = calibrationEstimateCache.get(steamId);
    if (cached && Date.now() - cached.fetchedAt < CALIBRATION_CACHE_TTL_MS) {
      return cached;
    }
    return null;
  }

  function resolveAvatarUrl(player) {
    if (player) {
      if (player.avatarSmall && player.avatarSmall.startsWith("http")) return player.avatarSmall;
      if (player.avatarBig && player.avatarBig.startsWith("http")) return player.avatarBig;
    }
    return DEFAULT_AVATAR;
  }

  function getBadgeNumber(mmr) {
    const m = Number(mmr) || 0;
    if (m < 1000) return 0;
    if (m >= 9000) return 9;
    return Math.floor(m / 1000);
  }

  window.L4D2Api = {
    API_ORIGIN,
    DEFAULT_AVATAR,
    getCsrfToken,
    getDomUserInfo,
    identifyCurrentUserSync,
    identifyCurrentUserAsync,
    setLastSelectedQueueType,
    detectActiveQueueTypeFromDom,
    fetchProto,
    fetchCurrentMeAndCounts,
    scanQueuePlayers,
    fetchMatchHistory,
    estimateCalibrationMmr,
    getCachedCalibrationEstimate,
    recordPostGameLocally,
    resolveAvatarUrl,
    getBadgeNumber,
  };
})();
