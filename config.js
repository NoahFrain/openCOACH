/* config.js: release settings. Edit here, not in code.
   RevenueCat *public* SDK keys are designed to ship inside apps (they can only read offerings and
   make purchases), so they're safe in a public repo. Leave a key empty to build without the paywall,
   e.g. for internal TestFlight builds before subscriptions are set up. */
window.OC_CONFIG = {
  revenuecat: {
    ios: '',        // appl_…  (RevenueCat → Project → API keys → App Store)
    android: '',    // goog_…  (RevenueCat → Project → API keys → Play Store)
  },
  entitlement: 'pro',           // RevenueCat entitlement every product unlocks
  trialDays: 7,                 // marketing copy only; the real trial is the store's introductory offer
  // Our Terms incorporate Apple's standard EULA (section 14), so they satisfy App Review's Terms of Use link.
  termsUrl: 'https://noahfrain.github.io/openCOACH/terms.html',
  privacyUrl: 'https://noahfrain.github.io/openCOACH/privacy.html',
  waiverUrl: 'https://noahfrain.github.io/openCOACH/waiver.html',
  legalVersion: 1,              // bump when Terms / Privacy / Waiver change materially: everyone re-accepts
  offlineGraceDays: 3,          // keep unlocked this long past expiry when the store can't be reached
};
