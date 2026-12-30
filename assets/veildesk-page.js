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

  // Interactive Excel proportional scaling rule specimen (Band 3)
  const scaleDemo = document.querySelector("[data-vd-scale-demo]");
  if (scaleDemo) {
    const isCNY = scaleDemo.dataset.currency === "CNY";
    const factor = Number(scaleDemo.dataset.factor || (isCNY ? 0.5 : 0.4317));
    const optScale = scaleDemo.querySelector('[data-scale-opt="scale"]');
    const optSkipYears = scaleDemo.querySelector('[data-scale-opt="skipYears"]');
    const optKeepFormulas = scaleDemo.querySelector('[data-scale-opt="keepFormulas"]');
    const outRev = scaleDemo.querySelector('[data-scale-out="rev"]');
    const outYear = scaleDemo.querySelector('[data-scale-out="year"]');
    const outFormula = scaleDemo.querySelector('[data-scale-out="formula"]');

    function syncScaleDemo() {
      const scaled = Boolean(optScale && optScale.checked);
      const skipYears = Boolean(optSkipYears && optSkipYears.checked);
      const keepFormulas = Boolean(optKeepFormulas && optKeepFormulas.checked);

      const rawRev = isCNY ? 820 : 8200000;
      const revVal = scaled ? rawRev * factor : rawRev;
      const ebitdaVal = revVal * 0.25;

      if (outRev) {
        outRev.textContent = isCNY
          ? `${Number(revVal.toFixed(1))}万元`
          : `$${Math.round(revVal).toLocaleString("en-US")}`;
      }
      if (outYear) {
        outYear.textContent = !scaled || skipYears ? "2026" : String(Math.round(2026 * factor));
      }
      if (outFormula) {
        outFormula.textContent = keepFormulas
          ? "=B2*0.25 (25.0%)"
          : isCNY
            ? `${Number(ebitdaVal.toFixed(1))}万元 (static)`
            : `$${Math.round(ebitdaVal).toLocaleString("en-US")} (static)`;
      }
    }

    [optScale, optSkipYears, optKeepFormulas].forEach((el) => {
      if (el) el.addEventListener("change", syncScaleDemo);
    });
    syncScaleDemo();
  }
});
