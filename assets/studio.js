// Minimal zero-dependency interactivity for FresnelWorks Precision Graphite pages
document.addEventListener("DOMContentLoaded", () => {
  // 1. Mobile navigation drawer
  const menuBtn = document.querySelector("[data-menu-toggle]");
  const drawer = document.querySelector("[data-mobile-drawer]");
  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => {
      const open = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", String(!open));
      drawer.hidden = open;
    });
    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        menuBtn.setAttribute("aria-expanded", "false");
        drawer.hidden = true;
      });
    });
  }

  // 2. Interactive showcase segmented switcher
  document.querySelectorAll("[data-showcase]").forEach((root) => {
    const buttons = [...root.querySelectorAll("[data-slide-btn]")];
    const slides = [...root.querySelectorAll("[data-slide-panel]")];
    const titleEl = root.querySelector("[data-showcase-title]");
    const descEl = root.querySelector("[data-showcase-desc]");
    const openEl = root.querySelector("[data-showcase-open]");

    function select(idx) {
      buttons.forEach((b, i) => b.setAttribute("aria-selected", String(i === idx)));
      slides.forEach((s, i) => { s.hidden = i !== idx; });
      const active = buttons[idx];
      if (!active) return;
      if (titleEl && active.dataset.title) titleEl.textContent = active.dataset.title;
      if (descEl && active.dataset.desc) descEl.textContent = active.dataset.desc;
      if (openEl && active.dataset.href) {
        openEl.setAttribute("href", active.dataset.href);
        if (active.dataset.openLabel) openEl.textContent = active.dataset.openLabel;
      }
    }

    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => select(idx));
    });
  });

  // 3. One-click copy for Homebrew commands
  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        const prev = btn.textContent;
        btn.textContent = btn.dataset.copiedLabel || "Copied";
        setTimeout(() => { btn.textContent = prev; }, 1600);
      } catch {
        // Ignore clipboard denial on non-HTTPS previews
      }
    });
  });
});
