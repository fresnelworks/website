---
version: "DESIGN.md 1.0"
name: MuxBench
brand: MuxBench (汇测)
domain: https://fresnelworks.com/muxbench
description: "A pure obsidian hardware-telemetry instrument system engineered for embedded and robotics benches. Built on the deepest calibrated dark canvas (#050607) with a four-step machined anodized surface ladder (#0c0d10 through #1f2329), razor-fine #22262e hairlines, pure high-contrast white primary pills (#f5f6f8 on dark), and calibrated signal accents (Amber #f07c24, Scope Cyan #39bce3, Logic Emerald #2ec27e) strictly confined to waveforms, trigger cursors, and hardware status."

colors:
  primary: "#f5f6f8"
  primary-hover: "#dfe3ea"
  on-primary: "#050607"
  accent: "#f07c24"
  accent-hover: "#ff8f3a"
  accent-soft: "rgba(240, 124, 36, 0.14)"
  on-accent: "#050607"
  canvas: "#050607"
  surface-1: "#0c0d10"
  surface-2: "#121418"
  surface-3: "#181b21"
  surface-4: "#1f232b"
  well: "#030405"
  ink: "#f5f6f8"
  ink-secondary: "#9ba2b0"
  ink-muted: "#656c7a"
  hairline: "#22262e"
  hairline-strong: "#353b47"
  bevel-top: "rgba(255, 255, 255, 0.085)"
  trace-cyan: "#39bce3"
  trace-amber: "#f07c24"
  trace-green: "#2ec27e"
  trace-gold: "#eab338"
  status-ok: "#2ec27e"
  status-warn: "#eab338"
  status-danger: "#f0525e"

typography:
  display-xl:
    fontFamily: "Inter, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 76px
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: -2.8px
  display-lg:
    fontFamily: "Inter, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.08
    letterSpacing: -1.6px
  heading:
    fontFamily: "Inter, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: -0.7px
  title:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: -0.2px
  body:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: -0.1px
  button:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 13.5px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: -0.1px
  readout:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 26px
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: -0.8px
  mono:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0
  micro:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 10.5px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.7px

rounded:
  none: 0px
  xs: 3px
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 112px

components:
  nav-bar:
    backgroundColor: "rgba(5, 6, 7, 0.86)"
    textColor: "{colors.ink}"
    borderBottom: "1px solid {colors.hairline}"
    height: 52px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: 10px 18px
  button-trigger:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: 9px 16px
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    borderColor: "{colors.hairline-strong}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: 10px 16px
  instrument-module:
    backgroundColor: "{colors.surface-1}"
    borderColor: "{colors.hairline}"
    insetTopBevel: "{colors.bevel-top}"
    rounded: "{rounded.lg}"
    padding: 20px
  scope-well:
    backgroundColor: "{colors.well}"
    borderColor: "{colors.hairline}"
    rounded: "{rounded.md}"
    padding: 14px
  keycap:
    backgroundColor: "{colors.surface-2}"
    borderColor: "{colors.hairline-strong}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.micro}"
    rounded: "{rounded.xs}"
---

## Overview

MuxBench treats both its macOS application and website as an **anodized benchtop oscilloscope** — obsidian dark, zero glare, razor signal-to-noise ratio. Rather than floating neon glows or gradient SaaS templates, visual depth comes from a **calibrated four-step dark surface ladder** (`#050607` → `#0c0d10` → `#121418` → `#181b21`), razor `1px` `#22262e` borders, and a faint `inset 0 1px 0` anodized top bevel.

Primary actions use stark **pure white (`#f5f6f8`) with black ink (`#050607`)** — keeping marketing and navigation chrome strictly monochromatic so that **Signal Amber (`#f07c24`)**, **Scope Cyan (`#39bce3`)**, and **Logic Emerald (`#2ec27e`)** carry unambiguous engineering meaning whenever they appear on a waveform, ACK trigger, or live bus status LED.

**Key Characteristics:**
- **Deepest obsidian ground** (`#050607`) with zero radial background fog or CSS grid lines.
- **Monochrome white CTAs** for interface chrome; **Signal Amber** reserved strictly for hardware actuation and CH2 telemetry.
- **Tight machined geometry**: `3px` keycaps, `6px` controls, `12px` instrument modules, `16px` full app frames.
- **Real app UI & hardware readouts lead**: High-resolution captures and live tabular readouts (`120 Hz`, `3.0 Mbps`, `0.31 ms`) replace descriptive paragraphs.

## Colors

### Chrome & Ladder
- **Obsidian Canvas** (`#050607`): Full-viewport instrument chassis.
- **Surface 1–4** (`#0c0d10`, `#121418`, `#181b21`, `#1f232b`): Stacked panel elevation without drop shadows.
- **Scope Cavity Well** (`#030405`): Deep recessed backdrop for oscilloscope waveforms, VT100 consoles, and raw hex dumps.

### Calibrated Phosphor Signals
- **CH1 Cyan** (`#39bce3`) · **CH2 Signal Amber** (`#f07c24`) · **CH3 Logic Emerald** (`#2ec27e`) · **CH4 Trigger Gold** (`#eab338`). Strictly scoped to plots, live LEDs, and active hardware triggers.

## Typography

- **Display & UI**: `Inter` / `SF Pro Display` at weight `500` (never bloated `700`/`800`), sentence-case with tight `-2.8px` tracking at `76px`.
- **Telemetry**: `JetBrains Mono` / `SF Mono` with mandatory `font-variant-numeric: tabular-nums`.

## Do's and Don'ts

### Do
- Frame the real macOS Metal oscilloscope, VT100 terminal, and struct inspector at full width with crisp `1px` `#22262e` seams.
- Keep all live numbers aligned with `tabular-nums` and paired with explicit physical units (`Hz`, `ms`, `mA`, `RPM`).
- Pair every mode switch with its native macOS shortcut keycap (`⇧⌘T`, `⇧⌘D`, `⌘1`).

### Don't
- Never put amber/orange radial spotlight glows behind hero headlines or heavy dark drop shadows on the obsidian canvas (rely on the 4-step anodized surface ladder and `1px` seams).
- Never use soft bubbly `20px+` button pills, pastel colors, or artificially balanced marketing card grids.
- Never use color decoratively outside signal traces, hardware triggers, and semantic LEDs.
