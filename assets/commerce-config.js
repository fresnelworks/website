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
  provider: "mailto",

  // Primary MoR — Creem (creem.io): 3.9% + $0.40 flat, Alipay/WeChat Pay/Cards/Apple Pay, China CNY payouts
  // Paste your Live Creem Payment Links (https://www.creem.io/payment/prod_...) and flip provider to "creem"
  // once Creem store verification completes.
  //
  // Test-mode Payment Links (FresnelWorks Creem store, test card 4111 1111 1111 1111):
  //   muxbench:personal -> https://www.creem.io/test/payment/prod_KzRNxOutCaJ5hIIL0COpe
  //   muxbench:team     -> https://www.creem.io/test/payment/prod_5BRDw9V4ljlzrSvzHybfWY
  //   veildesk:personal -> https://www.creem.io/test/payment/prod_3NzeqZlNIF115rI0T6ASq2
  //   veildesk:team     -> https://www.creem.io/test/payment/prod_4pZRSqXtg985fjKlMhag4i
  creem: {
    checkouts: {
      "muxbench:personal": "",    // Live USD ($39) Creem Payment Link
      "muxbench:personal:zh": "", // Optional regional Creem Payment Link for Chinese visitors
      "muxbench:team": "",        // Live USD ($199) Creem Payment Link
      "muxbench:team:zh": "",     // Optional regional Team Pack Creem Payment Link
      "veildesk:personal": "",    // Live USD ($49) Creem Payment Link
      "veildesk:personal:zh": "", // Optional regional Creem Payment Link for Chinese visitors
      "veildesk:team": "",        // Live USD ($249) Creem Payment Link
      "veildesk:team:zh": "",     // Optional regional Creem Payment Link for Chinese visitors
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

  // Direct Apple-notarized DMG URLs (leave empty to keep pre-release email request fallback)
  downloads: {
    muxbench: "", // e.g. "https://downloads.fresnelworks.com/muxbench/MuxBench-0.6.0-arm64.dmg"
    veildesk: "", // e.g. "https://downloads.fresnelworks.com/veildesk/VeilDesk-0.1.0-arm64.dmg"
  },
};
