---
version: "DESIGN.md 4.0"
name: VeilDesk
brand: VeilDesk (隐案)
domain: https://fresnelworks.com/veildesk
description: "A nocturnal deep-navy, stark black-and-white, and optical frosted-glass privacy instrument directly harmonized with VeilDesk's fluted glass app icon. Deep midnight navy (#070e1c) and pure obsidian black (#03060c) anchor translucent frosted-glass planes (rgba(15, 27, 51, 0.58) with 24px backdrop blur and crisp 1px white specular rims), paired with pure white (#ffffff) high-contrast actions and glacier-sapphire (#6ca4ff) cipher tokens."

colors:
  primary: "#ffffff"
  primary-hover: "#e4ecfa"
  on-primary: "#060b16"
  accent: "#6ca4ff"
  accent-hover: "#8cb9ff"
  accent-soft: "rgba(108, 164, 255, 0.14)"
  on-accent: "#060e1f"
  canvas: "#070e1c"
  canvas-deep: "#040811"
  surface: "#0f1b33"
  surface-glass: "rgba(15, 27, 51, 0.58)"
  surface-glass-strong: "rgba(22, 38, 71, 0.72)"
  surface-black: "#03060c"
  surface-white: "#ffffff"
  ink: "#f5f8ff"
  ink-secondary: "#9fb0cc"
  ink-muted: "#6d80a3"
  hairline: "rgba(255, 255, 255, 0.12)"
  hairline-strong: "rgba(255, 255, 255, 0.24)"
  bevel-top: "rgba(255, 255, 255, 0.20)"
  sapphire-refract: "#18418c"
  status-ok: "#3dd192"
  status-warn: "#e8b24a"
  status-danger: "#f05e68"

typography:
  display-xl:
    fontFamily: "Inter, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 80px
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: -3.2px
  display-lg:
    fontFamily: "Inter, SF Pro Display, PingFang SC, sans-serif"
    fontSize: 48px
    fontWeight: 500
    lineHeight: 1.06
    letterSpacing: -1.6px
  heading:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.18
    letterSpacing: -0.7px
  body:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: -0.1px
  button:
    fontFamily: "Inter, SF Pro Text, PingFang SC, sans-serif"
    fontSize: 13.5px
    fontWeight: 600
    lineHeight: 1.0
    letterSpacing: -0.1px
  token:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 12.5px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0
  index:
    fontFamily: "JetBrains Mono, SF Mono, monospace"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 1.0px

rounded:
  none: 0px
  bar: 3px
  sm: 8px
  md: 12px
  lg: 16px
  pill: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 36px
  xxl: 56px
  section: 120px

components:
  nav-bar:
    backgroundColor: "rgba(7, 14, 28, 0.72)"
    backdropFilter: "blur(24px) saturate(160%)"
    borderBottom: "1px solid {colors.hairline}"
    height: 58px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: 12px 22px
  button-glass:
    backgroundColor: "rgba(255, 255, 255, 0.07)"
    backdropFilter: "blur(18px)"
    borderColor: "{colors.hairline-strong}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: 11px 20px
  frosted-panel:
    backgroundColor: "{colors.surface-glass}"
    backdropFilter: "blur(20px) saturate(150%)"
    borderColor: "{colors.hairline}"
    insetTopBevel: "{colors.bevel-top}"
    rounded: "{rounded.lg}"
    shadow: "0 1px 2px rgba(0, 0, 0, 0.28), 0 10px 24px -16px rgba(0, 0, 0, 0.45)"
  redaction-bar:
    backgroundColor: "{colors.surface-white}"
    rounded: "{rounded.bar}"
    padding: 1px 7px
  cipher-token:
    backgroundColor: "{colors.accent-soft}"
    borderColor: "rgba(108, 164, 255, 0.34)"
    textColor: "{colors.accent}"
    typography: "{typography.token}"
    rounded: "{rounded.bar}"
    padding: 1px 7px
  vault-strip:
    backgroundColor: "{colors.surface-black}"
    textColor: "{colors.ink}"
    borderTop: "1px solid {colors.hairline}"
---

## Overview

VeilDesk translates its ribbed optical glass icon directly into an interface of **deep midnight navy (`#070e1c`), stark monochrome black-and-white (`#03060c` / `#ffffff`), and architectural frosted glass**.

Unlike MuxBench's opaque matte obsidian-and-amber instrument or Aria2Flow's bright sunlit porcelain-and-cobalt utility, VeilDesk lives in a **quiet, deep-blue nocturnal glass chamber**. Translucent panels (`blur(24px) saturate(160%)` on Web, native `.ultraThinMaterial` vibrancy in macOS SwiftUI) float over restrained deep sapphire refraction with crisp `1px` white glass edges, while primary controls and physical redaction bars stay decisively black-and-white.

**Key Characteristics:**
- **Deep Midnight Navy (`#070e1c`) + Pure Black (`#03060c`) + Pure White (`#ffffff`)**: High-contrast luxury clarity with zero warm tones, zero purple, and zero neon cyan.
- **Architectural Frosted Glass**: Real backdrop blur (`24px`) paired with a crisp `1px` white specular top lip (`inset 0 1px 0 rgba(255,255,255,0.20)`).
- **Pure White Primary CTAs**: Stark white action buttons on deep-navy glass command immediate focus without colorful noise.
- **Glacier Sapphire (`#6ca4ff`) Cipher Tokens**: Strictly reserved for reversible redaction tokens (`[COMPANY_1]`, `×0.4317`) and active refraction highlights.

## Do's and Don'ts

### Do
- Pair translucent deep-navy frosted panels with crisp `1px` translucent white borders and pure white primary buttons.
- Use subtle deep-sapphire optical depth behind glass surfaces so `backdrop-filter: blur()` creates authentic refraction.
- Use native macOS `.ultraThinMaterial` over deep-navy vibrancy surfaces in `FresnelKit` SwiftUI.

### Don't
- Never use warm beige, yellow paper, bank green, crimson, or violet glows.
- Never place frosted glass over busy grid lines, rainbow gradients, or stacked radial background spotlights.
- Never use muddy grey borders on dark glass — always use crisp translucent white hairlines (`rgba(255,255,255,0.12–0.24)`).
- Never embed non-interactive decorative switches or mismatched financial scaling figures in demo specimens.
