// Set the scheme before the CSS paints. Auto remains a live OS preference.
(() => {
  const key = "illipe.theme";
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const valid = value => ["light", "dark"].includes(value) ? value : "auto";
  const saved = () => {
    try { return valid(localStorage.getItem(key)); }
    catch { return "auto"; }
  };
  let mode = saved();
  function apply() {
    const dark = mode === "auto" ? system.matches : mode === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    document.getElementById("dark-theme").media = dark ? "all" : "not all";
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
      meta.media = meta.content === (dark ? "#060608" : "#ffffff") ? "all" : "not all";
    });
    // The source media in the HTML also works without scripts.
    for (const source of document.querySelectorAll("source[data-dark]")) {
      const media = source.dataset.dark === "small" ? "(max-width: 720px)" : "all";
      source.media = dark ? media : "not all";
    }
    const select = document.querySelector(".appearance select");
    if (select) select.value = mode;
  }
  apply();
  system.addEventListener("change", () => { if (mode === "auto") apply(); });
  const sync = () => { mode = saved(); apply(); };
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) sync(); });
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.querySelector(".appearance");
    if (!picker) return;
    apply();
    picker.hidden = false;
    picker.querySelector("select").addEventListener("change", event => {
      mode = valid(event.target.value);
      try {
        if (mode === "auto") localStorage.removeItem(key);
        else localStorage.setItem(key, mode);
      } catch { /* The current page can still switch if storage is unavailable. */ }
      apply();
    });
  });
})();
