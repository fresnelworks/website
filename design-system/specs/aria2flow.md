---
version: "DESIGN.md 1.0"
name: Aria2Flow
brand: Aria2Flow (轻流)
domain: https://fresnelworks.com/aria2flow
description: "A sunlit, native-Mac porcelain system inspired by Sketch, Apple Industrial Design, and Things 3. Built on a calm cool-silver canvas (#f5f6f8) with borderless pure-white bento surfaces (#ffffff) lifted by whisper-soft layered shadows and generous 20–28px continuous squircle radii. Glossy full-pill buttons in Klein Ultramarine (#1456e8) and Obsidian Graphite (#151618) deliver effortless kinetic clarity with zero visual friction."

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
  xs: 6px
  sm: 10px
  md: 14px
  lg: 22px
  xl: 28px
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
    padding: 13px 24px
    glossTop: "inset 0 1px 0 rgba(255,255,255,0.28)"
  button-obsidian:
    backgroundColor: "{colors.ink-cta}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 13px 24px
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.pill}"
    padding: 12px 22px
  bento-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 28px
    shadow: "0 1px 2px rgba(18,22,32,0.04), 0 16px 36px -18px rgba(18,22,32,0.10)"
  transfer-row:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 16px 18px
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

Aria2Flow is a weightless, sunlit native macOS utility. Unlike MuxBench's sharp dark hardware chassis or VeilDesk's literary linen folio, Aria2Flow lives in **cool glazed porcelain (`#f5f6f8` → `#ffffff`)**, generous continuous squircle curves (`22px`–`28px`), and **glossy tactile full-pill controls** in pure **Klein Ultramarine (`#1456e8`)** and **Obsidian Graphite (`#151618`)**.

Cards never carry hard grey outlines; they float effortlessly on whisper-quiet multi-layer shadows, allowing real macOS app screenshots, live transfer progress capsules, and tabular throughput numbers (`43.6 MB/s`) to breathe with zero visual friction.

**Key Characteristics:**
- **Borderless porcelain bento cards** (`#ffffff` on `#f5f6f8`, `22px`–`28px` squircle corners, layered ambient shadow).
- **Glossy full-pill actions** (`9999px`) in Klein Ultramarine (`#1456e8`) matching the real dual-wave app icon.
- **No blue radial blobs or grid lines**: Light comes from clean surface contrast and soft sky washes (`#edf3fc`) confined strictly inside media stages.
- **Kinetic transfer clarity**: Progress capsules, peer counts, and `MB/s` readouts ARE the interface.

## Colors

- **Klein Ultramarine (`#1456e8`)**: Primary CTA pills, active download progress bars, active segmented labels, aggregate download speed.
- **Obsidian Graphite (`#151618`)**: High-craft secondary pill CTAs (GitHub / Homebrew / Download).
- **Tidal Emerald (`#12805b`)**: Completed downloads and active BitTorrent seeding.
- **Pause Amber (`#c27312`)**: Waiting or paused queue items.

## Do's and Don'ts

### Do
- Keep primary buttons fully rounded (`9999px`) with a crisp `1px` inner top sheen and calibrated cobalt drop shadow.
- Use borderless `#ffffff` cards over `#f5f6f8` with soft multi-offset shadows.
- Showcase real native SwiftUI Full Mode and Minimal Mode windows cleanly inside generous media frames.

### Don't
- Never use harsh `1px` outer outlines on bento cards or stacked box-inside-box borders.
- Never scatter overlapping blue radial gradients or CSS grid lines across the page background.
- Never square off buttons or progress tracks into sharp `2px` rectangles.
