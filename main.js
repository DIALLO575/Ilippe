(() => {
  "use strict";

  if (window.location.hash === "#contact" && window.location.pathname !== "/contact/") {
    window.location.replace("/contact/");
    return;
  }
  document.querySelector("#year").textContent = new Date().getFullYear();

  const toggle = document.querySelector(".toggle");
  const header = document.querySelector(".site-header");
  const narrow = matchMedia("(max-width: 720px)");
  const open = () => toggle.getAttribute("aria-expanded") === "true";
  const setOpen = value => {
    toggle.setAttribute("aria-expanded", String(value));
    toggle.querySelector("span").textContent = value ? "Close" : "Menu";
  };
  toggle.hidden = false;
  toggle.addEventListener("click", () => setOpen(!open()));
  header.addEventListener("click", e => {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && open()) {
      setOpen(false);
      toggle.focus();
    }
  });
  const closeOutside = e => {
    if (open() && !header.contains(e.target)) setOpen(false);
  };
  document.addEventListener("pointerdown", closeOutside);
  document.addEventListener("focusin", closeOutside);
  narrow.addEventListener("change", () => setOpen(false));

  // Never ask for clipboard access on load. Text remains selectable without JS.
  for (const button of document.querySelectorAll(".copy")) {
    if (!navigator.clipboard?.writeText) continue;
    const label = button.textContent;
    const source = button.previousElementSibling;
    const text = source.textContent.trim();
    button.setAttribute("aria-live", "polite");
    button.hidden = false;
    let timer;
    button.addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = "Select and copy";
      }
      timer = setTimeout(() => { button.textContent = label; }, 2500);
    });
  }
})();
