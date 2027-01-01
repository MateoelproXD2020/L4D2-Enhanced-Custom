// Avatar GIF local: reemplaza tu propio avatar (solo visible en tu navegador)
(async function initGifAvatar() {
  const { customGifAvatar: gif, userSteamId } = await chrome.storage.local.get(["customGifAvatar", "userSteamId"]);
  if (!gif) return;

  let steamId = userSteamId || "";
  const myHashes = new Set();
  const DEFAULT_HASH = "fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb";
  const hashOf = (src) => String(src || "").match(/([0-9a-f]{40})(?:_medium|_full)?\.(?:jpg|png|gif)/i)?.[1];
  const OWN = "#_r6sGraO ._4TSiBaS img, .header-profile__img img, .header__avatar img, .l4d2-personal-avatar-link img";

  function isMine(img) {
    if (img.matches(OWN)) return true;
    const link = img.closest('a[href*="steam_id="]');
    if (steamId && link && link.href.includes(`steam_id=${steamId}`)) return true;
    return myHashes.has(hashOf(img.getAttribute("src")));
  }

  function apply() {
    steamId = window.L4D2Api?.identifyCurrentUserSync() || steamId;
    const imgs = [...document.querySelectorAll("img")];
    // 1) Aprender cuál es tu avatar de Steam
    for (const img of imgs) {
      const h = hashOf(img.getAttribute("src"));
      if (h && h !== DEFAULT_HASH && isMine(img)) myHashes.add(h);
    }
    // 2) Reemplazar todas sus apariciones
    for (const img of imgs) {
      if (img.getAttribute("src") === gif || !isMine(img)) continue;
      img.removeAttribute("srcset");
      img.src = gif;
      img.style.objectFit = "cover";
    }
  }

  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; apply(); });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  apply();
})();
