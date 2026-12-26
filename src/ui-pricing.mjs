// Pricing & Compliance Modal backed strictly by window.UB04SHEET_CHECKOUT_CONFIG (zero external links).

import { $, el, clearNode } from './dom-utils.mjs';

export function initPricingModal() {
  const openBtn = $('openPricingBtn');
  const modal = $('pricingModal');
  const closeBtn = $('closePricingBtn');
  const body = $('pricingModalBody');
  const cfg = window.UB04SHEET_CHECKOUT_CONFIG || {};

  if (!modal || !body) return;

  const renderBody = () => {
    clearNode(body);
    const solo = cfg.plannedPricing?.soloLifetime || {};
    const firm = cfg.plannedPricing?.firmLifetime || {};
    const free = cfg.freeTier || {};

    body.appendChild(el('div', { className: 'notice notice-ok' }, [
      el('strong', { textContent: `${free.name || 'Free Preview Access'} ($0): ` }),
      free.description || 'Full local X12 837I validation, splitting, Builder & UB-04 (CMS-1450)-Compatible PDF unlocked while checkout is paused.'
    ]));

    const grid = el('div', { className: 'pricing-grid' }, [
      el('div', { className: 'price-tier' }, [
        el('h4', { textContent: solo.name || 'Solo Facility / Biller Lifetime License' }),
        el('div', { className: 'price-num', textContent: `$${solo.priceUsd ?? 29} once` }),
        el('ul', {}, (solo.includes || []).map((item) => el('li', { textContent: item })))
      ]),
      el('div', { className: 'price-tier' }, [
        el('h4', { textContent: firm.name || 'Hospital / Billing Firm License' }),
        el('div', { className: 'price-num', textContent: `$${firm.priceUsd ?? 59} once` }),
        el('ul', {}, (firm.includes || []).map((item) => el('li', { textContent: item })))
      ])
    ]);
    body.appendChild(grid);

    if (cfg.plannedPricing?.competitorAnchorNote) {
      body.appendChild(el('p', { className: 'field-hint', textContent: cfg.plannedPricing.competitorAnchorNote }));
    }

    body.appendChild(el('div', { className: 'notice' }, [
      'Checkout Status: ',
      el('strong', { textContent: cfg.checkoutEnabled ? 'Active' : 'Paused (Free Preview Active — Zero Card Required)' }),
      ` · Support: ${cfg.supportEmail || 'support@deepfundai.com'}`
    ]));

    body.appendChild(el('div', { className: 'disclaimer-box', textContent: cfg.legalDisclaimer || '' }));
  };

  const open = () => {
    renderBody();
    modal.hidden = false;
    if (closeBtn) closeBtn.focus();
  };
  const close = () => { modal.hidden = true; };

  if (openBtn) openBtn.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (ev) => { if (ev.target === modal) close(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !modal.hidden) close(); });
}
