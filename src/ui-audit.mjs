// Tab 1 (837I Institutional Scrubber & Splitter) DOM rendering — zero innerHTML with untrusted data.

import { $, el, clearNode } from './dom-utils.mjs';
import { formatUsd } from './cents.mjs';

export function setAuditExportsEnabled({ canClean, canRejected, canCsv, cleanBlockReason = '' }) {
  const cleanBtn = $('exportCleanBtn');
  const rejBtn = $('exportRejectedBtn');
  const csvBtn = $('exportAuditCsvBtn');
  const note = $('cleanBlockNote');
  if (cleanBtn) cleanBtn.disabled = !canClean;
  if (rejBtn) rejBtn.disabled = !canRejected;
  if (csvBtn) csvBtn.disabled = !canCsv;
  if (note) {
    if (cleanBlockReason) {
      note.textContent = cleanBlockReason;
      note.hidden = false;
    } else {
      note.textContent = '';
      note.hidden = true;
    }
  }
}

export function clearAuditView(bannerText = '', bannerClass = 'notice') {
  clearNode($('auditKpis'));
  clearNode($('auditClaimsBody'));
  clearNode($('auditIssuesBody'));
  const strip = $('rawSegmentStrip');
  if (strip) { strip.textContent = ''; strip.hidden = true; }
  const banner = $('auditStatusBanner');
  if (banner) {
    if (bannerText) {
      banner.className = bannerClass;
      banner.textContent = bannerText;
      banner.hidden = false;
    } else {
      banner.textContent = '';
      banner.hidden = true;
    }
  }
  setAuditExportsEnabled({ canClean: false, canRejected: false, canCsv: false, cleanBlockReason: '' });
}

export function renderAuditResult(result, { onInspectPdf } = {}) {
  const banner = $('auditStatusBanner');
  const t = result.totals;
  if (banner) {
    banner.hidden = false;
    if (result.envelopeFatal) {
      banner.className = 'notice notice-err';
      banner.textContent = `BLOCKED — Envelope or Transaction Error (${t.errorCount} error(s)). Clean .837I export is locked.`;
    } else if (t.errorCount === 0) {
      banner.className = 'notice notice-ok';
      banner.textContent = `PASS — ${t.cleanCount} Clean claim(s), ${t.serviceLineCount} SV2 revenue line(s), Total ${formatUsd(t.totalBilledCents)} (${t.warningCount} warning(s)).`;
    } else if (t.cleanCount > 0) {
      banner.className = 'notice notice-warn';
      banner.textContent = `SPLIT READY — ${t.cleanCount} Clean claim(s) ready to export, ${t.rejectedCount} Rejected claim(s) (${t.errorCount} error(s), ${t.warningCount} warning(s)).`;
    } else {
      banner.className = 'notice notice-err';
      banner.textContent = `0 CLEAN CLAIMS — All ${t.claimCount} claim(s) rejected (${t.errorCount} error(s)). Clean .837I export is blocked.`;
    }
  }

  const kpis = $('auditKpis');
  clearNode(kpis);
  const kpiItems = [
    ['Clean / Total Claims', `${t.cleanCount} / ${t.claimCount}`],
    ['Rejected Claims', String(t.rejectedCount)],
    ['SV2 Revenue Lines', String(t.serviceLineCount)],
    ['Total Billed (CLM02)', formatUsd(t.totalBilledCents)],
    ['Errors / Warnings', `${t.errorCount} / ${t.warningCount}`]
  ];
  for (const [label, val] of kpiItems) {
    kpis.appendChild(el('div', { className: 'kpi' }, [
      el('div', { className: 'kpi-label', textContent: label }),
      el('div', { className: 'kpi-val', textContent: val })
    ]));
  }

  const claimsBody = $('auditClaimsBody');
  clearNode(claimsBody);
  if (result.claims.length === 0) {
    claimsBody.appendChild(el('tr', {}, [
      el('td', { colSpan: '8', 'data-label': 'Status', textContent: 'No 837I institutional claims parsed.' })
    ]));
  } else {
    result.claims.forEach((c, idx) => {
      const statusCls = c.audit.pass ? 'status-ok' : 'status-err';
      const statusTxt = c.audit.pass ? 'CLEAN' : `REJECT (${c.audit.errorCount} err)`;
      const pdfBtn = el('button', { type: 'button', className: 'btn-ghost', textContent: 'Preview UB-04' });
      pdfBtn.addEventListener('click', () => onInspectPdf && onInspectPdf(idx));
      claimsBody.appendChild(el('tr', {}, [
        el('td', { className: 'mono', 'data-label': 'Pat Ctrl (3a)', textContent: c.claimControl || '(blank)' }),
        el('td', { className: statusCls, 'data-label': 'Status', textContent: statusTxt }),
        el('td', { className: 'mono', 'data-label': 'FL 4 TOB', textContent: c.tobNormalized4 || '-' }),
        el('td', { 'data-label': 'Patient', textContent: c.patientName || '-' }),
        el('td', { className: 'mono', 'data-label': 'FL 56 NPI', textContent: c.billingProvider?.npi || '-' }),
        el('td', { className: 'num', 'data-label': 'Lines / Pages', textContent: `${c.services.length} / ${c.pageCount}p` }),
        el('td', { className: 'num', 'data-label': 'CLM02 Total', textContent: formatUsd(c.billedCents) }),
        el('td', { 'data-label': 'Action' }, [pdfBtn])
      ]));
    });
  }

  const issuesBody = $('auditIssuesBody');
  clearNode(issuesBody);
  const strip = $('rawSegmentStrip');
  if (strip) { strip.textContent = ''; strip.hidden = true; }

  if (result.allIssues.length === 0) {
    issuesBody.appendChild(el('tr', {}, [
      el('td', { colSpan: '5', 'data-label': 'Audit', className: 'status-ok', textContent: 'Zero errors and zero warnings. All 837I segments passed.' })
    ]));
  } else {
    const segMap = new Map((result.segments || []).map((s) => [s.index, s]));
    for (const iss of result.allIssues) {
      const tr = el('tr', { className: 'issue-row' }, [
        el('td', { className: iss.severity === 'error' ? 'sev-err' : 'sev-warn', 'data-label': 'Severity', textContent: iss.severity.toUpperCase() }),
        el('td', { className: 'mono', 'data-label': 'Claim', textContent: iss.claimControl || '-' }),
        el('td', { className: 'mono', 'data-label': 'Code', textContent: iss.code }),
        el('td', { className: 'mono', 'data-label': 'Field', textContent: `${iss.field} (Seg #${iss.segIndex || 1})` }),
        el('td', { 'data-label': 'Message', textContent: iss.message })
      ]);
      tr.addEventListener('click', () => {
        if (!strip) return;
        const seg = segMap.get(iss.segIndex);
        strip.textContent = seg
          ? `Segment #${seg.index} [${iss.code} · ${iss.field}]:\n${seg.raw}`
          : `[${iss.code} · ${iss.field}] ${iss.message}`;
        strip.hidden = false;
      });
      issuesBody.appendChild(tr);
    }
  }

  const canClean = !result.envelopeFatal && t.cleanCount > 0;
  const canRejected = !result.envelopeFatal && t.rejectedCount > 0;
  const canCsv = result.claims.length > 0;
  const cleanBlockReason = !canClean
    ? (result.envelopeFatal
      ? 'Clean .837I export blocked: fix envelope / transaction errors first.'
      : 'Clean .837I export blocked: 0 clean claims available (cannot export an empty shell file).')
    : '';
  setAuditExportsEnabled({ canClean, canRejected, canCsv, cleanBlockReason });
}
