// L4D2Center Enhanced Custom - Collapsible Left Sidebar (all l4d2center.com pages)

(function initSidebar() {
  const SIDEBAR_ID = "l4d2-enhanced-sidebar";
  const BACKDROP_ID = "l4d2-sidebar-backdrop";

  const NAV_SECTIONS = [
    {
      title: "General",
      items: [
        {
          id: "play",
          label: "Partida",
          href: "https://l4d2center.com/play.html",
          target: "_self",
          match: (path) => path === "/" || path.includes("/play.html"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="15" y1="13" x2="15.01" y2="13"/><line x1="18" y1="11" x2="18.01" y2="11"/><rect x="2" y="6" width="20" height="12" rx="2"/></svg>`,
        },
        {
          id: "history-modal",
          label: "Match History",
          action: "openHistory",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>`,
        },
        {
          id: "rules",
          label: "Reglas",
          href: "https://l4d2center.com/rules/",
          target: "_blank",
          match: (path) => path.startsWith("/rules"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
        },
        {
          id: "faq",
          label: "FAQ",
          href: "https://l4d2center.com/faq/en.html",
          target: "_blank",
          match: (path) => path.startsWith("/faq"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
        },
      ],
    },
    {
      title: "Servidores & Juego",
      items: [
        {
          id: "servers",
          label: "Servidores",
          href: "https://srv.l4d2center.com/?s=comp&f=p&n=L4D2Center",
          target: "_blank",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>`,
        },
        {
          id: "anticheat",
          label: "Anti-Cheat",
          href: "https://l4d2center.com/anticheat.html",
          target: "_blank",
          match: (path) => path.includes("anticheat"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
        },
        {
          id: "players",
          label: "Jugadores",
          href: "https://l4d2center.com/players/",
          target: "_blank",
          match: (path) => path.startsWith("/players"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
        },
        {
          id: "demos",
          label: "Demos",
          href: "https://l4d2center.com/demos/",
          target: "_blank",
          match: (path) => path.startsWith("/demos"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`,
        },
        {
          id: "maps",
          label: "Mapas",
          href: "https://l4d2center.com/maps/",
          target: "_blank",
          match: (path) => path.startsWith("/maps"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
        },
      ],
    },
    {
      title: "Moderación & Comunidad",
      items: [
        {
          id: "bans",
          label: "Baneos",
          href: "https://l4d2center.com/bans/",
          target: "_blank",
          match: (path) => path.startsWith("/bans"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`,
        },
        {
          id: "mutes",
          label: "Mutes",
          href: "https://l4d2center.com/mutes/",
          target: "_blank",
          match: (path) => path.startsWith("/mutes"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
        },
        {
          id: "reports",
          label: "Reportes",
          href: "https://l4d2center.com/banreports/",
          target: "_blank",
          match: (path) => path.startsWith("/banreports"),
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="14" x2="12.01" y2="14"/></svg>`,
        },
        {
          id: "discord",
          label: "Discord",
          href: "https://discord.gg/8kHZHE7Xc5",
          target: "_blank",
          icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12h.01M15 12h.01M7.5 19c-2.5-.8-4.5-2.5-4.5-5.5 0-3.5 1.8-7 4-8.5 1.5.5 3 .8 5 .8s3.5-.3 5-.8c2.2 1.5 4 5 4 8.5 0 3-2 4.7-4.5 5.5l-1-1.5c-1.1.3-2.3.5-3.5.5s-2.4-.2-3.5-.5L7.5 19z"/></svg>`,
        },
      ],
    },
  ];

  let isCollapsed = true;
  let enabled = true;
  let subObserver = null;

  function loadCollapsedState() {
    try {
      const saved = localStorage.getItem("l4d2c_sidebar_collapsed");
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  }

  function saveCollapsedState(val) {
    try {
      localStorage.setItem("l4d2c_sidebar_collapsed", JSON.stringify(val));
    } catch {
      // Ignore
    }
  }

  function detectSubscription() {
    const headerRight = document.getElementById("_r6sGraO") || document.querySelector("#headerplayer, header.header");
    if (!headerRight) return { isPremium: false, badgeUrl: "" };
    const memberImg = headerRight.querySelector('img[src*="member-gold"], img[src*="member-silver"], img.member-icon');
    if (memberImg) {
      return {
        isPremium: true,
        badgeUrl: memberImg.getAttribute("src") || "",
      };
    }
    return { isPremium: false, badgeUrl: "" };
  }

  function setCollapsed(next) {
    isCollapsed = Boolean(next);
    saveCollapsedState(isCollapsed);
    const aside = document.getElementById(SIDEBAR_ID);
    const backdrop = document.getElementById(BACKDROP_ID);
    if (aside) {
      aside.classList.toggle("l4d2c-sidebar--collapsed", isCollapsed);
    }
    if (backdrop) {
      backdrop.classList.toggle("l4d2c-sidebar-backdrop--open", !isCollapsed);
    }
  }

  function buildSidebar() {
    if (!enabled) {
      removeSidebar();
      return;
    }
    if (document.getElementById(SIDEBAR_ID)) return;
    if (!document.body) return;

    const backdrop = document.createElement("div");
    backdrop.id = BACKDROP_ID;
    backdrop.className = "l4d2c-sidebar-backdrop";
    backdrop.addEventListener("click", () => setCollapsed(true));
    document.body.appendChild(backdrop);

    const aside = document.createElement("aside");
    aside.id = SIDEBAR_ID;
    aside.className = `l4d2c-sidebar${isCollapsed ? " l4d2c-sidebar--collapsed" : ""}`;
    aside.setAttribute("aria-label", "Menú lateral");

    // Header
    const head = document.createElement("div");
    head.className = "l4d2c-sidebar__head";

    const brand = document.createElement("a");
    brand.href = "https://l4d2center.com/play.html";
    brand.className = "l4d2c-sidebar__brand";
    const shotgunUrl = chrome.runtime.getURL("icons/shotgun-logo.png");
    brand.innerHTML = `
      <span class="l4d2c-sidebar__logo">
        <img src="${shotgunUrl}" alt="L4D2Center" />
      </span>
      <span class="l4d2c-sidebar__brand-text">
        <strong>L4D2<em>CENTER</em></strong>
        <small>CUSTOM EDITION</small>
      </span>
    `;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "l4d2c-sidebar__toggle";
    toggleBtn.title = "Alternar menú ([)";
    toggleBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><polyline points="9 18 15 12 9 6"/></svg>`;
    toggleBtn.addEventListener("click", () => setCollapsed(!isCollapsed));

    head.appendChild(brand);
    head.appendChild(toggleBtn);
    aside.appendChild(head);

    // Nav body
    const navWrap = document.createElement("div");
    navWrap.className = "l4d2c-sidebar__nav";
    const currentPath = window.location.pathname;

    for (const section of NAV_SECTIONS) {
      const secEl = document.createElement("div");
      secEl.className = "l4d2c-sidebar__section";

      const titleEl = document.createElement("div");
      titleEl.className = "l4d2c-sidebar__section-title";
      titleEl.textContent = section.title;
      secEl.appendChild(titleEl);

      for (const item of section.items) {
        const isActive = item.match ? item.match(currentPath) : false;
        const el = item.action ? document.createElement("button") : document.createElement("a");
        if (item.action) {
          el.type = "button";
          el.addEventListener("click", () => {
            if (item.action === "openHistory" && window.L4D2MatchHistory) {
              window.L4D2MatchHistory.openHistoryOverlay();
            }
          });
        } else {
          el.href = item.href;
          el.target = item.target || "_self";
          if (item.target === "_blank") el.rel = "noopener noreferrer";
        }
        el.className = `l4d2c-sidebar__link${isActive ? " is-active" : ""}`;
        el.setAttribute("data-tooltip", item.label);
        el.innerHTML = `
          <span class="l4d2c-sidebar__icon">${item.icon}</span>
          <span class="l4d2c-sidebar__label"></span>
        `;
        el.querySelector(".l4d2c-sidebar__label").textContent = item.label;
        secEl.appendChild(el);
      }

      navWrap.appendChild(secEl);
    }

    aside.appendChild(navWrap);

    // Footer subscription / shortcut indicator
    const subBox = document.createElement("div");
    subBox.id = "l4d2c-sidebar-sub";
    subBox.className = "l4d2c-sidebar__sub";
    aside.appendChild(subBox);

    const footer = document.createElement("div");
    footer.className = "l4d2c-sidebar__footer";
    footer.innerHTML = `
      <span class="l4d2c-sidebar__status">
        <span class="l4d2c-status-dot"></span>
        <span class="l4d2c-sidebar__status-text">Online</span>
      </span>
      <kbd class="l4d2c-sidebar__kbd">[</kbd>
    `;
    aside.appendChild(footer);

    document.body.appendChild(aside);
    updateSubscriptionUI();
  }

  function updateSubscriptionUI() {
    const subBox = document.getElementById("l4d2c-sidebar-sub");
    if (!subBox) return;
    const sub = detectSubscription();
    subBox.innerHTML = "";

    const link = document.createElement("a");
    link.href = "https://l4d2center.com/subscriptions/";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = `l4d2c-sub-pill${sub.isPremium ? " is-premium" : ""}`;
    link.title = sub.isPremium ? "Suscripción Premium" : "Usuario Gratuito — Ver suscripciones";

    const badgeWrap = document.createElement("span");
    badgeWrap.className = "l4d2c-sub-pill__icon";
    if (sub.isPremium && sub.badgeUrl) {
      const img = document.createElement("img");
      img.src = sub.badgeUrl;
      img.alt = "VIP";
      badgeWrap.appendChild(img);
    } else {
      badgeWrap.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
    }

    const textWrap = document.createElement("span");
    textWrap.className = "l4d2c-sub-pill__text";
    textWrap.innerHTML = `<strong></strong><small></small>`;
    textWrap.querySelector("strong").textContent = sub.isPremium ? "Premium" : "Gratuito";
    textWrap.querySelector("small").textContent = sub.isPremium ? "VIP activo" : "Mejorar";

    link.appendChild(badgeWrap);
    link.appendChild(textWrap);
    subBox.appendChild(link);
  }

  function removeSidebar() {
    document.getElementById(SIDEBAR_ID)?.remove();
    document.getElementById(BACKDROP_ID)?.remove();
  }

  async function init() {
    isCollapsed = loadCollapsedState();
    const { showSidebar = true } = await chrome.storage.local.get("showSidebar");
    enabled = showSidebar !== false;

    if (enabled) {
      buildSidebar();
    }

    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) {
        return;
      }
      if (e.key === "[" && enabled) {
        e.preventDefault();
        setCollapsed(!isCollapsed);
      } else if (e.key === "Escape" && !isCollapsed) {
        setCollapsed(true);
      }
    });

    if (document.body && !subObserver) {
      let timer = null;
      subObserver = new MutationObserver((records) => {
        const relevant = records.some((record) => {
          const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
          return !target?.closest?.("#globalchat");
        });
        if (!relevant || timer) return;
        timer = setTimeout(() => {
          timer = null;
          if (enabled) updateSubscriptionUI();
        }, 500);
      });
      subObserver.observe(document.body, { childList: true, subtree: true });
    }

    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === "local" && changes.showSidebar) {
        enabled = changes.showSidebar.newValue !== false;
        if (enabled) buildSidebar();
        else removeSidebar();
      }
    });
  }

  window.L4D2Sidebar = { init, buildSidebar, removeSidebar };
})();
