/* Settings you change before publishing. */
self.WOF_CONFIG = {
  // Gumroad: product's Content page -> Insert -> License key. The block shows the product_id.
  gumroadProductId: 'anPU8Qaq083Nf_iuHZDAKg==',
  // Where the "Get Pro" button sends people.
  buyUrl: 'https://indiospark.gumroad.com/l/winning-offer-finder',
  // Price shown on the "Get Pro" buttons (Gumroad membership, billed monthly).
  proPrice: 'US$9',
  freeOffers: 5,        // offers shown in full on the free plan
  freeSaves: 5,         // offers the free plan keeps
  freeChecks: 2,        // X-rays or page checks a day on the free plan
  checkBatch: 20,       // "Check N pages" button
  xrayBatch: 10,        // "X-ray the top N" button
  refreshBatch: 20,     // saved offers counted again per click
  loadBatch: 100,       // ads read per click on "Load more"
  zipFiles: 40,         // most files in one ZIP
  recheckDays: 3,       // re-verify the license with Gumroad after this many days
  offlineGraceDays: 7,  // keep Pro working this long when Gumroad cannot be reached (monthly plan)
};
