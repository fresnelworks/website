/**
 * FresnelWorks Unified Commerce & Direct-Download Configuration.
 *
 * Edit ONLY this file to switch all Buy & Download buttons across fresnelworks.com
 * (English, Chinese, and all 8 languages) from pre-release mailto fallback to live
 * self-serve checkout (Creem primary, Paddle optional) and direct CDN DMG links.
 *
 * See license-server/PAYMENT_SETUP.md for the matching Creem webhook & secret checklist.
 */
window.FresnelCommerceConfig = {
  // Active checkout provider: "mailto" | "creem" | "paddle"
  provider: "creem",

  // Primary MoR — Creem (creem.io): 3.9% + $0.40 flat, Alipay/WeChat Pay/Cards/Apple Pay, China CNY payouts
  // Live USD Payment Links (FresnelWorks Creem store, https://creem.io/fresnelworks)
  creem: {
    checkouts: {
      "muxbench:personal": "https://www.creem.io/payment/prod_4nhb9hwdAMuWVlk4hPSDhj",
      "muxbench:personal:zh": "https://www.creem.io/payment/prod_4nhb9hwdAMuWVlk4hPSDhj",
      "muxbench:team": "https://www.creem.io/payment/prod_5JGbOLUDHdvfrVdijpfQne",
      "muxbench:team:zh": "https://www.creem.io/payment/prod_5JGbOLUDHdvfrVdijpfQne",
      "veildesk:personal": "https://www.creem.io/payment/prod_4YUec6hYdu0nzlpHlpMqdE",
      "veildesk:personal:zh": "https://www.creem.io/payment/prod_4YUec6hYdu0nzlpHlpMqdE",
      "veildesk:team": "https://www.creem.io/payment/prod_4TtWbjYatKUaIC56U97dF",
      "veildesk:team:zh": "https://www.creem.io/payment/prod_4TtWbjYatKUaIC56U97dF",
    },
  },

  // Optional Secondary MoR — Paddle Billing v2 (Overlay checkout)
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

  // Direct Apple-notarized DMG URLs hosted on Cloudflare R2
  downloads: {
    muxbench: "https://downloads.fresnelworks.com/muxbench/MuxBench-0.6.0-arm64.dmg",
    veildesk: "https://downloads.fresnelworks.com/veildesk/VeilDesk-1.0.0-arm64.dmg",
  },
};
