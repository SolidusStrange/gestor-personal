(() => {
  const key = "mi-progreso-theme";
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  let buttons;

  function apply(theme) {
    const dark = theme === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    if (!buttons) return;
    if (meta) meta.content = getComputedStyle(root).getPropertyValue("--bg").trim();

    buttons.forEach(button => {
      const action = dark ? "Activar modo claro" : "Activar modo oscuro";
      const label = button.querySelector(".theme-toggle-label");
      button.setAttribute("aria-pressed", String(dark));
      button.setAttribute("aria-label", action);
      button.title = action;
      button.querySelector(".theme-icon").textContent = dark ? "☀" : "☾";
      if (label) label.textContent = dark ? "Modo claro" : "Modo oscuro";
    });
  }

  try { apply(localStorage.getItem(key)); } catch (_) {}

  document.addEventListener("DOMContentLoaded", () => {
    buttons = document.querySelectorAll(".theme-toggle");
    apply(root.dataset.theme);

    buttons.forEach(button => button.addEventListener("click", () => {
      const theme = root.dataset.theme === "dark" ? "light" : "dark";
      apply(theme);
      try { localStorage.setItem(key, theme); } catch (_) {}
    }));
  });

  window.addEventListener("storage", event => {
    if (event.key === key) apply(event.newValue);
  });
})();
