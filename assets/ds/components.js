/**
 * Fresnel Optics Web Component Interactivity v1.0.0
 * Zero-dependency progressive enhancement for FresnelWorks design system components.
 */
(function () {
  "use strict";

  const PRODUCT_DEFAULT_THEME = {
    studio: "light",
    muxbench: "dark",
    veildesk: "dark",
    aria2flow: "light",
  };

  function initRangeTrack(input) {
    const update = () => {
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      const val = Number(input.value || 0);
      const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
      input.style.setProperty("--fw-range-pct", `${pct.toFixed(2)}%`);
      const outId = input.dataset.output;
      if (outId) {
        const out = document.getElementById(outId);
        if (out) {
          const suffix = input.dataset.unit ? ` ${input.dataset.unit}` : "";
          out.textContent = `${val}${suffix}`;
        }
      }
    };
    input.addEventListener("input", update);
    update();
  }

  function initRedactionTokens() {
    document.querySelectorAll(".fw-redact").forEach((el) => {
      const syncText = () => {
        const state = el.dataset.state || "tokenized";
        const orig = el.dataset.original || "";
        const tok = el.dataset.token || "[REDACTED]";
        el.textContent = state === "tokenized" ? tok : orig;
        el.setAttribute("aria-label", `${state}: ${state === "revealed" ? orig : tok}`);
      };
      el.addEventListener("click", () => {
        const next = {
          redacted: "tokenized",
          tokenized: "revealed",
          revealed: "redacted",
        }[el.dataset.state || "tokenized"];
        el.dataset.state = next;
        syncText();
      });
      syncText();
    });
  }

  function initSegmentedGroups() {
    document.querySelectorAll('[data-fw-seg="true"]').forEach((group) => {
      const buttons = [...group.querySelectorAll(".fw-seg__btn")];
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          buttons.forEach((b) => {
            b.setAttribute("aria-selected", String(b === btn));
            b.setAttribute("aria-pressed", String(b === btn));
          });
          group.dispatchEvent(
            new CustomEvent("fw:change", {
              bubbles: true,
              detail: { value: btn.dataset.value || btn.textContent.trim() },
            })
          );
        });
      });
    });
  }

  function initDialogs() {
    document.querySelectorAll("[data-fw-dialog-open]").forEach((trigger) => {
      const target = document.getElementById(trigger.dataset.fwDialogOpen);
      if (!(target instanceof HTMLDialogElement)) return;
      trigger.addEventListener("click", () => target.showModal());
    });
    document.querySelectorAll("dialog.fw-dialog").forEach((dialog) => {
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
      });
      dialog.querySelectorAll("[data-fw-dialog-close]").forEach((btn) => {
        btn.addEventListener("click", () => dialog.close());
      });
    });
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-fw-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = btn.dataset.fwCopy;
        if (!text) return;
        try {
          await navigator.clipboard.writeText(text);
          const prev = btn.textContent;
          btn.textContent = btn.dataset.copied || "Copied";
          setTimeout(() => {
            btn.textContent = prev;
          }, 1400);
        } catch {
          // Clipboard blocked in insecure contexts
        }
      });
    });
  }

  window.FresnelDS = {
    PRODUCT_DEFAULT_THEME,
    setProduct(productId, options = { syncDefaultTheme: true }) {
      document.documentElement.dataset.product = productId;
      if (options.syncDefaultTheme && PRODUCT_DEFAULT_THEME[productId]) {
        document.documentElement.dataset.theme = PRODUCT_DEFAULT_THEME[productId];
      }
      document.dispatchEvent(
        new CustomEvent("fw:productchange", {
          detail: {
            product: productId,
            theme: document.documentElement.dataset.theme,
          },
        })
      );
    },
    setTheme(mode) {
      document.documentElement.dataset.theme = mode;
      document.dispatchEvent(
        new CustomEvent("fw:themechange", {
          detail: {
            product: document.documentElement.dataset.product || "studio",
            theme: mode,
          },
        })
      );
    },
  };

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".fw-range").forEach(initRangeTrack);
    initRedactionTokens();
    initSegmentedGroups();
    initDialogs();
    initCopyButtons();
  });
})();
