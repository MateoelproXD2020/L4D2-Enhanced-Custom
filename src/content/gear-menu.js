// Una sola tuerca que despliega Posiciones, Ajustes y los controles de video.
(function initGearMenu() {
  const root = document.documentElement;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "l4d2c-menu-toggle";
  toggle.innerHTML = '<span aria-hidden="true">⚙</span>';

  const setOpen = (open) => {
    root.classList.toggle("l4d2c-menu-open", open);
    toggle.title = open ? "Cerrar opciones" : "Opciones";
    toggle.setAttribute("aria-label", toggle.title);
    toggle.setAttribute("aria-expanded", String(open));
  };
  setOpen(false);
  toggle.addEventListener("click", () => setOpen(!root.classList.contains("l4d2c-menu-open")));
  // Se cierra al hacer clic fuera o con Escape
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.(".l4d2c-menu-toggle, .l4d2c-tool-dock, .l4d2c-video-picker, .l4d2c-settings")) setOpen(false);
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  document.body.append(toggle);
})();
