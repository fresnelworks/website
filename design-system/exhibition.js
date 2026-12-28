/**
 * Fresnel Optics v2 Exhibition Controller
 * Powers real-time 4-product Website + Native macOS App live switching,
 * real screenshot toggles, live 60fps MuxBench oscilloscope, VeilDesk redaction folio,
 * Aria2Flow transfer deck, dynamic contrast-safe color plates, and live DESIGN.md viewer.
 */
(function () {
  "use strict";

  const PRODUCTS = {
    studio: {
      url: "fresnelworks.com",
      appTitle: "FresnelWorks — Instruments",
      specPath: "design-system/fresnelworks/DESIGN.md",
      eyebrowEn: "FRESNELWORKS · MONOCHROME STUDIO",
      eyebrowZh: "菲涅尔工坊 · 纯净建筑单色",
      titleEn: "Optical instruments for macOS.",
      titleZh: "以光学秩序，造原生器物。",
      metaEn: "Pure White #FFFFFF · Cool Concrete #F4F4F6 · Obsidian #09090B · Achromatic Gallery Frame",
      metaZh: "纯净白 #FFFFFF · 冷混凝灰 #F4F4F6 · 极黑 #09090B · 纯粹无色相展厅框架",
      displaySpec: "Inter · 84px · 500 · -3.2px",
      sampleDisplayEn: "Less mass. Pure focus.",
      sampleDisplayZh: "削减冗余，只留锋芒。",
    },
    muxbench: {
      url: "fresnelworks.com/muxbench",
      appTitle: "MuxBench — ESP32-S3 FOC Motor",
      specPath: "design-system/muxbench/DESIGN.md",
      eyebrowEn: "MUXBENCH · DESIGN.MD",
      eyebrowZh: "汇测 MUXBENCH · DESIGN.MD",
      titleEn: "Telemetry aligned to the microsecond.",
      titleZh: "微秒级同步的硬件遥测台。",
      metaEn: "Obsidian #050607 · 4-Step Anodized Ladder · Pure White CTA · Signal Amber #F07C24",
      metaZh: "极黑阳极 #050607 · 四阶精工层 · 纯白主按钮 · 示波琥珀 #F07C24",
      displaySpec: "Inter · 76px · 500 · -2.8px",
      sampleDisplayEn: "Zero-copy 120 Hz Metal scope.",
      sampleDisplayZh: "120 Hz Metal 零拷贝示波器。",
    },
    veildesk: {
      url: "fresnelworks.com/veildesk",
      appTitle: "VeilDesk — Series B Data Room",
      specPath: "design-system/veildesk/DESIGN.md",
      eyebrowEn: "VEILDESK · DEEP NAVY · BLACK & WHITE · FROSTED GLASS",
      eyebrowZh: "隐案 VEILDESK · 深海蓝 × 极净黑白 × 光学毛玻璃",
      titleEn: "Silent redaction. <em>Zero</em> bytes out.",
      titleZh: "静默脱敏，<em>零字节</em>外泄。",
      metaEn: "Midnight Navy #070E1C · Pure White #FFFFFF · Obsidian #03060C · 28px Frosted Glass",
      metaZh: "深海午夜蓝 #070E1C · 极净纯白 #FFFFFF · 黑曜石 #03060C · 28px 光学毛玻璃",
      displaySpec: "Inter · 80px · 500 · -3.2px",
      sampleDisplayEn: "Zero network. Reversible redaction.",
      sampleDisplayZh: "深蓝静默密库，原位无损还原。",
    },
    aria2flow: {
      url: "fresnelworks.com/aria2flow",
      appTitle: "Aria2Flow — Home NAS",
      specPath: "design-system/aria2flow/DESIGN.md",
      eyebrowEn: "ARIA2FLOW · DESIGN.MD",
      eyebrowZh: "轻流 ARIA2FLOW · DESIGN.MD",
      titleEn: "Transfers that move like water.",
      titleZh: "轻若无物的原生传输体验。",
      metaEn: "Sunlit Silver #F5F6F8 · Borderless Porcelain #FFFFFF · Klein Gloss #1456E8 · 22px Squircle",
      metaZh: "日光浅银 #F5F6F8 · 无框瓷白 #FFFFFF · 群青光感 #1456E8 · 22px 超椭圆",
      displaySpec: "Plus Jakarta Sans · 78px · 600 · -2.8px",
      sampleDisplayEn: "Quiet speed in your menu bar.",
      sampleDisplayZh: "静默常驻菜单栏的原生速率。",
    },
  };

  const I18N = {
    en: {
      viewSpec: "DESIGN.md",
      copySpec: "Copy DESIGN.md",
      copied: "Copied",
      webCap: "Website Preview",
      appCap: "Native macOS App (FresnelKit)",
      actPalette: "Color Architecture",
      actType: "Typographic Scale",
      actComp: "Component System",
      actSpec: "Canonical Specification",
      rowActions: "Actions & Keycaps",
      rowControls: "Selection & Input",
      rowSignals: "Telemetry & Redaction",
      rowPricing: "Polarity Pricing Pair",
      btnPrimary: "Download macOS",
      btnSecondary: "Inspect Specs",
      btnGhost: "Cancel",
      btnDanger: "Shred Vault",
      close: "Close",
    },
    zh: {
      viewSpec: "DESIGN.md",
      copySpec: "复制 DESIGN.md",
      copied: "已复制",
      webCap: "官方网站实景预览",
      appCap: "原生 macOS App 实景（FresnelKit）",
      actPalette: "色阶与表面世界",
      actType: "字体比例阶梯",
      actComp: "自适应组件系统",
      actSpec: "完整 DESIGN.md 规范",
      rowActions: "按钮与键帽",
      rowControls: "切换、滑块与输入",
      rowSignals: "状态、遥测与涂黑",
      rowPricing: "明暗翻转定价卡",
      btnPrimary: "下载 macOS 版",
      btnSecondary: "查看规格",
      btnGhost: "取消",
      btnDanger: "粉碎密库",
      close: "关闭",
    },
  };

  let currentProduct = "studio";
  let currentLang = "zh";
  const specCache = new Map();

  function parseRgb(str) {
    const m = str.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return [0, 0, 0];
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  }

  function rgbToHex(str) {
    const [r, g, b] = parseRgb(str);
    return (
      "#" +
      [r, g, b]
        .map((n) => Math.round(n).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  }

  function idealInkFor(bgCss) {
    const [r, g, b] = parseRgb(bgCss).map((v) => v / 255);
    const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return lum > 0.34 ? "#111214" : "#F6F7F9";
  }

  async function loadSpec(productId) {
    if (specCache.has(productId)) return specCache.get(productId);
    try {
      const res = await fetch(`/design-system/specs/${productId}.md`);
      if (!res.ok) throw new Error(String(res.status));
      const txt = await res.text();
      specCache.set(productId, txt);
      return txt;
    } catch {
      return `# ${productId.toUpperCase()} DESIGN.md\n`;
    }
  }

  async function renderProductState() {
    const meta = PRODUCTS[currentProduct] || PRODUCTS.studio;
    const isZh = currentLang === "zh";

    const setHtml = (id, html) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    };
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setText("ex-eyebrow", isZh ? meta.eyebrowZh : meta.eyebrowEn);
    setHtml("ex-hero-title", isZh ? meta.titleZh : meta.titleEn);
    setText("ex-hero-meta", isZh ? meta.metaZh : meta.metaEn);
    setText("ex-web-addr", meta.url);
    setText("ex-app-title", meta.appTitle);
    setText("ex-type-spec-display", meta.displaySpec);
    setText("ex-type-sample-display", isZh ? meta.sampleDisplayZh : meta.sampleDisplayEn);
    setText("ex-spec-filepath", meta.specPath);

    // Toggle product-specific Website + macOS App live preview panels
    document.querySelectorAll("[data-preview-for]").forEach((panel) => {
      panel.hidden = panel.dataset.previewFor !== currentProduct;
    });

    // Update topbar product pills
    document.querySelectorAll("[data-product-switch]").forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.productSwitch === currentProduct));
    });

    // Update polarity toggle label
    const theme = document.documentElement.dataset.theme || "light";
    const themeBtn = document.getElementById("ex-theme-toggle");
    if (themeBtn) {
      themeBtn.textContent =
        theme === "dark" ? (isZh ? "浅色" : "Light") : isZh ? "深色" : "Dark";
    }

    // Recalculate color plate hexes + guaranteed readable ink overlay
    const rootStyle = getComputedStyle(document.documentElement);
    document.querySelectorAll("[data-plate-token]").forEach((col) => {
      const tok = col.dataset.plateToken;
      const computedBg = getComputedStyle(col).backgroundColor;
      const rawVal = rootStyle.getPropertyValue(tok).trim();
      col.style.setProperty("--sw-ink", idealInkFor(computedBg));
      const out = col.querySelector("[data-plate-hex]");
      if (out) {
        out.textContent = rawVal.startsWith("#") ? rawVal.toUpperCase() : rgbToHex(computedBg);
      }
    });

    // Resize MuxBench canvas when revealed
    if (currentProduct === "muxbench" && typeof window.__resizeMuxScope === "function") {
      requestAnimationFrame(() => window.__resizeMuxScope());
    }

    // Load live DESIGN.md into bottom monograph band + modal
    const specText = await loadSpec(currentProduct);
    setText("ex-spec-code", specText);
    setText("ex-dialog-code", specText);
    document.querySelectorAll("[data-copy-spec]").forEach((btn) => {
      btn.dataset.fwCopy = specText;
    });
  }

  function applyLang(lang) {
    currentLang = lang;
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    const dict = I18N[lang];
    document.querySelectorAll("[data-t]").forEach((el) => {
      const k = el.dataset.t;
      if (dict[k]) el.textContent = dict[k];
    });
    const langBtn = document.getElementById("ex-lang-toggle");
    if (langBtn) langBtn.textContent = lang === "zh" ? "EN" : "中文";
    renderProductState();
  }

  // Real-time MuxBench 2-channel phosphor scope inside the macOS App frame
  function initMuxScope() {
    const canvas = document.getElementById("mux-scope-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const slider = document.getElementById("mux-rpm-slider");
    const rpmOut = document.getElementById("mux-rpm-val");
    const iqOut = document.getElementById("mux-iq-val");
    const ackBtn = document.getElementById("mux-ack-btn");
    const ackOut = document.getElementById("mux-ack-out");

    let phase = 0;
    let boost = 0;
    let ackId = 14;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.__resizeMuxScope = resize;

    function draw() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const rpm = Number(slider ? slider.value : 1850);
        const freq = 0.02 + (rpm / 3600) * 0.036;
        const amp = h * 0.3 * (0.55 + (rpm / 3600) * 0.42 + boost * 0.24);

        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(245, 246, 248, 0.065)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += w / 6) {
          ctx.beginPath();
          ctx.moveTo(Math.round(x) + 0.5, 0);
          ctx.lineTo(Math.round(x) + 0.5, h);
          ctx.stroke();
        }
        for (let y = 0; y <= h; y += h / 4) {
          ctx.beginPath();
          ctx.moveTo(0, Math.round(y) + 0.5);
          ctx.lineTo(w, Math.round(y) + 0.5);
          ctx.stroke();
        }

        ctx.strokeStyle = "#39BCE3";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const t = x * freq + phase;
          const y = h * 0.5 - Math.sin(t) * amp * 0.85 - Math.sin(t * 3) * amp * 0.1;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = "#F07C24";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const t = x * freq * 0.65 + phase * 0.82 + 1.0;
          const y = h * 0.52 - Math.cos(t) * amp * 0.55 - boost * 15 * Math.exp(-x / 110);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        if (!reduceMotion) {
          phase += 0.045 + (rpm / 3600) * 0.035;
          boost *= 0.94;
        }
      }
      requestAnimationFrame(draw);
    }

    if (slider) {
      slider.addEventListener("input", () => {
        const rpm = Number(slider.value);
        if (rpmOut) rpmOut.textContent = `${rpm} RPM`;
        if (iqOut) iqOut.textContent = `${Math.round(230 + rpm * 0.295)} mA`;
      });
    }
    if (ackBtn) {
      ackBtn.addEventListener("click", () => {
        boost = 1.0;
        ackId += 1;
        if (ackOut) ackOut.textContent = `ACK #${ackId} · ${(0.27 + Math.random() * 0.09).toFixed(2)} ms`;
      });
    }

    window.addEventListener("resize", resize);
    resize();
    draw();
  }

  // Real MuxBench website screenshot tab switcher
  function initScreenshotTabs() {
    document.querySelectorAll("[data-shot-group]").forEach((group) => {
      const img = document.getElementById(group.dataset.shotTarget);
      if (!img) return;
      group.addEventListener("fw:change", (e) => {
        const activeBtn = group.querySelector(`[data-value="${e.detail.value}"]`);
        if (activeBtn && activeBtn.dataset.src) {
          img.src = activeBtn.dataset.src;
        }
      });
    });
  }

  // VeilDesk synchronized redaction mode across Contract + Financial Excel Matrix
  function initVeilControls() {
    document.querySelectorAll("[data-veil-mode-group]").forEach((group) => {
      group.addEventListener("fw:change", (e) => {
        const state = e.detail.value;
        document.querySelectorAll("[data-veil-sync] .fw-redact").forEach((el) => {
          el.dataset.state = state;
          el.textContent = state === "tokenized" ? el.dataset.token : el.dataset.original;
        });
        const revEl = document.getElementById("veil-xl-rev");
        const escEl = document.getElementById("veil-xl-escrow");
        if (revEl && escEl) {
          if (state === "revealed") {
            revEl.textContent = "$12,400,000";
            escEl.textContent = "$1,860,000";
            revEl.style.color = "var(--fw-status-ok)";
            escEl.style.color = "var(--fw-status-ok)";
          } else {
            revEl.textContent = "$5,353,080";
            escEl.textContent = "$802,962";
            revEl.style.color = "var(--fw-accent)";
            escEl.style.color = "var(--fw-accent)";
          }
        }
      });
    });
  }

  // Aria2Flow live transfer deck inside macOS App preview
  function initAriaTransfers() {
    const items = [
      { id: "ubuntu", p: 68, speed: 28.4, paused: false, done: false },
      { id: "blender", p: 41, speed: 15.2, paused: false, done: false },
      { id: "swift", p: 100, speed: 0, paused: false, done: true },
    ];
    const totalEl = document.getElementById("aria-app-total");

    function render() {
      let sum = 0;
      for (const it of items) {
        const row = document.querySelector(`[data-aria-item="${it.id}"]`);
        if (!row) continue;
        const fill = row.querySelector(".fw-track__fill");
        const track = row.querySelector(".fw-track");
        const rate = row.querySelector("[data-aria-rate]");
        const btn = row.querySelector("[data-aria-btn]");
        if (fill) fill.style.setProperty("--fw-progress", `${it.p.toFixed(1)}%`);
        if (it.done) {
          if (track) track.dataset.tone = "ok";
          if (rate) rate.textContent = "Completed";
        } else if (it.paused) {
          if (track) track.dataset.tone = "warn";
          if (rate) rate.textContent = "Paused";
          if (btn) btn.textContent = "▶";
        } else {
          if (track) track.dataset.tone = "accent";
          if (rate) rate.textContent = `${it.speed.toFixed(1)} MB/s`;
          if (btn) btn.textContent = "❚❚";
          sum += it.speed;
        }
      }
      if (totalEl) totalEl.textContent = sum.toFixed(1);
    }

    document.querySelectorAll("[data-aria-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = items.find((x) => x.id === btn.dataset.ariaBtn);
        if (!it || it.done) return;
        it.paused = !it.paused;
        render();
      });
    });

    render();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setInterval(() => {
        for (const it of items) {
          if (!it.done && !it.paused) {
            it.p = it.p >= 99 ? 20 : it.p + 0.4;
            it.speed = Math.max(9, it.speed + (Math.random() - 0.5) * 1.4);
          }
        }
        render();
      }, 950);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-product-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentProduct = btn.dataset.productSwitch;
        window.FresnelDS.setProduct(currentProduct, { syncDefaultTheme: true });
        renderProductState();
      });
    });

    const themeBtn = document.getElementById("ex-theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        window.FresnelDS.setTheme(next);
        renderProductState();
      });
    }

    const langBtn = document.getElementById("ex-lang-toggle");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        applyLang(currentLang === "zh" ? "en" : "zh");
      });
    }

    initMuxScope();
    initScreenshotTabs();
    initVeilControls();
    initAriaTransfers();

    const params = new URLSearchParams(window.location.search);
    const qProduct = params.get("product");
    const qTheme = params.get("theme");
    const qLang = params.get("lang");
    if (qProduct && PRODUCTS[qProduct]) {
      currentProduct = qProduct;
      window.FresnelDS.setProduct(qProduct, { syncDefaultTheme: !qTheme });
    }
    if (qTheme === "light" || qTheme === "dark") {
      window.FresnelDS.setTheme(qTheme);
    }
    applyLang(qLang === "en" ? "en" : "zh");
  });
})();
