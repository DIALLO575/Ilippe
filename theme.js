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
    const scheme = dark ? "dark" : "light";
    const changed = root.dataset.theme && root.dataset.theme !== scheme;
    // A saved override can disagree with the HTML media queries during parsing.
    root.toggleAttribute("data-theme-pending", document.readyState === "loading" && dark !== system.matches);
    root.dataset.theme = scheme;
    document.getElementById("dark-theme").media = dark ? "all" : "not all";
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
      meta.media = meta.content === (dark ? "#060608" : "#ffffff") ? "all" : "not all";
    });
    // The source media in the HTML also works without scripts.
    for (const picture of document.querySelectorAll("picture")) {
      const sources = picture.querySelectorAll("source[data-dark]");
      if (!sources.length) continue;
      const needsSwap = changed || (!picture.dataset.theme && dark !== system.matches);
      for (const source of sources) {
        const media = source.dataset.dark === "small" ? "(max-width: 720px)" : "all";
        source.media = dark ? media : "not all";
      }
      picture.dataset.theme = scheme;
      // Browsers keep painting the old image while a new source downloads.
      // A fresh image preserves the layout without showing the other palette.
      if (needsSwap) {
        const image = picture.querySelector("img");
        image.replaceWith(image.cloneNode());
      }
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
