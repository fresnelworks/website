/* MuxBench Subpages — Zero-Dependency Interactive Engine
 * 1. Accessible copy-to-clipboard (command="--copy" / commandfor with CommandEvent fallback + role="status" tip)
 * 2. Native <dialog> screenshot lightbox
 * 3. Live 120 Hz FOC Oscilloscope & C-Struct Hex Inspector (Canvas 2D, DPR-aware)
 * 4. Bilingual subpage route switching (/muxbench/... <-> /muxbench/zh/...) on explicit language pick
 */
(function () {
  "use strict";

  const IS_ZH = /^zh/i.test(document.documentElement.lang || "");

  /* ------------------------------------------------------------------------
   * 1. Accessible Copy Button (command="--copy" + commandfor + fallback)
   * ------------------------------------------------------------------------ */
  const copyTimers = new WeakMap();
  const copyToggles = new WeakMap();

  async function runCopy(targetEl, triggerBtn) {
    if (!targetEl || !triggerBtn) return;
    const text = (targetEl.textContent || "").trim();
    const wrap = triggerBtn.closest(".mb-copy-wrap");
    const tip = wrap ? wrap.querySelector(".mb-copy__tip") : null;
    const okLabel = triggerBtn.dataset.copiedLabel || (IS_ZH ? "已复制" : "Copied");
    const errLabel = triggerBtn.dataset.copyErrLabel || (IS_ZH ? "复制失败" : "Copy failed");

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch {
        ok = false;
      }
    }

    if (tip) {
      const prevTimer = copyTimers.get(tip);
      if (prevTimer) clearTimeout(prevTimer);
      const toggle = !copyToggles.get(tip);
      copyToggles.set(tip, toggle);
      tip.textContent = (ok ? okLabel : errLabel) + (toggle ? "\u00A0" : "");
      tip.classList.toggle("is-err", !ok);
      tip.classList.add("is-shown");
      const t = setTimeout(() => {
        tip.classList.remove("is-shown");
      }, 1700);
      copyTimers.set(tip, t);
    }
  }

  function initCopyButtons() {
    const buttons = document.querySelectorAll('button[command="--copy"][commandfor]');
    const boundTargets = new WeakSet();

    buttons.forEach((btn) => {
      const targetId = btn.getAttribute("commandfor");
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target) return;

      if ("CommandEvent" in window) {
        if (!boundTargets.has(target)) {
          boundTargets.add(target);
          target.addEventListener("command", (e) => {
            if (e.command !== "--copy") return;
            runCopy(target, e.source || btn);
          });
        }
      } else {
        btn.addEventListener("click", () => {
          runCopy(target, btn);
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
   * 2. Native <dialog> Screenshot Lightbox
   * ------------------------------------------------------------------------ */
  function initLightbox() {
    const triggers = document.querySelectorAll("[data-lightbox-src]");
    if (!triggers.length) return;

    const dialog = document.createElement("dialog");
    dialog.className = "mb-lightbox";
    dialog.setAttribute("aria-label", IS_ZH ? "全屏截图预览" : "Screenshot preview");
    dialog.innerHTML = `
      <div class="mb-lightbox__frame">
        <div class="mb-lightbox__bar">
          <span class="mb-lightbox__title" data-lb-title></span>
          <button type="button" class="mb-lightbox__close" data-lb-close>${IS_ZH ? "关闭 (Esc)" : "Close (Esc)"}</button>
        </div>
        <img class="mb-lightbox__img" data-lb-img alt="">
      </div>
    `;
    document.body.appendChild(dialog);

    const imgEl = dialog.querySelector("[data-lb-img]");
    const titleEl = dialog.querySelector("[data-lb-title]");
    const closeBtn = dialog.querySelector("[data-lb-close]");

    closeBtn.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });

    triggers.forEach((btn) => {
      btn.addEventListener("click", () => {
        const src = btn.getAttribute("data-lightbox-src");
        const alt = btn.getAttribute("data-lightbox-alt") || "";
        if (!src) return;
        imgEl.src = src;
        imgEl.alt = alt;
        titleEl.textContent = alt;
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
   * 3. Live 120 Hz FOC Oscilloscope & C-Struct Hex Inspector
   * ------------------------------------------------------------------------ */
  function crc16ccitt(bytes) {
    let crc = 0xffff;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (let b = 0; b < 8; b++) {
        crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
      }
    }
    return crc;
  }

  function generateFocData() {
    const dt = 1 / 120;
    const count = 360;
    const t = new Float64Array(count);
    const rpm = new Float64Array(count);
    const iq = new Float64Array(count);
    const vbus = new Float64Array(count);

    for (let i = 0; i < count; i++) {
      const sec = i * dt;
      t[i] = sec;
      if (sec >= 1) {
        const f = sec - 1;
        rpm[i] = 2400 - 600 * Math.exp(-f * 5.2) * Math.cos(f * 14.5) + Math.sin(sec * 37.7) * 9.5;
        iq[i] = 1120 + 780 * Math.exp(-f * 4.8) * Math.sin(f * 11.2 + 0.4) + Math.sin(sec * 75.4) * 28;
        vbus[i] = 24.1 - 0.52 * Math.exp(-f * 4.2) + Math.sin(sec * 18.8) * 0.04;
      } else {
        rpm[i] = 1800 + Math.sin(sec * 37.7) * 7.5;
        iq[i] = 780 + Math.sin(sec * 75.4) * 22;
        vbus[i] = 24.15 + Math.sin(sec * 18.8) * 0.03;
      }
    }

    const sampleIndices = [114, 120, 126, 134, 148, 180];
    const frames = sampleIndices.map((idx, n) => {
      const rVal = Math.round(rpm[idx]);
      const qVal = Math.round(iq[idx]);
      const vVal = Math.round(vbus[idx] * 10);
      const qU16 = qVal < 0 ? 0x10000 + qVal : qVal;
      const body = [
        0xaa,
        0x55,
        7,
        rVal & 0xff,
        (rVal >> 8) & 0xff,
        qU16 & 0xff,
        (qU16 >> 8) & 0xff,
        vVal & 0xff,
        (vVal >> 8) & 0xff,
        0,
      ];
      const crc = crc16ccitt(body);
      const full = [...body, crc & 0xff, (crc >> 8) & 0xff];
      const hex = full.map((x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" ");
      return {
        id: 4000 + n * 6,
        t: t[idx],
        rpm: rVal,
        iq: qVal,
        vbus: (vVal / 10).toFixed(1),
        crcHex: "0x" + crc.toString(16).toUpperCase().padStart(4, "0"),
        hex,
      };
    });

    return { t, rpm, iq, vbus, frames, duration: (count - 1) * dt };
  }

  function initFocScope() {
    const root = document.querySelector("[data-foc-scope]");
    if (!root) return;

    const canvas = root.querySelector("[data-scope-canvas]");
    const readoutEl = root.querySelector("[data-scope-readout]");
    const frameListEl = root.querySelector("[data-scope-frames]");
    const crcEl = root.querySelector("[data-struct-crc]");
    const rpmEl = root.querySelector("[data-struct-rpm]");
    const iqEl = root.querySelector("[data-struct-iq]");
    const vbusEl = root.querySelector("[data-struct-vbus]");
    if (!canvas || !frameListEl) return;

    const data = generateFocData();
    const state = {
      viewStart: 0.72,
      viewSpan: 1.15,
      cursorA: 1.0,
      cursorB: 1.2166667,
      nextCursor: "A",
      selectedFrame: 1,
      visible: { rpm: true, iq: true, vbus: true },
      dragging: false,
      dragStartX: 0,
      dragStartView: 0,
    };

    const channels = [
      { key: "rpm", arr: data.rpm, min: 1550, max: 2750, color: "#39bce3" },
      { key: "iq", arr: data.iq, min: 550, max: 2050, color: "#f07c24" },
      { key: "vbus", arr: data.vbus, min: 23.2, max: 24.6, color: "#2ec27e" },
    ];

    function clampView() {
      state.viewSpan = Math.max(0.28, Math.min(data.duration, state.viewSpan));
      state.viewStart = Math.max(0, Math.min(data.duration - state.viewSpan, state.viewStart));
    }

    function updateReadout() {
      if (!readoutEl) return;
      const dtMs = Math.abs(state.cursorB - state.cursorA) * 1000;
      const hz = dtMs > 0.01 ? (1000 / dtMs).toFixed(1) : "—";
      readoutEl.textContent = `A=${state.cursorA.toFixed(3)}s · B=${state.cursorB.toFixed(3)}s · Δt=${dtMs.toFixed(1)} ms (${hz} Hz)`;
    }

    function updateStructInspector() {
      const f = data.frames[state.selectedFrame];
      if (!f) return;
      if (crcEl) crcEl.textContent = `CRC-16/CCITT ${f.crcHex}`;
      if (rpmEl) rpmEl.textContent = `${f.rpm} RPM`;
      if (iqEl) iqEl.textContent = `${f.iq} mA`;
      if (vbusEl) vbusEl.textContent = `${f.vbus} V`;
      frameListEl.querySelectorAll(".mb-frame-row").forEach((btn, idx) => {
        btn.setAttribute("aria-selected", String(idx === state.selectedFrame));
      });
    }

    function renderFrames() {
      frameListEl.innerHTML = data.frames
        .map(
          (f, idx) => `
          <button type="button" class="mb-frame-row" data-frame-idx="${idx}" aria-selected="${idx === state.selectedFrame}">
            <span class="mb-frame-row__id">#${f.id} · ${f.t.toFixed(3)}s</span>
            <span class="mb-frame-row__hex">${f.hex}</span>
            <span class="mb-frame-row__ok">CRC OK</span>
          </button>`
        )
        .join("");

      frameListEl.querySelectorAll("[data-frame-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.frameIdx);
          state.selectedFrame = idx;
          const ft = data.frames[idx].t;
          if (ft < state.viewStart + 0.05 || ft > state.viewStart + state.viewSpan - 0.05) {
            state.viewStart = ft - state.viewSpan * 0.4;
            clampView();
          }
          updateStructInspector();
          draw();
        });
      });
    }

    function draw() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = rect.width;
      const H = rect.height;
      const padL = 10;
      const padR = 10;
      const padT = 18;
      const padB = 24;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      ctx.fillStyle = "#030405";
      ctx.fillRect(0, 0, W, H);

      const t0 = state.viewStart;
      const t1 = state.viewStart + state.viewSpan;
      const xOf = (sec) => padL + ((sec - t0) / (t1 - t0)) * plotW;

      // Subtle instrument graticule
      ctx.strokeStyle = "rgba(245, 246, 248, 0.055)";
      ctx.lineWidth = 1;
      for (let gy = 0; gy <= 4; gy++) {
        const y = Math.round(padT + (plotH * gy) / 4) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
      }

      const stepSec = state.viewSpan <= 0.6 ? 0.1 : state.viewSpan <= 1.5 ? 0.2 : 0.5;
      const firstTick = Math.ceil(t0 / stepSec) * stepSec;
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      for (let tick = firstTick; tick <= t1 + 0.0001; tick += stepSec) {
        const x = Math.round(xOf(tick)) + 0.5;
        ctx.strokeStyle = "rgba(245, 246, 248, 0.055)";
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
        ctx.fillStyle = "#68707f";
        ctx.fillText(tick.toFixed(2) + "s", x, H - 7);
      }

      // Selected frame highlight marker
      const selFrame = data.frames[state.selectedFrame];
      if (selFrame && selFrame.t >= t0 && selFrame.t <= t1) {
        const fx = xOf(selFrame.t);
        ctx.fillStyle = "rgba(240, 124, 36, 0.11)";
        ctx.fillRect(fx - 4, padT, 8, plotH);
      }

      // Draw traces
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      channels.forEach((ch) => {
        if (!state.visible[ch.key]) return;
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < data.t.length; i++) {
          const sec = data.t[i];
          if (sec < t0 - 0.02 || sec > t1 + 0.02) continue;
          const x = xOf(sec);
          const norm = (ch.arr[i] - ch.min) / (ch.max - ch.min);
          const y = padT + plotH - Math.max(0.02, Math.min(0.98, norm)) * plotH;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      });

      // Cursors A (Amber) & B (Cyan)
      const drawCursor = (sec, label, color) => {
        if (sec < t0 || sec > t1) return;
        const x = Math.round(xOf(sec)) + 0.5;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, padT);
        ctx.lineTo(x, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.fillRect(x - 8, 2, 16, 14);
        ctx.fillStyle = "#050607";
        ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = "center";
        ctx.fillText(label, x, 12.5);
        ctx.restore();
      };

      drawCursor(state.cursorA, "A", "#f07c24");
      drawCursor(state.cursorB, "B", "#39bce3");
    }

    // Channel buttons
    root.querySelectorAll("[data-ch-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.chToggle;
        state.visible[key] = !state.visible[key];
        btn.setAttribute("aria-pressed", String(state.visible[key]));
        draw();
      });
    });

    // Zoom & reset buttons
    const zoomIn = root.querySelector("[data-scope-zoom='in']");
    const zoomOut = root.querySelector("[data-scope-zoom='out']");
    const zoomReset = root.querySelector("[data-scope-zoom='reset']");

    if (zoomIn) {
      zoomIn.addEventListener("click", () => {
        const center = state.viewStart + state.viewSpan / 2;
        state.viewSpan *= 0.72;
        state.viewStart = center - state.viewSpan / 2;
        clampView();
        draw();
      });
    }
    if (zoomOut) {
      zoomOut.addEventListener("click", () => {
        const center = state.viewStart + state.viewSpan / 2;
        state.viewSpan *= 1.38;
        state.viewStart = center - state.viewSpan / 2;
        clampView();
        draw();
      });
    }
    if (zoomReset) {
      zoomReset.addEventListener("click", () => {
        state.viewStart = 0.72;
        state.viewSpan = 1.15;
        state.cursorA = 1.0;
        state.cursorB = 1.2166667;
        state.selectedFrame = 1;
        clampView();
        updateReadout();
        updateStructInspector();
        draw();
      });
    }

    // Pointer pan & Shift+Click cursor placement
    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const relX = Math.max(0, Math.min(1, (e.clientX - rect.left - 10) / Math.max(1, rect.width - 20)));
      if (e.shiftKey) {
        const clickedT = state.viewStart + relX * state.viewSpan;
        if (state.nextCursor === "A") {
          state.cursorA = clickedT;
          state.nextCursor = "B";
        } else {
          state.cursorB = clickedT;
          state.nextCursor = "A";
        }
        updateReadout();
        draw();
        return;
      }
      state.dragging = true;
      state.dragStartX = e.clientX;
      state.dragStartView = state.viewStart;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!state.dragging) return;
      const rect = canvas.getBoundingClientRect();
      const dx = e.clientX - state.dragStartX;
      const dtDrag = -(dx / Math.max(1, rect.width - 20)) * state.viewSpan;
      state.viewStart = state.dragStartView + dtDrag;
      clampView();
      draw();
    });

    const endDrag = () => {
      state.dragging = false;
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    renderFrames();
    updateReadout();
    updateStructInspector();
    draw();

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => draw());
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", draw);
    }
  }

  /* ------------------------------------------------------------------------
   * 4. Bilingual Subpage Route Switcher on Explicit User Selection
   * ------------------------------------------------------------------------ */
  function initLangRouteSwitch() {
    let userPickedLang = false;

    document.addEventListener(
      "click",
      (e) => {
        if (e.target.closest(".fw-lang__item")) {
          userPickedLang = true;
        }
      },
      true
    );

    window.addEventListener("fw:langchange", (e) => {
      if (!userPickedLang) return;
      userPickedLang = false;

      const lang = e.detail && e.detail.lang;
      if (!lang) return;
      const path = window.location.pathname;
      if (!path.startsWith("/muxbench/") || path.endsWith(".html")) return;

      const isZh = lang === "zh-CN" || lang === "zh-TW";
      const onZh = path === "/muxbench/zh" || path.startsWith("/muxbench/zh/");

      if (isZh && !onZh) {
        const dest = path.replace(/^\/muxbench\//, "/muxbench/zh/");
        window.location.assign(dest + window.location.hash);
      } else if (!isZh && onZh) {
        const dest = path.replace(/^\/muxbench\/zh\//, "/muxbench/");
        window.location.assign(dest + window.location.hash);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCopyButtons();
    initLightbox();
    initFocScope();
    initLangRouteSwitch();
  });
})();
