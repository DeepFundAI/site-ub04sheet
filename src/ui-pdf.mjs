// Tab 3 (UB-04 / CMS-1450-Compatible Vector PDF Preview & Export) DOM renderer.

import { $, el, clearNode } from './dom-utils.mjs';
import { formatUsd, formatIsoDate } from './cents.mjs';
import { getRevenueDescription, maskMemberId } from './ub04-spec.mjs';
import { LINES_PER_PAGE } from './pdf-ub04.mjs';

export function clearPdfPreview(message = 'Validate an 837I file in Tab 1 to preview and download UB-04 (CMS-1450)-Compatible vector PDFs.') {
  clearNode($('pdfClaimSelect'));
  const stage = $('ub04PreviewStage');
  clearNode(stage);
  stage.appendChild(el('div', { className: 'notice', textContent: message }));
  if ($('downloadSinglePdfBtn')) $('downloadSinglePdfBtn').disabled = true;
  if ($('downloadAllPdfBtn')) $('downloadAllPdfBtn').disabled = true;
}

export function renderPdfPreview(claims, { selectedIndex = 0, maskIds = true } = {}) {
  const list = Array.isArray(claims) ? claims : [];
  const sel = $('pdfClaimSelect');
  if (list.length === 0) { clearPdfPreview(); return; }

  const safeIdx = Math.max(0, Math.min(selectedIndex, list.length - 1));
  clearNode(sel);
  list.forEach((c, idx) => {
    const opt = el('option', {
      value: String(idx),
      textContent: `${c.claimControl || `Claim #${idx + 1}`} (TOB ${c.tobNormalized4 || '-'}) — ${c.patientName || 'Patient'} (${c.services.length} lines, ${c.pageCount}p)`
    });
    if (idx === safeIdx) opt.selected = true;
    sel.appendChild(opt);
  });

  if ($('downloadSinglePdfBtn')) $('downloadSinglePdfBtn').disabled = false;
  if ($('downloadAllPdfBtn')) $('downloadAllPdfBtn').disabled = false;

  const claim = list[safeIdx];
  const stage = $('ub04PreviewStage');
  clearNode(stage);

  const totalPages = Math.max(1, Math.ceil(Math.max(1, claim.services.length) / LINES_PER_PAGE));
  const firstSlice = claim.services.slice(0, LINES_PER_PAGE);

  const sheet = el('div', { className: 'ub04-sheet' }, [
    el('div', { className: 'ub04-banner' }, [
      el('span', { textContent: 'UB-04 (CMS-1450)-Compatible Pre-Flight Review Copy (NOT an Official NUBC/CMS Form)' }),
      el('span', { textContent: `FL 4 TOB ${claim.tobNormalized4 || '-'} · Claim ${claim.claimControl || '-'} · ${totalPages} PDF Page(s)` })
    ]),
    el('div', { className: 'ub04-grid' }, [
      el('div', { className: 'ub04-box' }, [
        el('strong', { textContent: 'FL 1 Billing Facility / FL 4 TOB / FL 6 Statement' }),
        el('div', { textContent: `${claim.billingProvider?.lastOrOrg || '-'} (FL 56 NPI: ${claim.billingProvider?.npi || '-'} · FL 5 EIN: ${claim.billingProvider?.taxId || '-'})` }),
        el('div', { textContent: `FL 4 TOB: ${claim.tobNormalized4 || '-'} · FL 6: ${formatIsoDate(claim.statementFrom)} to ${formatIsoDate(claim.statementThrough)}` }),
        el('div', { textContent: `FL 50 Payer: ${claim.payer?.lastOrOrg || '-'} (${claim.payer?.id || '-'}) · FL 60 ID: ${maskMemberId(claim.subscriber?.id, maskIds)}` })
      ]),
      el('div', { className: 'ub04-box' }, [
        el('strong', { textContent: 'FL 8-17 Patient, Admission & Diagnosis Summary' }),
        el('div', { textContent: `Patient: ${claim.patientName || '-'} · DOB: ${formatIsoDate(claim.patient?.dob)} · Sex: ${claim.patient?.gender || 'U'}` }),
        el('div', { textContent: `FL 12 Admit: ${formatIsoDate(claim.admissionDateRaw)} · Type: ${claim.admissionType || '-'} · Src: ${claim.admissionSource || '-'} · FL 17 Stat: ${claim.dischargeStatus || '-'}` }),
        el('div', { textContent: `FL 67 Principal: ${claim.principalDiag?.code || 'MISSING'}${claim.principalDiag?.poa ? ` (POA:${claim.principalDiag.poa})` : ''} · FL 74 PCS: ${claim.principalProc?.code || '-'} · FL 76 Attending NPI: ${claim.attendingProvider?.npi || '-'}` })
      ])
    ])
  ]);

  const tbody = el('tbody');
  firstSlice.forEach((line) => {
    const hcpcs = line.procCode ? `${line.procQualifier}:${line.procCode}` : '-';
    tbody.appendChild(el('tr', {}, [
      el('td', { className: 'mono', 'data-label': 'FL 42 Rev', textContent: line.revenueCode || '-' }),
      el('td', { 'data-label': 'FL 43 Desc', textContent: line.description || getRevenueDescription(line.revenueCode) }),
      el('td', { className: 'mono', 'data-label': 'FL 44 HCPCS', textContent: hcpcs }),
      el('td', { className: 'mono', 'data-label': 'FL 45 Date', textContent: formatIsoDate(line.serviceDate) }),
      el('td', { className: 'num', 'data-label': 'FL 46 Units', textContent: `${line.unitsRaw || '-'} ${line.unitType || ''}`.trim() }),
      el('td', { className: 'num', 'data-label': 'FL 47 Charge', textContent: formatUsd(line.chargeCents) }),
      el('td', { className: 'num', 'data-label': 'FL 48 Non-Cov', textContent: formatUsd(line.nonCoveredCents ?? 0n) })
    ]));
  });
  tbody.appendChild(el('tr', { className: 'ub04-totals-row' }, [
    el('td', { className: 'mono', 'data-label': 'FL 42 Rev', textContent: '0001' }),
    el('td', { colSpan: '4', 'data-label': 'Summary', textContent: `TOTALS (CLM02 vs Sum(SV203): ${formatUsd(claim.audit?.sumLinesCents ?? 0n)})` }),
    el('td', { className: 'num', 'data-label': 'FL 47 Total', textContent: formatUsd(claim.billedCents) }),
    el('td', { className: 'num', 'data-label': 'FL 48 Non-Cov', textContent: formatUsd(claim.audit?.sumNonCoveredCents ?? 0n) })
  ]));

  const tblWrap = el('div', { className: 'table-wrap' }, [
    el('table', { className: 'stack-mobile' }, [
      el('thead', {}, [el('tr', {}, [
        el('th', { textContent: '42 Rev' }), el('th', { textContent: '43 Description' }),
        el('th', { textContent: '44 HCPCS/HIPPS' }), el('th', { textContent: '45 Date' }),
        el('th', { className: 'num', textContent: '46 Units' }), el('th', { className: 'num', textContent: '47 Total Charges' }),
        el('th', { className: 'num', textContent: '48 Non-Covered' })
      ])]),
      tbody
    ])
  ]);
  sheet.appendChild(tblWrap);

  if (claim.services.length > LINES_PER_PAGE) {
    sheet.appendChild(el('div', {
      className: 'mt-12',
      textContent: `Showing Page 1 (lines 1-22). Export PDF to view all ${claim.services.length} revenue lines across ${totalPages} continuation pages.`
    }));
  }
  sheet.appendChild(el('div', {
    className: 'mt-12',
    textContent: `FL 18-28 Cond: ${(claim.conditionCodes || []).map((x) => x.code).join(', ') || 'None'} | FL 31-34 Occ: ${(claim.occurrenceCodes || []).map((x) => `${x.code}:${formatIsoDate(x.date)}`).join(', ') || 'None'} | FL 39-41 Val: ${(claim.valueCodes || []).map((x) => `${x.code}=${x.amountRaw}`).join(', ') || 'None'}`
  }));

  stage.appendChild(sheet);
}
