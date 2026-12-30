---
version: "DESIGN.md 1.0"
name: Aria2Flow
brand: Aria2Flow (轻流)
domain: https://fresnelworks.com/aria2flow
description: "A sunlit, native-Mac porcelain system inspired by Apple Industrial Design and Things 3. Built on a calm cool-silver canvas (#f5f6f8) with crisp pure-white porcelain surfaces (#ffffff), hairline seams, whisper-light elevation shadows, and calibrated 8–20px nested radii. Solid full-pill buttons in Klein Ultramarine (#1456e8) and Obsidian Graphite (#151618) deliver effortless kinetic clarity with zero visual gloss or glare."

colors:
  primary: "#1456e8"
  primary-hover: "#0d45c7"
  on-primary: "#ffffff"
  primary-soft: "rgba(20, 86, 232, 0.09)"
  ink-cta: "#151618"
  ink-cta-hover: "#2a2d33"
  canvas: "#f5f6f8"
  canvas-sky: "#edf3fc"
  surface: "#ffffff"
  surface-muted: "#eceff4"
  surface-dark: "#0f1218"
  surface-dark-card: "#171c25"
  ink: "#121620"
  ink-secondary: "#545f73"
  ink-muted: "#7c879c"
  hairline: "rgba(18, 22, 32, 0.075)"
  hairline-strong: "rgba(18, 22, 32, 0.14)"
  tint-sky: "#dcebfd"
  tint-mint: "#dcf4ea"
  tint-amber: "#fcefd6"
  status-ok: "#12805b"
  status-warn: "#c27312"
  status-danger: "#d13040"

typography:
  display-xl:
    fontFamily: "Plus Jakarta Sans, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 78px
    fontWeight: 600
    lineHeight: 1.03
    letterSpacing: -2.8px
  display-lg:
    fontFamily: "Plus Jakarta Sans, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: -1.5px
  heading:
    fontFamily: "Plus Jakarta Sans, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.18
    letterSpacing: -0.7px
  title:
    fontFamily: "Plus Jakarta Sans, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.25px
  body:
    fontFamily: "Plus Jakarta Sans, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 15.5px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: -0.1px
  button:
    fontFamily: "Plus Jakarta Sans, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 14.5px
    fontWeight: 600
    lineHeight: 1.0
    letterSpacing: -0.15px
  rate:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.8px
  mono:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0

rounded:
  none: 0px
  xs: 4px
  sm: 8px
  md: 10px
  lg: 16px
  xl: 20px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 52px
  section: 112px

components:
  nav-bar:
    backgroundColor: "rgba(245, 246, 248, 0.82)"
    textColor: "{colors.ink}"
    height: 58px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 12px 22px
  button-obsidian:
    backgroundColor: "{colors.ink-cta}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 12px 22px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline-strong}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 11px 20px
  bento-card:
    backgroundColor: "{colors.surface}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.lg}"
    padding: 24px
    shadow: "0 1px 2px rgba(18,22,32,0.04), 0 6px 16px -10px rgba(18,22,32,0.08)"
  transfer-row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 14px 16px
  flow-track:
    backgroundColor: "{colors.surface-muted}"
    fillColor: "{colors.primary}"
    height: 6px
    rounded: "{rounded.pill}"
  sliding-pill:
    backgroundColor: "{colors.surface-muted}"
    activeSurface: "{colors.surface}"
    activeText: "{colors.primary}"
    rounded: "{rounded.pill}"
    padding: 4px
---

## Overview

Aria2Flow is a weightless, sunlit native macOS utility. Unlike MuxBench's sharp dark hardware chassis or VeilDesk's midnight frosted glass chamber, Aria2Flow lives in **cool glazed porcelain (`#f5f6f8` → `#ffffff`)**, calibrated nested curves (`8px`–`16px`–`20px`), and **crisp solid full-pill controls** in pure **Klein Ultramarine (`#1456e8`)** and **Obsidian Graphite (`#151618`)**.

Cards use whisper-light shadows paired with delicate `1px` hairlines (`rgba(18,22,32,0.075)`), allowing real macOS app screenshots, live transfer progress capsules, and tabular throughput numbers (`43.6 MB/s`) to breathe with zero glossy glare.

**Key Characteristics:**
- **Calibrated porcelain cards** (`#ffffff` on `#f5f6f8`, `16px` outer / `10px` inner radii, `1px` subtle hairline + light contact shadow).
- **Clean full-pill actions** (`9999px`) in flat Klein Ultramarine (`#1456e8`) with zero colored halo glow.
- **No blue radial blobs or grid lines**: Light comes from clean surface contrast and soft sky washes (`#edf3fc`) confined strictly inside media stages.
- **Kinetic transfer clarity**: Progress capsules, peer counts, and `MB/s` readouts ARE the interface.

## Colors

- **Klein Ultramarine (`#1456e8`)**: Primary CTA pills, active download progress bars, active segmented labels, aggregate download speed.
- **Obsidian Graphite (`#151618`)**: High-craft secondary pill CTAs (GitHub / Homebrew / Download).
- **Tidal Emerald (`#12805b`)**: Completed downloads and active BitTorrent seeding.
- **Pause Amber (`#c27312`)**: Waiting or paused queue items.

## Do's and Don'ts

### Do
- Keep primary buttons crisp and solid (`9999px`) in Klein Ultramarine with minimal contact shadow.
- Use `#ffffff` cards over `#f5f6f8` with delicate `1px` hairlines (`rgba(18,22,32,0.075)`), whisper-light shadows, and strictly nested corner radii (`20px` stage → `16px` card → `10px` inner rows → `8px` code wells).
- Showcase real native SwiftUI Full Mode and Minimal Mode windows cleanly inside generous media frames.

### Don't
- Never use oversized `24–28px` radii on small nested elements, colored button glow halos, or heavy floating drop shadows.
- Never scatter overlapping blue radial gradients, CSS grid lines, or decorative 40px icon-box grids across the page.
- Never square off buttons or progress tracks into sharp `2px` rectangles.
