// L4D2Center-Custom - Enhancements for /bans/ and /mutes/

(function initBansMutes() {
  const path = window.location.pathname.toLowerCase();
  if (!path.startsWith("/bans") && !path.startsWith("/mutes")) return;

  let avoidSet = new Set();
  let favMap = {};

  async function loadLists() {
    const res = await chrome.storage.local.get(["avoidList", "favoritePlayers"]);
    avoidSet = new Set((res.avoidList || []).map((p) => String(p.steamId64 || p.steamId || "")));
    favMap = res.favoritePlayers || {};
  }

  function reasonClass(text) {
    const t = (text || "").toLowerCase();
    if (t.includes("smurf") || t.includes("cheat") || t.includes("hack")) return "is-red";
    if (t.includes("toxic") || t.includes("mute") || t.includes("harass")) return "is-purple";
    if (t.includes("leav") || t.includes("afk") || t.includes("inact")) return "is-orange";
    return "is-neutral";
  }

  function enhanceTable() {
    const table = document.querySelector("table");
    if (!table) return;

    if (!document.getElementById("l4d2c-bm-filters")) {
      const isMutes = path.startsWith("/mutes");
      const bar = document.createElement("div");
      bar.id = "l4d2c-bm-filters";
      bar.className = "l4d2c-bm-filters";
      bar.innerHTML = isMutes
        ? `
        <button type="button" class="l4d2c-bm-chip is-active" data-bm-f="all">Todos</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="active">Solo Activos</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="comp">Competitive</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="casual">Casual</button>
      `
        : `
        <button type="button" class="l4d2c-bm-chip is-active" data-bm-f="all">Todos</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="active">Solo Activos</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="comp">Competitive</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="casual">Casual</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="cheats">Cheats</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="smurf">Smurfing</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="leave">Leaving / AFK</button>
        <button type="button" class="l4d2c-bm-chip" data-bm-f="toxic">Toxic / Grief</button>
      `;
      table.parentNode.insertBefore(bar, table);
      bar.querySelectorAll("[data-bm-f]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const mode = btn.getAttribute("data-bm-f");
          bar.querySelectorAll("[data-bm-f]").forEach((b) => b.classList.toggle("is-active", b === btn));

          if (mode === "cheats" || mode === "toxic") {
            const hideAutoBtn = Array.from(document.querySelectorAll("button")).find((b) =>
              /hide automatic bans/i.test(b.textContent || "")
            );
            if (hideAutoBtn) hideAutoBtn.click();
          }

          const applyFilter = () => {
            table.querySelectorAll("tr").forEach((tr, idx) => {
              if (idx === 0 || tr.querySelector("th")) return;
              const txt = (tr.textContent || "").toLowerCase();
              const unbanCell = tr.querySelectorAll("td")[3];
              const isExpired = Boolean(unbanCell && /green|rgb\(0,\s*128,\s*0\)|#008000/i.test(unbanCell.getAttribute("style") || getComputedStyle(unbanCell).color));
              const show =
                mode === "all" ||
                (mode === "active" && !isExpired) ||
                (mode === "comp" && txt.includes("competitive")) ||
                (mode === "casual" && txt.includes("casual")) ||
                (mode === "cheats" && /cheat|hack|aim|wall|esp|script|bhop|macro|vac|third/.test(txt)) ||
                (mode === "smurf" && /smurf|duplicate|multi/.test(txt)) ||
                (mode === "leave" && /leav|afk|inact|quitting|pause/.test(txt)) ||
                (mode === "toxic" && /toxic|grief|harass|teamkill|friendly|troll|rush|mute|insult/.test(txt));
              tr.style.display = show ? "" : "none";
            });
          };
          applyFilter();
          if (mode === "cheats" || mode === "toxic") {
            setTimeout(applyFilter, 600);
          }
        });
      });
    }

    const rows = table.querySelectorAll("tr");
    rows.forEach((tr) => {
      if (tr.querySelector("th") || tr.dataset.l4d2cBm === "1") return;
      tr.dataset.l4d2cBm = "1";

      const cells = tr.querySelectorAll("td");
      if (cells.length < 5) return;

      const nickCell = cells[0];
      const sidLink = tr.querySelector('a[href*="steam_id="]');
      const m = (sidLink?.getAttribute("href") || "").match(/steam_id=(\d{17})/);
      const sid = m ? m[1] : "";
      const nickname = (nickCell?.textContent || "").trim() || sid;

      if (sidLink && sid) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "l4d2c-bm-mini-btn";
        copyBtn.title = "Copiar SteamID";
        copyBtn.textContent = "📋";
        copyBtn.addEventListener("click", async (e) => {
          e.preventDefault();
          await navigator.clipboard.writeText(sid).catch(() => {});
          copyBtn.textContent = "✓";
          setTimeout(() => (copyBtn.textContent = "📋"), 1200);
        });

        const statsBtn = document.createElement("button");
        statsBtn.type = "button";
        statsBtn.className = "l4d2c-bm-mini-btn";
        statsBtn.title = "Ver Stats / Match History";
        statsBtn.textContent = "📊";
        statsBtn.addEventListener("click", (e) => {
          e.preventDefault();
          window.L4D2MatchHistory?.openHistoryOverlay?.(sid);
        });

        const avoidBtn = document.createElement("button");
        avoidBtn.type = "button";
        avoidBtn.className = `l4d2c-bm-mini-btn${avoidSet.has(sid) ? " is-avoid" : ""}`;
        avoidBtn.title = avoidSet.has(sid) ? "Ya en Avoid" : "Agregar a Avoid";
        avoidBtn.textContent = avoidSet.has(sid) ? "⚠" : "+";
        avoidBtn.addEventListener("click", async (e) => {
          e.preventDefault();
          const { avoidList = [] } = await chrome.storage.local.get("avoidList");
          if (!avoidList.some((p) => String(p.steamId64 || p.steamId) === sid)) {
            avoidList.push({ steamId64: sid, nickname, addedAt: Date.now() });
            await chrome.storage.local.set({ avoidList });
            avoidSet.add(sid);
            avoidBtn.classList.add("is-avoid");
            avoidBtn.textContent = "⚠";
          }
        });

        sidLink.parentNode.appendChild(copyBtn);
        sidLink.parentNode.appendChild(statsBtn);
        sidLink.parentNode.appendChild(avoidBtn);

        if (avoidSet.has(sid)) {
          const tag = document.createElement("span");
          tag.className = "l4d2c-bm-tag is-red";
          tag.textContent = "AVOID";
          nickCell.appendChild(tag);
        } else if (favMap[sid]) {
          const tag = document.createElement("span");
          tag.className = "l4d2c-bm-tag is-fav";
          tag.textContent = "★ Fav";
          nickCell.appendChild(tag);
        }
      }

      const reasonCell = cells[4];
      if (reasonCell && reasonCell.textContent.trim()) {
        const txt = reasonCell.textContent.trim();
        reasonCell.innerHTML = `<span class="l4d2c-bm-reason ${reasonClass(txt)}">${txt}</span>`;
      }
    });
  }

  async function init() {
    await loadLists();
    enhanceTable();
    const obs = new MutationObserver(() => enhanceTable());
    const table = document.querySelector("table");
    if (table) obs.observe(table, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    setTimeout(init, 300);
  }
})();
