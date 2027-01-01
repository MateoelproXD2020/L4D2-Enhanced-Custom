// Los mensajes del chat global terminan en el borde inferior de su zona
(function initChatBottom() {
  let list = null, stick = true;

  // La lista es el elemento con más hijos que tienen avatar
  function findList(chat) {
    let best = null, most = 2;
    for (const el of [chat, ...chat.querySelectorAll("*")]) {
      if (el.children.length <= most) continue;
      const rows = [...el.children].filter((c) => c.querySelector("img")).length;
      if (rows > most) [best, most] = [el, rows];
    }
    return best;
  }

  const isBlank = (el) =>
    !el.textContent.trim() && !el.matches("img,input,textarea,button") && !el.querySelector("img,input,textarea,button,svg");

  // Mide cuánto tapan el título (arriba) y la caja de escribir (abajo) a la lista,
  // y recorta/acolcha la lista para que ningún mensaje quede por debajo de ellos.
  function guardOverlays(chat) {
    const lr = list.getBoundingClientRect();
    if (!lr.height) return 0;
    let top = 0, bottom = 0;

    let card = chat;
    for (let i = 0; i < 3 && card.parentElement; i++) card = card.parentElement;
    const title = [...card.querySelectorAll("*")].find(
      (el) => !el.children.length && el.textContent.trim().toLowerCase() === "global chat"
    );
    if (title) {
      const tr = title.getBoundingClientRect();
      const over = tr.bottom + 6 - lr.top;
      if (over > 0 && tr.top < lr.bottom) top = Math.ceil(over);
    }

    const field = document.getElementById("chatfield");
    if (field) {
      const fr = (field.parentElement || field).getBoundingClientRect();
      const over = lr.bottom - fr.top;
      if (over > 0 && fr.bottom > lr.top) bottom = Math.ceil(over);
    }

    if (top || bottom) {
      list.style.setProperty("clip-path", `inset(${top}px 0 ${bottom}px 0)`);
      list.style.setProperty("padding-bottom", `${bottom + 6}px`, "important");
    } else {
      list.style.removeProperty("clip-path");
      list.style.removeProperty("padding-bottom");
    }
    return bottom ? bottom + 6 : 0;
  }

  function apply() {
    const chat = document.querySelector("#globalchat");
    if (!chat) return;
    const found = findList(chat);
    if (!found) return;
    if (found !== list) [list, stick] = [found, true];
    list.classList.add("l4d2c-msgs");
    if (stick) {
      list.style.removeProperty("height");
      list.style.removeProperty("flex");
    }
    // Se recalcula: un hueco oculto antes puede tener ya contenido
    chat.querySelectorAll(".l4d2c-gap").forEach((el) => el.classList.remove("l4d2c-gap"));

    // Toda la cadena hasta #globalchat llena el alto; se quitan huecos debajo
    for (let el = list; el !== chat; el = el.parentElement) {
      el.classList.add("l4d2c-fill");
      el.parentElement.classList.add("l4d2c-stack");
      for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
        if (isBlank(next)) next.classList.add("l4d2c-gap");
      }
    }
    for (let last = list.lastElementChild; last && isBlank(last); last = last.previousElementSibling) {
      last.classList.add("l4d2c-gap");
    }
    // Último mensaje real: lo que quede debajo sin texto es relleno
    const last = [...list.children].filter((c) => c.querySelector("img") && c.textContent.trim()).pop();
    if (!last) return;
    for (let next = last.nextElementSibling; next; next = next.nextElementSibling) {
      if (!next.textContent.trim()) next.classList.add("l4d2c-gap");
    }
    last.style.setProperty("margin-bottom", "0", "important");
    const reserved = guardOverlays(chat);
    if (!stick) return;

    // Baja la lista y cualquier contenedor con scroll propio
    for (let el = list; el && el !== chat.parentElement; el = el.parentElement) {
      el.scrollTop = el.scrollHeight;
    }
    // Si queda relleno dentro de la lista, deja el último mensaje justo sobre la caja de escribir
    const extra = list.getBoundingClientRect().bottom - reserved - last.getBoundingClientRect().bottom - 4;
    if (extra > 0) list.scrollTop -= extra;
  }

  // Si subes a leer mensajes antiguos, no te arrastra abajo
  document.addEventListener("scroll", (e) => {
    if (e.target !== list) return;
    const last = [...list.children].filter((c) => c.querySelector("img") && c.textContent.trim()).pop();
    stick = Boolean(last) && last.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom < 60;
  }, true);

  setInterval(apply, 500);
})();
