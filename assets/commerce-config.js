/**
 * FresnelWorks Unified Commerce & Direct-Download Configuration.
 *
 * Edit ONLY this file to switch all Buy & Download buttons across fresnelworks.com
 * (English, Chinese, and all 8 languages) from pre-release mailto fallback to live
 * self-serve checkout (Lemon Squeezy or Paddle Billing) and direct CDN DMG links.
 *
 * See license-server/PAYMENT_SETUP.md for the matching webhook & secret checklist.
 */
window.FresnelCommerceConfig = {
  // Active checkout provider: "mailto" | "lemonsqueezy" | "paddle"
  provider: "mailto",

  // Option A — Lemon Squeezy (recommended fastest MoR setup; supports Cards, Apple Pay, PayPal, Alipay)
  lemonsqueezy: {
    overlay: true,
    checkouts: {
      "muxbench:personal": "", // e.g. "https://fresnelworks.lemonsqueezy.com/checkout/buy/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
      "muxbench:team": "",
      "veildesk:personal": "",
      "veildesk:team": "",
    },
  },

  // Option B — Paddle Billing v2 (Overlay checkout with automatic global VAT/sales tax & invoices)
  paddle: {
    environment: "production", // "sandbox" | "production"
    clientToken: "",           // e.g. "live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    prices: {
      "muxbench:personal": "", // e.g. "pri_01xxxxxxxxxxxxxxxxxxxxxxxx"
      "muxbench:team": "",
      "veildesk:personal": "",
      "veildesk:team": "",
    },
  },

  // Direct Apple-notarized DMG URLs (leave empty to keep pre-release email request fallback)
  downloads: {
    muxbench: "", // e.g. "https://downloads.fresnelworks.com/muxbench/MuxBench-0.6.0-arm64.dmg"
    veildesk: "", // e.g. "https://downloads.fresnelworks.com/veildesk/VeilDesk-0.1.0-arm64.dmg"
  },
};
