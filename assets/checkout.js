/* FresnelWorks Zero-Dependency Checkout & Direct Download Enhancer
 * Supports Creem (creem.io) localized USD/CNY Payment Links, Paddle Billing v2 overlay, and direct DMG URLs.
 * Loads zero third-party scripts while provider === "mailto" or SKU config is empty.
 */
(function () {
  "use strict";

  const cfg = window.FresnelCommerceConfig || { provider: "mailto" };
  let paddlePromise = null;

  function isChinesePage() {
    const lang =
      (window.FresnelI18n && window.FresnelI18n.getLanguage && window.FresnelI18n.getLanguage()) ||
      document.documentElement.lang ||
      "en";
    return /^zh/i.test(lang);
  }

  function buildSuccessUrl(sku) {
    const [product, tier] = String(sku).split(":");
    const base = isChinesePage()
      ? "https://fresnelworks.com/thanks/zh/"
      : "https://fresnelworks.com/thanks/";
    const params = new URLSearchParams();
    if (product) params.set("product", product);
    if (tier) params.set("tier", tier);
    return `${base}?${params.toString()}`;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "true") return resolve();
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => {
        s.dataset.loaded = "true";
        resolve();
      };
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  async function ensurePaddle() {
    if (!paddlePromise) {
      paddlePromise = loadScriptOnce("https://cdn.paddle.com/paddle/v2/paddle.js").then(() => {
        if (!window.Paddle) throw new Error("Paddle SDK unavailable");
        if (cfg.paddle && cfg.paddle.environment === "sandbox" && window.Paddle.Environment) {
          window.Paddle.Environment.set("sandbox");
        }
        window.Paddle.Initialize({
          token: cfg.paddle.clientToken,
          checkout: { settings: { theme: "dark", displayMode: "overlay" } },
        });
      });
    }
    return paddlePromise;
  }

  function resolveCheckoutTarget(sku) {
    if (!sku) return null;
    if (cfg.provider === "creem" && cfg.creem && cfg.creem.checkouts) {
      const map = cfg.creem.checkouts;
      const zhUrl = isChinesePage() ? (map[`${sku}:zh`] || "").trim() : "";
      const baseUrl = (map[sku] || "").trim();
      const url = zhUrl || baseUrl;
      if (url) return { provider: "creem", url, sku };
    }
    if (cfg.provider === "paddle" && cfg.paddle && cfg.paddle.clientToken) {
      const priceId = (cfg.paddle.prices && cfg.paddle.prices[sku] || "").trim();
      if (priceId) return { provider: "paddle", priceId, sku };
    }
    return null;
  }

  async function launchCheckout(target, fallbackHref) {
    const [product, tier] = String(target.sku).split(":");
    try {
      if (target.provider === "creem") {
        window.location.assign(target.url);
        return;
      }
      if (target.provider === "paddle") {
        await ensurePaddle();
        window.Paddle.Checkout.open({
          items: [{ priceId: target.priceId, quantity: 1 }],
          customData: { product, tier, locale: isChinesePage() ? "zh-CN" : "en" },
          settings: {
            theme: "dark",
            displayMode: "overlay",
            locale: isChinesePage() ? "zh-Hans" : "en",
            successUrl: buildSuccessUrl(target.sku),
          },
        });
        return;
      }
    } catch (err) {
      console.warn("[fw-checkout] Falling back after checkout init error:", err);
      if (target.url) {
        window.location.assign(target.url);
      } else if (fallbackHref) {
        window.location.assign(fallbackHref);
      }
    }
  }

  function bindCheckoutElement(el, sku) {
    if (!el) return;
    const target = resolveCheckoutTarget(sku);
    if (!target) return;

    if (!el.dataset.fwFallbackHref) {
      el.dataset.fwFallbackHref = el.getAttribute("href") || "";
    }
    el.dataset.fwCheckoutSkuResolved = sku;

    if (target.provider === "creem") {
      el.setAttribute("href", target.url);
      el.setAttribute("rel", "noopener");
    } else if (target.provider === "paddle") {
      el.setAttribute("href", "#checkout");
    }

    if (el.dataset.fwCheckoutBound === "true") return;
    el.dataset.fwCheckoutBound = "true";

    el.addEventListener("click", (e) => {
      const liveTarget = resolveCheckoutTarget(sku);
      if (!liveTarget) return;
      if (liveTarget.provider === "creem") {
        el.setAttribute("href", liveTarget.url);
        return; // Allow native navigation (supports Cmd+Click / new tab cleanly)
      }
      e.preventDefault();
      launchCheckout(liveTarget, el.dataset.fwFallbackHref);
    });
  }

  function bindDownloadElement(el, product) {
    if (!el) return;
    const url = cfg.downloads && (cfg.downloads[product] || "").trim();
    if (!url) return;

    el.dataset.fwDownloadBound = "true";
    el.setAttribute("href", url);
    el.setAttribute("download", "");
    if (!el.hasAttribute("data-i18n")) {
      const liveLabel = isChinesePage() ? el.dataset.liveLabelZh : el.dataset.liveLabelEn;
      if (liveLabel) {
        const span = el.querySelector("span");
        if (span) span.textContent = liveLabel;
        else el.textContent = liveLabel;
      }
    }
  }

  function wirePage() {
    // 1. Declarative data-checkout-sku & data-download-product buttons
    document.querySelectorAll("[data-checkout-sku]").forEach((el) => {
      bindCheckoutElement(el, el.getAttribute("data-checkout-sku"));
    });
    document.querySelectorAll("[data-download-product]").forEach((el) => {
      bindDownloadElement(el, el.getAttribute("data-download-product"));
    });

    // 2. Auto-enhance pre-built MuxBench React /download page without rebuilding React bundle
    const path = window.location.pathname;
    if (/^\/muxbench(\/zh)?\/download\/?$/.test(path)) {
      const dmgBtn = document.querySelector('main a[href^="mailto:hi@fresnelworks.com"]');
      if (dmgBtn && cfg.downloads && cfg.downloads.muxbench) {
        dmgBtn.dataset.liveLabelEn = "Download MuxBench 0.6.0 (.dmg)";
        dmgBtn.dataset.liveLabelZh = "直接下载 MuxBench 0.6.0 (.dmg)";
        bindDownloadElement(dmgBtn, "muxbench");
      }
      const personalBtn = document.querySelector('#personal a[href^="mailto:sales@fresnelworks.com"], #personal a[data-fw-checkout-bound="true"]');
      if (personalBtn) bindCheckoutElement(personalBtn, "muxbench:personal");
      const teamBtn = document.querySelector('#team a[href^="mailto:sales@fresnelworks.com"], #team a[data-fw-checkout-bound="true"]');
      if (teamBtn) bindCheckoutElement(teamBtn, "muxbench:team");
    }
  }

  function init() {
    wirePage();
    window.addEventListener("fw:langchange", wirePage);
    if (/^\/muxbench(\/zh)?\/download\/?$/.test(window.location.pathname)) {
      const obs = new MutationObserver(() => wirePage());
      obs.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => obs.disconnect(), 8000);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
