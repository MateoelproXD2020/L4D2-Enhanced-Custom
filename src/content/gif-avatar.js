// Avatar GIF local: reemplaza tu propio avatar (solo visible en tu navegador).
// Procesa solo las imágenes nuevas/modificadas para evitar recorrer toda la página
// cada vez que el chat carga o actualiza un avatar.
(async function initGifAvatar() {
  const { customGifAvatar: gif, userSteamId } = await chrome.storage.local.get(["customGifAvatar", "userSteamId"]);
  if (!gif) return;

  let steamId = userSteamId || "";
  const myHashes = new Set();
  const DEFAULT_HASH = "fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb";
  const OWN = "#_r6sGraO ._4TSiBaS img, .header-profile__img img, .header__avatar img, .l4d2-personal-avatar-link img";
  const hashOf = (src) => String(src || "").match(/([0-9a-f]{40})(?:_medium|_full)?\.(?:jpg|png|gif)/i)?.[1];

  function isMine(img) {
    if (img.matches(OWN)) return true;
    const link = img.closest('a[href*="steam_id="]');
    if (steamId && link && link.href.includes(`steam_id=${steamId}`)) return true;
    return myHashes.has(hashOf(img.getAttribute("src")));
  }

  function replaceIfMine(img) {
    if (!img?.isConnected || img.getAttribute("src") === gif || !isMine(img)) return;
    img.removeAttribute("srcset");
    img.src = gif;
    img.style.objectFit = "cover";
  }

  function processImages(images) {
    steamId = window.L4D2Api?.identifyCurrentUserSync() || steamId;
    const targets = new Set(images);
    const learned = new Set();

    // Learn hashes only from images we can positively identify as our own.
    for (const img of targets) {
      const hash = hashOf(img.getAttribute("src"));
      if (hash && hash !== DEFAULT_HASH && isMine(img) && !myHashes.has(hash)) {
        myHashes.add(hash);
        learned.add(hash);
      }
    }

    // Replace matching copies elsewhere without rescanning every image on the page.
    for (const hash of learned) {
      document.querySelectorAll(`img[src*="${hash}"]`).forEach((img) => targets.add(img));
    }
    for (const img of targets) replaceIfMine(img);
  }

  function collectImages(node, out) {
    if (node?.nodeType !== 1) return;
    if (node.matches("img")) out.add(node);
    node.querySelectorAll?.("img").forEach((img) => out.add(img));
  }

  let pending = false;
  const observer = new MutationObserver((records) => {
    const candidates = new Set();
    for (const record of records) {
      if (record.type === "attributes") {
        if (record.target?.matches?.("img")) candidates.add(record.target);
        continue;
      }
      for (const node of record.addedNodes || []) collectImages(node, candidates);
    }
    if (!candidates.size || pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      processImages(candidates);
    });
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src"],
  });
  processImages(document.querySelectorAll("img"));
})();
