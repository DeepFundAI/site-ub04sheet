// Main UB04Sheet Local controller: 3 tabs, dual dirty-state locks, Clear RAM & deep-link hydration.

import { $, revokeAllBlobUrls, triggerDownload } from './dom-utils.mjs';
import { SAMPLES } from './samples.mjs';
import { validate837IText } from './ub04-validator.mjs';
import { build837IFromClaims } from './ub04-builder.mjs';
import { exportAuditRevenueCsv } from './csv-codec.mjs';
import { buildUb04Pdf } from './pdf-ub04.mjs';
import { clearAuditView, renderAuditResult } from './ui-audit.mjs';
import { clearPdfPreview, renderPdfPreview } from './ui-pdf.mjs';
import { initPricingModal } from './ui-pricing.mjs';
import { initBuilderController } from './app-builder-wiring.mjs';

const state = { activeTab: 'audit', lastValidation: null, selectedPdfIdx: 0, maskIds: true, builderLines: [], generatedEdi: '' };

function switchTab(tabName) {
  const valid = ['audit', 'builder', 'pdf'].includes(tabName) ? tabName : 'audit';
  state.activeTab = valid;
  for (const name of ['audit', 'builder', 'pdf']) {
    const btn = $(`tabBtn-${name}`);
    const panel = $(`panel-${name}`);
    if (btn) { btn.classList.toggle('active', name === valid); btn.setAttribute('aria-selected', name === valid ? 'true' : 'false'); }
    if (panel) panel.hidden = name !== valid;
  }
}

function showGlobalError(msg) {
  const banner = $('auditStatusBanner');
  if (banner) { banner.className = 'notice notice-err'; banner.textContent = msg; banner.hidden = false; }
}

function runValidation() {
  try {
    const result = validate837IText($('auditRawInput')?.value ?? '');
    state.lastValidation = result;
    state.selectedPdfIdx = 0;
    renderAuditResult(result, {
      onInspectPdf: (idx) => {
        state.selectedPdfIdx = idx;
        renderPdfPreview(state.lastValidation?.claims || [], { selectedIndex: state.selectedPdfIdx, maskIds: state.maskIds });
        switchTab('pdf');
      }
    });
    if (result.claims.length > 0) {
      renderPdfPreview(result.claims, { selectedIndex: state.selectedPdfIdx, maskIds: state.maskIds });
    } else {
      clearPdfPreview('No valid 837I claims available for UB-04 (CMS-1450)-Compatible PDF preview.');
    }
  } catch (err) {
    state.lastValidation = null;
    clearAuditView(`Unexpected validation error: ${err.message || String(err)}`, 'notice notice-err');
    clearPdfPreview('Validation failed — PDF export locked.');
  }
}

function loadSample(sampleKey) {
  const sample = SAMPLES[sampleKey] || SAMPLES.clean;
  if ($('auditRawInput')) $('auditRawInput').value = sample.edi;
  switchTab('audit');
  runValidation();
}

function init() {
  initPricingModal();
  const builderApi = initBuilderController(state, {
    onSendToAudit: (ediText) => {
      if ($('auditRawInput')) $('auditRawInput').value = ediText;
      switchTab('audit');
      runValidation();
    }
  });

  for (const name of ['audit', 'builder', 'pdf']) {
    $(`tabBtn-${name}`)?.addEventListener('click', () => switchTab(name));
  }

  $('auditRawInput')?.addEventListener('input', () => {
    state.lastValidation = null;
    clearAuditView('Input changed — click Validate 837I to unlock exports.', 'notice notice-warn');
    clearPdfPreview('Input changed in Tab 1 — click Validate 837I to unlock UB-04 PDF exports.');
  });

  $('validateBtn')?.addEventListener('click', runValidation);
  $('auditFileInput')?.addEventListener('change', async (ev) => {
    try {
      const file = ev.target.files?.[0];
      if (!file) return;
      if ($('auditRawInput')) $('auditRawInput').value = await file.text();
      runValidation();
    } catch (err) {
      showGlobalError(`Failed to read local file: ${err.message || String(err)}`);
    } finally { ev.target.value = ''; }
  });

  $('sampleCleanBtn')?.addEventListener('click', () => loadSample('clean'));
  $('sampleMixedBtn')?.addEventListener('click', () => loadSample('mixed'));
  $('sampleStressBtn')?.addEventListener('click', () => loadSample('stress'));

  $('exportCleanBtn')?.addEventListener('click', () => {
    try {
      const v = state.lastValidation;
      if (!v || v.envelopeFatal || v.cleanClaims.length === 0) return;
      triggerDownload(build837IFromClaims(v.cleanClaims, { verify: true }), 'ub04sheet-clean.837i', 'text/plain;charset=utf-8');
    } catch (err) { showGlobalError(`Clean .837I export failed: ${err.message || String(err)}`); }
  });

  $('exportRejectedBtn')?.addEventListener('click', () => {
    try {
      const v = state.lastValidation;
      if (!v || v.envelopeFatal || v.rejectedClaims.length === 0) return;
      triggerDownload(build837IFromClaims(v.rejectedClaims, { verify: false }), 'ub04sheet-rejected.837i', 'text/plain;charset=utf-8');
    } catch (err) { showGlobalError(`Rejected .837I export failed: ${err.message || String(err)}`); }
  });

  $('exportAuditCsvBtn')?.addEventListener('click', () => {
    try {
      const v = state.lastValidation;
      if (!v || v.claims.length === 0) return;
      triggerDownload(exportAuditRevenueCsv(v), 'ub04sheet-audit-revenue.csv', 'text/csv;charset=utf-8');
    } catch (err) { showGlobalError(`CSV export failed: ${err.message || String(err)}`); }
  });

  $('pdfClaimSelect')?.addEventListener('change', (ev) => {
    state.selectedPdfIdx = Number.parseInt(ev.target.value, 10) || 0;
    renderPdfPreview(state.lastValidation?.claims || [], { selectedIndex: state.selectedPdfIdx, maskIds: state.maskIds });
  });

  $('pdfMaskIdsCheck')?.addEventListener('change', (ev) => {
    state.maskIds = Boolean(ev.target.checked);
    if (state.lastValidation?.claims?.length) {
      renderPdfPreview(state.lastValidation.claims, { selectedIndex: state.selectedPdfIdx, maskIds: state.maskIds });
    }
  });

  $('downloadSinglePdfBtn')?.addEventListener('click', () => {
    try {
      const claim = state.lastValidation?.claims?.[state.selectedPdfIdx];
      if (!claim) return;
      const safeId = (claim.claimControl || 'claim').replace(/[^A-Za-z0-9_-]/g, '_');
      triggerDownload(buildUb04Pdf([claim], { maskIds: state.maskIds }), `ub04-cms1450-review-${safeId}.pdf`, 'application/pdf');
    } catch (err) { showGlobalError(`PDF generation failed: ${err.message || String(err)}`); }
  });

  $('downloadAllPdfBtn')?.addEventListener('click', () => {
    try {
      const claims = state.lastValidation?.claims || [];
      if (claims.length === 0) return;
      triggerDownload(buildUb04Pdf(claims, { maskIds: state.maskIds }), 'ub04-cms1450-review-batch.pdf', 'application/pdf');
    } catch (err) { showGlobalError(`Batch PDF generation failed: ${err.message || String(err)}`); }
  });

  const doClearRam = () => {
    try {
      state.lastValidation = null;
      state.selectedPdfIdx = 0;
      if ($('auditRawInput')) $('auditRawInput').value = '';
      if ($('auditFileInput')) $('auditFileInput').value = '';
      builderApi.wipeBuilder();
      revokeAllBlobUrls();
      clearAuditView('RAM cleared — all PHI, parsed 837I claims, builder fields, previews & Blob URLs wiped.', 'notice notice-ok');
      clearPdfPreview('RAM cleared — zero PHI retained in browser memory.');
    } catch (err) { showGlobalError(`Clear RAM error: ${err.message || String(err)}`); }
  };
  $('clearRamBtn')?.addEventListener('click', doClearRam);
  $('pdfClearRamBtn')?.addEventListener('click', doClearRam);

  const params = new URLSearchParams(window.location.search);
  const qSample = params.get('sample');
  const qTab = params.get('tab');
  if (qSample || qTab) {
    try { window.history.replaceState({}, '', window.location.pathname); } catch { /* noop */ }
  }
  loadSample(qSample && SAMPLES[qSample] ? qSample : 'clean');
  if (qTab) switchTab(qTab);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
