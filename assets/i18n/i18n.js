/* FresnelWorks Unified i18n Engine powered by i18next + i18next-browser-languagedetector */
(function () {
  "use strict";

  const STORAGE_KEY = "fw_lang";
  const LOCALE_BASE = "/assets/i18n/locales/";
  const LOCALE_VER = "7";
  const LANGUAGES = [
    { code: "en", label: "English", short: "EN", htmlLang: "en" },
    { code: "zh-CN", label: "简体中文", short: "简中", htmlLang: "zh-CN" },
    { code: "zh-TW", label: "繁體中文", short: "繁中", htmlLang: "zh-TW" },
    { code: "ja", label: "日本語", short: "日本語", htmlLang: "ja" },
    { code: "ko", label: "한국어", short: "한국어", htmlLang: "ko" },
    { code: "de", label: "Deutsch", short: "DE", htmlLang: "de" },
    { code: "fr", label: "Français", short: "FR", htmlLang: "fr" },
    { code: "es", label: "Español", short: "ES", htmlLang: "es" },
  ];
  const SUPPORTED_CODES = LANGUAGES.map((l) => l.code);
  const PRODUCTS = [
    {
      id: "muxbench",
      nameKey: "common.muxbenchBrand",
      descKey: "home.muxDesc",
      fallbackName: "MuxBench",
      fallbackDesc: "Hardware telemetry workbench and VT100 serial terminal",
      icon: "/assets/apps/muxbench-icon.png",
      href: "/muxbench/",
      hrefZh: "/muxbench/zh/",
    },
    {
      id: "veildesk",
      nameKey: "common.veildeskBrand",
      descKey: "home.veilDesc",
      fallbackName: "VeilDesk",
      fallbackDesc: "Zero-network reversible document, PDF, and screenshot redaction",
      icon: "/assets/apps/veildesk-icon-dark.png",
      href: "/veildesk/",
      hrefZh: "/veildesk/zh",
    },
    {
      id: "aria2flow",
      nameKey: "common.aria2flowBrand",
      descKey: "home.ariaDesc",
      fallbackName: "Aria2Flow",
      fallbackDesc: "Native macOS client for local and remote aria2 servers",
      icon: "/assets/apps/aria2flow-icon.png",
      href: "/aria2flow/",
      hrefZh: "/aria2flow/zh/",
    },
  ];

  function normalizeLang(raw) {
    if (!raw || typeof raw !== "string") return "en";
    const s = raw.trim().replace(/_/g, "-").toLowerCase();
    if (!s) return "en";
    if (
      s === "zh-tw" ||
      s === "zh-hk" ||
      s === "zh-mo" ||
      s.startsWith("zh-hant")
    ) {
      return "zh-TW";
    }
    if (s === "zh" || s.startsWith("zh-")) return "zh-CN";
    if (s === "ja" || s.startsWith("ja-")) return "ja";
    if (s === "ko" || s.startsWith("ko-")) return "ko";
    if (s === "de" || s.startsWith("de-")) return "de";
    if (s === "fr" || s.startsWith("fr-")) return "fr";
    if (s === "es" || s.startsWith("es-")) return "es";
    if (s === "en" || s.startsWith("en-")) return "en";
    return "en";
  }

  function langMeta(code) {
    return LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  }

  const loadedLocales = new Set();
  const pendingFetches = new Map();

  async function fetchLocale(code) {
    const lang = normalizeLang(code);
    if (loadedLocales.has(lang)) return;
    if (pendingFetches.has(lang)) return pendingFetches.get(lang);
    const p = fetch(`${LOCALE_BASE}${lang}.json?v=${LOCALE_VER}`, { cache: "no-cache" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${lang}.json`);
        return res.json();
      })
      .then((data) => {
        window.i18next.addResourceBundle(lang, "translation", data, true, true);
        loadedLocales.add(lang);
      })
      .catch((err) => {
        console.warn("[fw-i18n] Failed to load locale:", lang, err);
      })
      .finally(() => {
        pendingFetches.delete(lang);
      });
    pendingFetches.set(lang, p);
    return p;
  }

  function applyTranslations(lang) {
    const i18n = window.i18next;
    if (!i18n || !i18n.isInitialized) return;
    const meta = langMeta(lang);

    document.documentElement.lang = meta.htmlLang;
    document.documentElement.dataset.fwLang = meta.code;

    // Document metadata (title / description / OG)
    const pageKey = document.body && document.body.dataset.i18nPage;
    if (pageKey) {
      const titleKey = `${pageKey}.meta.title`;
      if (i18n.exists(titleKey)) {
        const titleVal = i18n.t(titleKey);
        document.title = titleVal;
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute("content", titleVal);
      }
      const descKey = `${pageKey}.meta.description`;
      if (i18n.exists(descKey)) {
        const descVal = i18n.t(descKey);
        const descEl = document.querySelector('meta[name="description"]');
        if (descEl) descEl.setAttribute("content", descVal);
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc) ogDesc.setAttribute("content", descVal);
      }
    }

    // Text content nodes
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key && i18n.exists(key)) {
        el.textContent = i18n.t(key);
      }
    });

    // HTML content nodes (controlled inline markup like <strong>, <code>, <a>)
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      if (key && i18n.exists(key)) {
        el.innerHTML = i18n.t(key);
      }
    });

    // Attributes: format "attr1:key1,attr2:key2"
    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      const spec = el.getAttribute("data-i18n-attr");
      if (!spec) return;
      spec.split(",").forEach((pair) => {
        const idx = pair.indexOf(":");
        if (idx === -1) return;
        const attr = pair.slice(0, idx).trim();
        const key = pair.slice(idx + 1).trim();
        if (attr && key && i18n.exists(key)) {
          el.setAttribute(attr, i18n.t(key));
        }
      });
    });

    // Re-sync active interactive showcase captions (e.g. Aria2Flow tabs)
    document.querySelectorAll("[data-showcase]").forEach((root) => {
      const active = root.querySelector('[data-slide-btn][aria-selected="true"]');
      if (!active) return;
      const titleEl = root.querySelector("[data-showcase-title]");
      const descEl = root.querySelector("[data-showcase-desc]");
      if (titleEl && active.dataset.title) titleEl.textContent = active.dataset.title;
      if (descEl && active.dataset.desc) descEl.textContent = active.dataset.desc;
    });

    // Update all mounted language & product switchers + localized internal links
    updateSwitchers(meta.code);
    updateAppSwitchers(meta.code);
    updateLocalizedLinks(meta.code);

    window.dispatchEvent(
      new CustomEvent("fw:langchange", { detail: { lang: meta.code } })
    );
  }

  function updateLocalizedLinks(activeCode) {
    const isZh = activeCode === "zh-CN" || activeCode === "zh-TW";
    document.querySelectorAll("a[data-en-href][data-zh-href]").forEach((link) => {
      const target = isZh ? link.dataset.zhHref : link.dataset.enHref;
      if (target) link.setAttribute("href", target);
    });
  }

  function updateAppSwitchers(activeCode) {
    const isZh = activeCode === "zh-CN" || activeCode === "zh-TW";
    document.querySelectorAll("[data-app-switcher]").forEach((host) => {
      host.querySelectorAll(".fw-app-switch__item").forEach((link) => {
        const prod = PRODUCTS.find((p) => p.id === link.dataset.appId);
        if (!prod) return;
        link.setAttribute("href", isZh ? prod.hrefZh : prod.href);
      });
      const allLink = host.querySelector(".fw-app-switch__all");
      if (allLink) allLink.setAttribute("href", isZh ? "/zh/" : "/");
    });
  }

  function closeAllMenus(exceptMenu) {
    document
      .querySelectorAll(".fw-lang__menu:not([hidden]), .fw-app-switch__menu:not([hidden])")
      .forEach((m) => {
        if (m === exceptMenu) return;
        m.hidden = true;
        const b = m.parentElement && m.parentElement.querySelector('button[aria-expanded="true"]');
        if (b) b.setAttribute("aria-expanded", "false");
      });
  }

  function mountAppSwitchers(initialCode) {
    const isZh = initialCode === "zh-CN" || initialCode === "zh-TW";
    const i18n = window.i18next;
    let uid = 0;
    document.querySelectorAll("[data-app-switcher]").forEach((host) => {
      if (host.dataset.mounted === "true") return;
      const currentId = host.getAttribute("data-app-switcher") || "";
      const current = PRODUCTS.find((p) => p.id === currentId);
      if (!current) return;

      host.dataset.mounted = "true";
      host.classList.add("fw-app-switch");
      if (host.dataset.appTheme === "light" || isLightTheme(host)) {
        host.classList.add("fw-app-switch--light");
      }

      uid += 1;
      const btnId = `fw-app-btn-${uid}`;
      const menuId = `fw-app-menu-${uid}`;
      const badgeKey = host.dataset.appBadgeKey || "";
      const badgeText = host.dataset.appBadge || "";
      const badgeHtml = badgeKey
        ? `<span class="brand-badge" data-i18n="${badgeKey}">${badgeText}</span>`
        : badgeText
          ? `<span class="brand-badge">${badgeText}</span>`
          : "";

      const t = (key, fb) => (i18n && i18n.isInitialized && i18n.exists(key) ? i18n.t(key) : fb);

      host.innerHTML = `
        <button id="${btnId}" class="fw-app-switch__btn" type="button"
          aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}">
          <img src="${current.icon}" alt="" width="20" height="20">
          <span data-i18n="${current.nameKey}">${t(current.nameKey, current.fallbackName)}</span>
          ${badgeHtml}
          <svg class="fw-app-switch__chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5"/>
          </svg>
        </button>
        <div id="${menuId}" class="fw-app-switch__menu" role="menu" aria-labelledby="${btnId}" hidden>
          ${PRODUCTS.map(
            (p) => `
            <a class="fw-app-switch__item" role="menuitem" data-app-id="${p.id}"
              href="${isZh ? p.hrefZh : p.href}"
              ${p.id === currentId ? 'aria-current="page"' : ""}>
              <img src="${p.icon}" alt="" width="28" height="28">
              <span class="fw-app-switch__info">
                <span class="fw-app-switch__name" data-i18n="${p.nameKey}">${t(p.nameKey, p.fallbackName)}</span>
                <span class="fw-app-switch__desc" data-i18n="${p.descKey}">${t(p.descKey, p.fallbackDesc)}</span>
              </span>
              <span class="fw-app-switch__check" aria-hidden="true">${p.id === currentId ? "✓" : ""}</span>
            </a>`
          ).join("")}
          <hr class="fw-app-switch__sep" aria-hidden="true">
          <a class="fw-app-switch__all" role="menuitem" href="/">
            <span data-i18n="common.allApps">${t("common.allApps", "All Apps")}</span>
            <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      `;

      const btn = host.querySelector(".fw-app-switch__btn");
      const menu = host.querySelector(".fw-app-switch__menu");
      const items = [...menu.querySelectorAll('[role="menuitem"]')];

      function openMenu(focusFirst) {
        closeAllMenus(menu);
        menu.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        if (focusFirst && items[0]) items[0].focus();
      }

      function closeMenu(restoreFocus) {
        if (menu.hidden) return;
        menu.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        if (restoreFocus) btn.focus();
      }

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (menu.hidden) openMenu(false);
        else closeMenu(false);
      });

      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          openMenu(true);
        }
      });

      menu.addEventListener("keydown", (e) => {
        const idx = items.indexOf(document.activeElement);
        if (e.key === "Escape") {
          e.preventDefault();
          closeMenu(true);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(idx + 1) % items.length].focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus();
        } else if (e.key === "Home") {
          e.preventDefault();
          items[0].focus();
        } else if (e.key === "End") {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (e.key === "Tab") {
          closeMenu(false);
        }
      });

      document.addEventListener("click", (e) => {
        if (!host.contains(e.target)) closeMenu(false);
      });
    });
  }

  function updateSwitchers(activeCode) {
    const meta = langMeta(activeCode);
    document.querySelectorAll("[data-lang-switcher]").forEach((host) => {
      const label = host.querySelector("[data-lang-current]");
      if (label) label.textContent = meta.short;
      host.querySelectorAll(".fw-lang__item").forEach((item) => {
        item.setAttribute(
          "aria-checked",
          String(item.dataset.langCode === meta.code)
        );
      });
    });
  }

  function isLightTheme(host) {
    if (host.dataset.langTheme === "light") return true;
    const cs = document.querySelector('meta[name="color-scheme"]');
    return !!(cs && cs.getAttribute("content") === "light");
  }

  function mountSwitchers(initialCode) {
    const meta = langMeta(initialCode);
    let uid = 0;
    document.querySelectorAll("[data-lang-switcher]").forEach((host) => {
      if (host.dataset.mounted === "true") return;
      host.dataset.mounted = "true";
      host.classList.add("fw-lang");
      if (isLightTheme(host)) host.classList.add("fw-lang--light");

      uid += 1;
      const btnId = `fw-lang-btn-${uid}`;
      const menuId = `fw-lang-menu-${uid}`;

      host.innerHTML = `
        <button id="${btnId}" class="fw-lang__btn" type="button"
          aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}"
          aria-label="Language">
          <svg class="fw-lang__globe" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true">
            <circle cx="8" cy="8" r="6.25"/>
            <path d="M1.9 8h12.2M8 1.75c1.8 1.85 2.7 4 2.7 6.25s-.9 4.4-2.7 6.25M8 1.75C6.2 3.6 5.3 5.75 5.3 8s.9 4.4 2.7 6.25"/>
          </svg>
          <span data-lang-current>${meta.short}</span>
          <svg class="fw-lang__chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5"/>
          </svg>
        </button>
        <div id="${menuId}" class="fw-lang__menu" role="menu" aria-labelledby="${btnId}" hidden>
          ${LANGUAGES.map(
            (l) => `
            <button class="fw-lang__item" type="button" role="menuitemradio"
              aria-checked="${String(l.code === meta.code)}"
              data-lang-code="${l.code}" lang="${l.htmlLang}">
              <span>${l.label}</span>
              <span class="fw-lang__code" aria-hidden="true">${l.code}</span>
            </button>`
          ).join("")}
        </div>
      `;

      const btn = host.querySelector(".fw-lang__btn");
      const menu = host.querySelector(".fw-lang__menu");
      const items = [...menu.querySelectorAll(".fw-lang__item")];

      function openMenu(focusFirst) {
        closeAllMenus(menu);
        menu.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        if (focusFirst) {
          const checked = items.find((i) => i.getAttribute("aria-checked") === "true") || items[0];
          if (checked) checked.focus();
        }
      }

      function closeMenu(restoreFocus) {
        if (menu.hidden) return;
        menu.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        if (restoreFocus) btn.focus();
      }

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (menu.hidden) openMenu(false);
        else closeMenu(false);
      });

      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          openMenu(true);
        }
      });

      menu.addEventListener("keydown", (e) => {
        const idx = items.indexOf(document.activeElement);
        if (e.key === "Escape") {
          e.preventDefault();
          closeMenu(true);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(idx + 1) % items.length].focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus();
        } else if (e.key === "Home") {
          e.preventDefault();
          items[0].focus();
        } else if (e.key === "End") {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (e.key === "Tab") {
          closeMenu(false);
        }
      });

      items.forEach((item) => {
        item.addEventListener("click", async () => {
          const code = item.dataset.langCode;
          closeMenu(false);
          await setLanguage(code, true);
        });
      });

      document.addEventListener("click", (e) => {
        if (!host.contains(e.target)) closeMenu(false);
      });
    });
  }

  async function setLanguage(code, persist) {
    const lang = normalizeLang(code);
    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Ignore private browsing storage restriction
      }
      // Clean ?lang= if present without reloading
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", lang);
          window.history.replaceState({}, "", url.toString());
        }
      } catch {
        // Ignore
      }
      // Sync VeilDesk static mockup locale between /veildesk/ and /veildesk/zh
      try {
        const p = window.location.pathname;
        if (!p.endsWith(".html")) {
          const isZh = lang === "zh-CN" || lang === "zh-TW";
          if (isZh && (p === "/veildesk" || p === "/veildesk/")) {
            window.location.assign("/veildesk/zh" + window.location.hash);
            return lang;
          }
          if (!isZh && (p === "/veildesk/zh" || p === "/veildesk/zh/")) {
            window.location.assign("/veildesk/" + window.location.hash);
            return lang;
          }
        }
      } catch {
        // Ignore
      }
    }

    if (window.i18next && window.i18next.isInitialized) {
      await Promise.all([fetchLocale("en"), fetchLocale(lang)]);
      await window.i18next.changeLanguage(lang);
      applyTranslations(lang);
    }
    return lang;
  }

  function detectInitialLanguage() {
    // 1. Explicit URL ?lang= query param (persist so cross-page navigation keeps it)
    try {
      const qsLang = new URLSearchParams(window.location.search).get("lang");
      if (qsLang) {
        const normalized = normalizeLang(qsLang);
        try { window.localStorage.setItem(STORAGE_KEY, normalized); } catch {}
        return normalized;
      }
    } catch {
      // Ignore
    }

    // 2. Saved user preference in localStorage
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) return normalizeLang(saved);
    } catch {
      // Ignore
    }

    // 3. Explicit legacy /zh/ path hint when visitor has no saved preference
    const pageDefault =
      document.documentElement.dataset.i18nDefaultLang || "";
    if (pageDefault) return normalizeLang(pageDefault);

    // 4. Browser language via i18next-browser-languagedetector / navigator.languages
    const navList =
      (Array.isArray(navigator.languages) && navigator.languages.length
        ? navigator.languages
        : [navigator.language || navigator.userLanguage || "en"]);
    for (const candidate of navList) {
      const s = String(candidate || "").toLowerCase();
      if (!s) continue;
      if (s.startsWith("zh") || s.startsWith("ja") || s.startsWith("ko") || s.startsWith("de") || s.startsWith("fr") || s.startsWith("es") || s.startsWith("en")) {
        return normalizeLang(s);
      }
    }
    return "en";
  }

  async function boot() {
    if (!window.i18next) {
      console.warn("[fw-i18n] i18next not loaded");
      return;
    }

    const detector = window.i18nextBrowserLanguageDetector;
    const initialLang = detectInitialLanguage();

    // Mount switchers immediately so UI is responsive even before JSON finishes
    mountSwitchers(initialLang);
    mountAppSwitchers(initialLang);

    // Configure i18next with official i18next-browser-languagedetector
    if (detector) {
      window.i18next.use(detector);
    }

    await window.i18next.init({
      lng: initialLang,
      fallbackLng: "en",
      supportedLngs: SUPPORTED_CODES,
      load: "currentOnly",
      detection: {
        order: ["querystring", "localStorage", "navigator"],
        lookupQuerystring: "lang",
        lookupLocalStorage: STORAGE_KEY,
        caches: [],
      },
      resources: {},
      interpolation: { escapeValue: false },
    });

    // Fetch English fallback + detected locale in parallel
    await Promise.all([fetchLocale("en"), fetchLocale(initialLang)]);
    await window.i18next.changeLanguage(initialLang);
    applyTranslations(initialLang);
  }

  // Expose public API for MuxBench bridge & custom scripts
  window.FresnelI18n = {
    LANGUAGES,
    STORAGE_KEY,
    normalizeLang,
    detectInitialLanguage,
    setLanguage,
    fetchLocale,
    mountSwitchers,
    mountAppSwitchers,
    updateSwitchers,
    getLanguage: () =>
      (window.i18next && window.i18next.language) || detectInitialLanguage(),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
