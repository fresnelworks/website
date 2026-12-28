// Interactive hero frosted-glass redaction workbench for VeilDesk EN & ZH pages
document.addEventListener("DOMContentLoaded", () => {
  const stage = document.querySelector("[data-vd-stage]");
  if (!stage) return;

  const modeBtns = [...stage.querySelectorAll("[data-vd-mode]")];
  const redactEls = [...stage.querySelectorAll(".vd-redact")];
  const xlValues = [...stage.querySelectorAll("[data-xl-scaled]")];

  function applyState(state) {
    modeBtns.forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.vdMode === state));
    });
    redactEls.forEach((el) => {
      el.dataset.state = state;
      el.textContent = state === "tokenized" ? el.dataset.token : el.dataset.original;
    });
    xlValues.forEach((el) => {
      const restored = state === "revealed";
      el.textContent = restored ? el.dataset.xlOriginal : el.dataset.xlScaled;
      el.classList.toggle("is-scaled", !restored);
      el.classList.toggle("is-restored", restored);
    });
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => applyState(btn.dataset.vdMode));
  });

  const cycle = ["redacted", "tokenized", "revealed"];
  redactEls.forEach((el) => {
    el.addEventListener("click", () => {
      const idx = cycle.indexOf(el.dataset.state || "redacted");
      const next = cycle[(idx + 1) % cycle.length];
      el.dataset.state = next;
      el.textContent = next === "tokenized" ? el.dataset.token : el.dataset.original;
    });
  });

  applyState("redacted");
});
