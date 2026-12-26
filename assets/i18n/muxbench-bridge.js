/* Bridge between FresnelWorks i18next engine and the pre-built MuxBench React SPA */
(function () {
  "use strict";

  const STORAGE_KEY = "fw_lang";

  function isChineseCode(code) {
    return code === "zh-CN" || code === "zh-TW";
  }

  function isZhRoute(pathname) {
    return pathname === "/muxbench/zh" || pathname.startsWith("/muxbench/zh/");
  }

  function toZhPath(pathname) {
    if (isZhRoute(pathname)) return pathname;
    if (pathname === "/muxbench" || pathname === "/muxbench/") return "/muxbench/zh/";
    return pathname.replace(/^\/muxbench\//, "/muxbench/zh/");
  }

  function toEnPath(pathname) {
    if (!isZhRoute(pathname)) return pathname;
    if (pathname === "/muxbench/zh" || pathname === "/muxbench/zh/") return "/muxbench/";
    return pathname.replace(/^\/muxbench\/zh\//, "/muxbench/");
  }

  // 1. Immediate route sync for browser auto-detection / saved preference
  function maybeSyncRoute(api) {
    const path = window.location.pathname;
    if (!path.startsWith("/muxbench")) return false;
    // Do not redirect when inspecting raw .html files locally
    if (path.endsWith(".html")) return false;

    const targetLang = api.detectInitialLanguage();
    const onZh = isZhRoute(path);
    const wantZh = isChineseCode(targetLang);

    let hasExplicitPref = false;
    try {
      hasExplicitPref = Boolean(
        new URLSearchParams(window.location.search).get("lang") ||
          window.localStorage.getItem(STORAGE_KEY)
      );
    } catch {
      hasExplicitPref = false;
    }

    // Redirect EN -> ZH if browser/saved prefers Chinese;
    // redirect ZH -> EN only when user explicitly chose a non-Chinese language.
    if (!onZh && wantZh) {
      window.location.replace(toZhPath(path) + window.location.search + window.location.hash);
      return true;
    }
    if (onZh && !wantZh && hasExplicitPref) {
      window.location.replace(toEnPath(path) + window.location.search + window.location.hash);
      return true;
    }
    return false;
  }

  // 2. Fix legacy anchor targets & translate MuxBench header nav for non-EN/ZH-CN languages
  function fixLegacyAnchors() {
    document.querySelectorAll('a[href*="#protocols"], a[href*="#workbench"]').forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (href.includes("#protocols")) {
        a.setAttribute("href", href.replace("#protocols", "#architecture"));
      } else if (href.includes("#workbench")) {
        a.setAttribute("href", href.replace("#workbench", "#instruments"));
      }
    });
  }

  function applyMuxBenchOverlay(lang) {
    fixLegacyAnchors();
    const i18n = window.i18next;
    if (!i18n || !i18n.isInitialized) return;
    if (lang === "en" || lang === "zh-CN") return;

    const navMap = {
      "#protocols": "muxbench.nav.architecture",
      "#architecture": "muxbench.nav.architecture",
      "#transports": "muxbench.nav.architecture",
      "#scenarios": "muxbench.nav.scenarios",
      "#workbench": "muxbench.nav.instruments",
      "#instruments": "muxbench.nav.instruments",
      "/muxbench/examples": "muxbench.nav.examples",
      "/muxbench/zh/examples": "muxbench.nav.examples",
      "#pricing": "muxbench.nav.pricing",
      "#faq": "muxbench.nav.faq",
    };

    const header = document.querySelector("header");
    if (header) {
      header.querySelectorAll("a[href]").forEach((a) => {
        const href = a.getAttribute("href") || "";
        for (const [suffix, key] of Object.entries(navMap)) {
          if (href.endsWith(suffix) && i18n.exists(key)) {
            a.textContent = i18n.t(key);
            break;
          }
        }
        if (
          (href.endsWith("/download") || href.endsWith("/download/")) &&
          a.className.includes("bg-") &&
          i18n.exists("muxbench.nav.download")
        ) {
          a.textContent = i18n.t("muxbench.nav.download");
        }
      });
    }

    // Translate homepage H1 and lead paragraph when on the MuxBench root route
    const h1 = document.querySelector("main h1");
    if (h1 && (window.location.pathname === "/muxbench/" || window.location.pathname === "/muxbench/zh/" || window.location.pathname.endsWith("/muxbench/index.html") || window.location.pathname.endsWith("/muxbench/zh/index.html"))) {
      if (i18n.exists("muxbench.hero.h1")) h1.textContent = i18n.t("muxbench.hero.h1");
      const lead = h1.parentElement && h1.parentElement.querySelector("p");
      if (lead && i18n.exists("muxbench.hero.lead")) lead.textContent = i18n.t("muxbench.hero.lead");
    }
  }

  // 3. Replace MuxBench's 2-language toggle and product crumb with unified switchers
  function installUnifiedSwitcher(api) {
    const header = document.querySelector("header");
    if (!header) return;

    // 3a. Unified 8-language switcher
    if (!header.querySelector("[data-lang-switcher]")) {
      const oldToggle = [...header.querySelectorAll("a")].find((a) => {
        const txt = (a.textContent || "").trim();
        return txt === "中文" || txt === "EN";
      });
      if (oldToggle && oldToggle.parentElement) {
        oldToggle.style.display = "none";
        const host = document.createElement("div");
        host.className = "fw-lang";
        host.setAttribute("data-lang-switcher", "");
        oldToggle.parentElement.insertBefore(host, oldToggle);
        api.mountSwitchers(api.getLanguage());
      }
    }

    // 3b. Unified product switcher dropdown on "FresnelWorks / MuxBench"
    if (!header.querySelector("[data-app-switcher]") && api.mountAppSwitchers) {
      const appLink = [...header.querySelectorAll("a")].find((a) =>
        a.querySelector('img[src*="favicon.svg"]')
      );
      if (appLink && appLink.parentElement) {
        appLink.style.display = "none";
        const host = document.createElement("div");
        host.className = "fw-app-switch";
        host.setAttribute("data-app-switcher", "muxbench");
        appLink.parentElement.insertBefore(host, appLink);
        api.mountAppSwitchers(api.getLanguage());
      }
    }
  }

  function init() {
    const api = window.FresnelI18n;
    if (!api) return;
    if (maybeSyncRoute(api)) return;

    // Install after React mounts/re-renders
    const tryInstall = () => {
      installUnifiedSwitcher(api);
      applyMuxBenchOverlay(api.getLanguage());
    };
    requestAnimationFrame(() => setTimeout(tryInstall, 60));

    const observer = new MutationObserver(() => {
      fixLegacyAnchors();
      if (
        !document.querySelector("header [data-lang-switcher]") ||
        !document.querySelector("header [data-app-switcher]")
      ) {
        installUnifiedSwitcher(api);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("fw:langchange", (e) => {
      const lang = e.detail && e.detail.lang;
      if (!lang) return;
      const path = window.location.pathname;
      if (!path.endsWith(".html")) {
        const onZh = isZhRoute(path);
        const wantZh = isChineseCode(lang);
        if (wantZh && !onZh) {
          window.location.assign(toZhPath(path) + window.location.hash);
          return;
        }
        if (!wantZh && onZh) {
          window.location.assign(toEnPath(path) + window.location.hash);
          return;
        }
      }
      applyMuxBenchOverlay(lang);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
