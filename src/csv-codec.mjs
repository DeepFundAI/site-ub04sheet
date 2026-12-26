// CSV Codec for Tab 2 Revenue-Line Bulk Import & UTF-8 BOM Formula-Safe Audit/Revenue CSV Export.

import { formatPlainDecimal, formatIsoDate } from './cents.mjs';

export const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/;

export function sanitizeCsvCell(value, { numeric = false } = {}) {
  let str = String(value ?? '');
  if (!numeric && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function parseCsvRows(text) {
  const clean = String(text ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i += 1; }
        else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else if (ch === '\n') {
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const LINE_HEADER_ALIASES = {
  revenueCode: ['revenue_code', 'rev_code', 'rev', 'fl42', 'sv201'],
  hcpcs: ['hcpcs', 'cpt', 'hipps', 'hcpcs_code', 'fl44', 'sv202'],
  serviceDate: ['service_date', 'date', 'dos', 'fl45', 'dtp_472'],
  unitType: ['unit_type', 'unit_basis', 'sv204', 'basis'],
  units: ['units', 'qty', 'quantity', 'fl46', 'sv205'],
  charge: ['charge', 'total_charge', 'amount', 'fee', 'fl47', 'sv203'],
  nonCovered: ['non_covered', 'noncovered', 'non_cov', 'fl48', 'sv207']
};

function normHeader(h) {
  return String(h ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export function parseUb04LinesCsv(csvText) {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error('CSV must include a header row and at least one UB-04 revenue line.');
  }
  const headers = rows[0].map(normHeader);
  const idx = {};
  for (const [key, aliases] of Object.entries(LINE_HEADER_ALIASES)) {
    const pos = headers.findIndex((h) => aliases.includes(h));
    if (pos !== -1) idx[key] = pos;
  }
  const missing = ['revenueCode', 'charge'].filter((k) => idx[k] === undefined);
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(', ')} (expected at least revenue_code, charge).`);
  }

  const lines = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const get = (k) => (idx[k] !== undefined ? String(r[idx[k]] ?? '').trim() : '');
    lines.push({
      revenueCode: get('revenueCode'),
      hcpcs: get('hcpcs'),
      serviceDate: get('serviceDate'),
      unitType: get('unitType') || 'UN',
      units: get('units') || '1',
      charge: get('charge'),
      nonCovered: get('nonCovered')
    });
  }
  return lines;
}

export function exportAuditRevenueCsv(validation) {
  const header = [
    'Patient Control # (FL 3a)', 'Status', 'Errors', 'Warnings', 'FL 4 TOB', 'FL 6 Statement Period',
    'Patient Name', 'Subscriber ID', 'Payer Name', 'FL 56 Billing NPI', 'FL 76 Attending NPI',
    'FL 67 Principal ICD-10', 'Line #', 'FL 42 Rev Code', 'FL 44 HCPCS/HIPPS', 'FL 45 Service Date',
    'FL 46 Units', 'FL 47 Line Charge (USD)', 'FL 48 Non-Covered (USD)', 'Claim Total CLM02 (USD)', 'Issue Summary'
  ];
  const rows = [header.map((h) => sanitizeCsvCell(h)).join(',')];

  for (const c of validation?.claims || []) {
    const status = c.audit?.pass ? 'CLEAN' : 'REJECTED';
    const issueSummary = (c.audit?.issues || [])
      .filter((i) => i.severity === 'error')
      .map((i) => `${i.code}: ${i.message}`)
      .join(' | ');
    const lines = c.services.length > 0 ? c.services : [{ lineNumber: 0 }];
    for (const line of lines) {
      const chgStr = line.chargeCents !== null && line.chargeCents !== undefined ? formatPlainDecimal(line.chargeCents) : (line.chargeRaw || '');
      const ncStr = line.nonCoveredCents !== null && line.nonCoveredCents !== undefined && line.nonCoveredCents > 0n
        ? formatPlainDecimal(line.nonCoveredCents)
        : (line.nonCoveredRaw || '0.00');
      const totalStr = c.billedCents !== null && c.billedCents !== undefined ? formatPlainDecimal(c.billedCents) : (c.billedRaw || '');
      const hcpcsStr = line.procCode ? `${line.procQualifier}:${line.procCode}` : (line.hcpcsRaw || '');
      rows.push([
        sanitizeCsvCell(c.claimControl),
        sanitizeCsvCell(status),
        sanitizeCsvCell(String(c.audit?.errorCount ?? 0), { numeric: true }),
        sanitizeCsvCell(String(c.audit?.warningCount ?? 0), { numeric: true }),
        sanitizeCsvCell(c.tobNormalized4 || ''),
        sanitizeCsvCell(c.statementPeriodRaw || ''),
        sanitizeCsvCell(c.patientName),
        sanitizeCsvCell(c.subscriber?.id || ''),
        sanitizeCsvCell(c.payer?.lastOrOrg || ''),
        sanitizeCsvCell(c.billingProvider?.npi || ''),
        sanitizeCsvCell(c.attendingProvider?.npi || ''),
        sanitizeCsvCell(c.principalDiag?.code ? `${c.principalDiag.code}${c.principalDiag.poa ? `(${c.principalDiag.poa})` : ''}` : ''),
        sanitizeCsvCell(String(line.lineNumber ?? ''), { numeric: true }),
        sanitizeCsvCell(line.revenueCode || ''),
        sanitizeCsvCell(hcpcsStr),
        sanitizeCsvCell(formatIsoDate(line.serviceDate || '')),
        sanitizeCsvCell(`${line.unitsRaw || ''} ${line.unitType || ''}`.trim()),
        sanitizeCsvCell(chgStr, { numeric: /^\d+\.\d{2}$/.test(chgStr) }),
        sanitizeCsvCell(ncStr, { numeric: /^\d+\.\d{2}$/.test(ncStr) }),
        sanitizeCsvCell(totalStr, { numeric: /^\d+\.\d{2}$/.test(totalStr) }),
        sanitizeCsvCell(issueSummary)
      ].join(','));
    }
  }
  return UTF8_BOM + rows.join('\r\n') + '\r\n';
}
