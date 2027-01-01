// Chat Global: usa el contenedor real de mensajes como única superficie de scroll.
// Al iniciar se coloca al final, pero la lectura manual nunca es interrumpida.
(function initChatBottom() {
  const ROW_SELECTOR = "._HGzDD00";
  let chat = null;
  let list = null;
  let scrollHost = null;
  let chatObserver = null;
  let bodyObserver = null;
  let sizeObserver = null;
  let scheduled = false;
  let stickToBottom = true;
  let settleFrames = 0;

  function findMessageList(root) {
    const rows = root.querySelectorAll(ROW_SELECTOR);
    if (!rows.length) return root.querySelector("#globalchat") || null;

    // La lista es el padre inmediato común de las filas de mensajes.
    let candidate = rows[0].parentElement;
    while (candidate && candidate !== root && !Array.from(rows).every((row) => candidate.contains(row))) {
      candidate = candidate.parentElement;
    }
    return candidate || rows[0].parentElement || root.querySelector("#globalchat");
  }

  function getLastMessage() {
    if (!list) return null;
    const rows = list.querySelectorAll(ROW_SELECTOR);
    return rows[rows.length - 1] || null;
  }

  function distanceFromBottom(el) {
    if (!el) return Infinity;
    return Math.max(0, el.scrollHeight - el.clientHeight - el.scrollTop);
  }

  function syncScrollHost() {
    // No delegar el scroll a un ancestro genérico: puede ser un wrapper que no
    // tenga el alto limitado y por eso no permita subir a mensajes anteriores.
    const next = list;
    if (!next) return;
    if (scrollHost && scrollHost !== next) {
      scrollHost.classList.remove("l4d2c-chat-scroll-host", "l4d2c-chat-message-list", "l4d2c-scroll");
      sizeObserver?.unobserve(scrollHost);
    }
    scrollHost = next;
    scrollHost.classList.add("l4d2c-chat-scroll-host", "l4d2c-chat-message-list", "l4d2c-scroll", "l4d2c-grow");
    sizeObserver?.observe(scrollHost);
  }

  // La web deja relleno vacío después del último mensaje: se colapsa.
  function collapseTail() {
    for (let el = getLastMessage()?.nextElementSibling; el; el = el.nextElementSibling) {
      const media = "img, video, input, textarea, button, iframe, svg, canvas";
      if (el.textContent.trim() || el.matches(media) || el.querySelector(media)) continue;
      for (const prop of ["height", "min-height", "margin", "padding", "border-width"]) {
        el.style.setProperty(prop, "0", "important");
      }
      el.style.setProperty("flex", "0 0 0", "important");
      el.style.setProperty("overflow", "hidden", "important");
    }
  }

  function scrollToBottom() {
    if (!scrollHost?.isConnected || !list?.isConnected) return;
    scrollHost.scrollTop = Math.max(0, scrollHost.scrollHeight - scrollHost.clientHeight);
    const last = getLastMessage();
    if (last) {
      const hostRect = scrollHost.getBoundingClientRect();
      const lastRect = last.getBoundingClientRect();
      const overflow = lastRect.bottom - hostRect.bottom;
      if (overflow > 1) scrollHost.scrollTop += overflow + 2;
    }
  }

  function apply() {
    if (!chat?.isConnected) return;
    const found = list?.isConnected && chat.contains(list) ? list : findMessageList(chat);
    if (!found) return;

    if (found !== list) {
      if (list) list.classList.remove("l4d2c-chat-scroll-host", "l4d2c-chat-message-list", "l4d2c-scroll", "l4d2c-grow");
      list = found;
      stickToBottom = true;
      settleFrames = 0;
    }

    list.classList.add("l4d2c-chat-scroll-host", "l4d2c-chat-message-list", "l4d2c-scroll", "l4d2c-grow");
    syncScrollHost();
    collapseTail();

    if (stickToBottom) {
      scrollToBottom();
      // Dos frames permiten que la web termine de pintar filas, avatares y fuentes.
      if (settleFrames < 2) {
        settleFrames++;
        requestAnimationFrame(() => {
          if (stickToBottom && list?.isConnected) scrollToBottom();
        });
      }
    }
  }

  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      settleFrames = 0;
      apply();
    });
  }

  function onScroll(event) {
    if (!scrollHost?.isConnected || event.target !== scrollHost) return;
    stickToBottom = distanceFromBottom(scrollHost) < 48;
  }

  function onWheel(event) {
    if (!scrollHost || !scrollHost.contains(event.target)) return;
    if (event.deltaY < 0) stickToBottom = false;
  }

  function onKeyDown(event) {
    if (!scrollHost || !scrollHost.contains(event.target)) return;
    if (["ArrowUp", "PageUp", "Home"].includes(event.key)) stickToBottom = false;
    if (["ArrowDown", "PageDown", "End"].includes(event.key)) {
      requestAnimationFrame(() => {
        if (scrollHost && distanceFromBottom(scrollHost) < 48) stickToBottom = true;
      });
    }
  }

  function attachChat() {
    const found = document.querySelector("#globalchat");
    if (!found || found === chat) return;

    chatObserver?.disconnect();
    sizeObserver?.disconnect();
    scrollHost?.classList.remove("l4d2c-chat-scroll-host", "l4d2c-chat-message-list", "l4d2c-scroll", "l4d2c-grow");
    chat = found;
    list = null;
    scrollHost = null;
    stickToBottom = true;
    settleFrames = 0;
    scheduleApply();

    chatObserver = new MutationObserver((records) => {
      if (records.some((record) => record.addedNodes.length || record.removedNodes.length)) scheduleApply();
    });
    chatObserver.observe(chat, { childList: true, subtree: true });

    if (typeof ResizeObserver !== "undefined") {
      sizeObserver = new ResizeObserver(() => {
        if (stickToBottom) scheduleApply();
      });
      sizeObserver.observe(chat);
    }
  }

  document.addEventListener("scroll", onScroll, true);
  document.addEventListener("wheel", onWheel, { capture: true, passive: true });
  document.addEventListener("keydown", onKeyDown, true);

  attachChat();
  if (document.body) {
    bodyObserver = new MutationObserver(attachChat);
    bodyObserver.observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener("resize", scheduleApply, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && stickToBottom) scheduleApply();
  });
})();
