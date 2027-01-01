// Visual polish for the Bans and Mutes sections. Keeps the original site controls intact.
(function initModerationPages() {
  const match = /^\/(bans|mutes)(?:\/|$)/i.exec(location.pathname);
  if (!match) return;

  const kind = match[1].toLowerCase();
  const root = document.documentElement;
  root.classList.add("l4d2c-moderation-page");
  root.dataset.l4d2Moderation = kind;

  function ensureBodyClass() {
    if (!document.body) return false;
    document.body.classList.add("l4d2c-moderation-page");
    document.body.dataset.l4d2Moderation = kind;
    return true;
  }

  const textOf = (el) => (el?.innerText || el?.textContent || "").replace(/\s+/g, " ").trim();
  const tableMarker = kind === "bans"
    ? /steam\s*id|ban(?:ned)?\s*(?:on|reason|from)|unban|nickname/i
    : /steam\s*id|mut(?:e|ed|ing)|unmute|nickname/i;

  function classifyRow(row) {
    const text = textOf(row);
    row.classList.add("l4d2c-mod-row");
    const noEntry = /fail(?:ed|ing) to join|no entr[oó]|did(?: not|n't) join|not joined|failed to enter/i.test(text);
    const pauses = /\bpauses?\b|pausad[oa]s?|paused/i.test(text);
    const permanent = /permanent|forever|never expires|sin vencimiento/i.test(text);
    const inactive = /\binactive\b|inactiv[oa]s?|inactividad/i.test(text);
    row.classList.toggle("l4d2c-mod-row-warning", noEntry);
    row.classList.toggle("l4d2c-mod-row-danger", permanent);
    row.classList.toggle("l4d2c-mod-row-success", pauses);
    row.classList.toggle("l4d2c-mod-row-inactive", inactive && !noEntry && !pauses && !permanent);

    const cells = [...row.children];
    if (!cells.length) return;
    cells.forEach((cell, index) => {
      const label = textOf(cell).toLowerCase();
      if (/^\d{5,}$/.test(label) || /steam.?id/.test(cell.getAttribute("data-label") || "")) {
        cell.classList.add("l4d2c-mod-id-cell");
      }
      if (/^https?:\/\//.test(label)) cell.classList.add("l4d2c-mod-id-cell");
    });
  }

  function decorateTable(table) {
    if (table.dataset.l4d2cModerationDecorated === "1") return;
    const content = textOf(table);
    if (!tableMarker.test(content) && table.querySelectorAll("tr").length < 2) return;

    table.dataset.l4d2cModerationDecorated = "1";
    table.classList.add("l4d2c-mod-table");
    table.closest(".table-responsive, .table-wrap, .table-container")?.classList.add("l4d2c-mod-table-wrap");

    const rows = [...table.querySelectorAll("tr")];
    const headerRow = rows.find((row) => row.querySelector("th")) || rows[0];
    const headers = [...(headerRow?.children || [])].map((cell) => textOf(cell).toLowerCase());
    const indexes = {
      id: headers.findIndex((label) => /steam.?id|player.?id/.test(label)),
      date: headers.findIndex((label) => /unban|unmute|expires|expiration|until|expire/.test(label)),
      description: headers.findIndex((label) => /description|details|reason|motivo/.test(label)),
    };

    rows.forEach((row, rowIndex) => {
      if (row === headerRow && row.querySelector("th")) {
        row.classList.add("l4d2c-mod-head-row");
        return;
      }
      classifyRow(row);
      const cells = [...row.children];
      if (indexes.id >= 0) cells[indexes.id]?.classList.add("l4d2c-mod-id-cell");
      if (indexes.date >= 0) cells[indexes.date]?.classList.add("l4d2c-mod-date-cell");
      if (indexes.description >= 0) cells[indexes.description]?.classList.add("l4d2c-mod-description-cell");
      if (rowIndex === 0 && !row.querySelector("td,th")) row.classList.remove("l4d2c-mod-row");
    });
  }

  function decorateCards() {
    const selectors = kind === "bans"
      ? ".banned, .ban-entry, .ban-row, [data-ban-id]"
      : ".muted, .mute, .mute-entry, .mute-row, [data-mute-id]";

    document.querySelectorAll(selectors).forEach((card) => {
      if (card.querySelector("table")) return;
      const text = textOf(card);
      if (text.length < 18 || text.length > 2400) return;
      card.classList.add("l4d2c-mod-card");
      classifyRow(card);
    });
  }

  function markTextBlocks() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const summaryPattern = /players? (?:were banned|were unbanned|are currently banned|are currently muted|were muted)/i;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent.trim();
      if (!text) continue;
      const parent = node.parentElement?.closest("p, li, span, small, div");
      if (!parent || parent.closest(".l4d2c-settings, .l4d2c-drag-handle, nav, header")) continue;
      if (text.length < 260 && summaryPattern.test(text)) parent.classList.add("l4d2c-mod-summary");
      if (/^page:\s*\d+\s*\/\s*\d+/i.test(text)) parent.classList.add("l4d2c-mod-page-count");
    }
  }

  function decorateControls() {
    document.querySelectorAll('input:not([type="hidden"]), select').forEach((control) => {
      if (control.closest(".l4d2c-settings")) return;
      control.classList.add("l4d2c-mod-control");
    });

    document.querySelectorAll("button, .btn, input[type=submit], input[type=button]").forEach((control) => {
      if (control.closest(".l4d2c-settings, .l4d2c-drag-handle")) return;
      control.classList.add("l4d2c-mod-button");
    });
  }

  function decorate() {
    if (!ensureBodyClass()) return;
    document.querySelectorAll("table").forEach(decorateTable);
    decorateCards();
    decorateControls();
    markTextBlocks();
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      decorate();
    }, 180);
  }

  if (ensureBodyClass()) decorate();
  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
