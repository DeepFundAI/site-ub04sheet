// UB04Sheet Local v1.0.1 Free Preview configuration.
// Strictly locked to "free_preview" with checkoutEnabled: false and zero external network calls.
window.UB04SHEET_CHECKOUT_CONFIG = Object.freeze({
  version: '1.0.1',
  launchPhase: 'free_preview',
  productName: 'UB04Sheet Local',
  tagline: '100% Browser-Local X12 837I (005010X223A2) Institutional Claim Scrubber, Splitter, Builder & UB-04 (CMS-1450)-Compatible Vector PDF Workbench',
  domain: 'https://ub04.deepfundai.com',
  supportEmail: 'support@deepfundai.com',
  checkoutEnabled: false,
  freeTier: {
    name: 'Free Preview Access',
    priceUsd: 0,
    description: 'Full browser-local X12 837I (005010X223A2) pre-flight validation, Type of Bill & Revenue Code scrubbing, Clean/Rejected splitting, Builder, Audit CSV & UB-04 (CMS-1450)-Compatible vector PDF unlocked while checkout is paused.',
    allowValidate: true,
    allowSplit: true,
    allowBuilder: true,
    allowCsvExport: true,
    allowPdfExport: true
  },
  plannedPricing: {
    soloLifetime: {
      name: 'Solo Facility / Biller Lifetime License',
      priceUsd: 29,
      billing: 'one_time_lifetime',
      checkoutUrl: '',
      includes: [
        'Unlimited X12 837I (005010X223A2) institutional claim batches in browser RAM (zero PHI upload)',
        'Strict FL 4 Type of Bill, inpatient CL1/DTP*435, ICD-10-CM/POA, ICD-10-PCS & SV2 Revenue Code checks',
        'Clean vs. Rejected .837I claim splitter with recalculated SE01/GE01/IEA01 & round-trip self-check',
        '100% pure-code vector UB-04 (CMS-1450)-Compatible review PDF with 22-line continuation pagination',
        'One-time purchase — no $99-$310/yr desktop UB-04 software or $10,000+ enterprise clearinghouse seats'
      ]
    },
    firmLifetime: {
      name: 'Hospital / Billing Firm License',
      priceUsd: 59,
      billing: 'one_time_lifetime',
      checkoutUrl: '',
      includes: [
        'Everything in Solo Facility Lifetime License',
        'Unlimited multi-facility Billing NPIs, Attending NPIs & multi-payer 837I batch workflows',
        'Offline workstation operation with one-click Clear RAM memory wipe for shared RCM desks'
      ]
    },
    competitorAnchorNote:
      'Planned one-time $29 Solo ($59 Billing Firm) lifetime license vs. $99-$249/yr MedClaimSoftware, $180-$310 UB-04 desktop tools, and enterprise 837I converters.'
  },
  legalDisclaimer:
    '100% browser-local processing enforced via CSP connect-src none. Patient PHI, member IDs, and institutional claims stay strictly inside browser RAM and never leave your device. NOT affiliated with or endorsed by NUBC (National Uniform Billing Committee), AHA (American Hospital Association), or CMS. NOT a HIPAA clearinghouse, covered entity, or Business Associate (no BAA required — CSP connect-src none keeps 100% PHI strictly inside browser RAM). Output PDFs are UB-04 (CMS-1450)-Compatible Institutional Claim Summary / Pre-Flight Review Copies rendered purely in vector code, not official NUBC/CMS forms.'
});
