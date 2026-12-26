// 100% Pure-Code Vector UB-04 (CMS-1450)-Compatible Institutional Claim PDF Generator (US Letter 612x792pt).
// Fixed 22 revenue lines per page + 0001 TOTALS row with automatic continuation ("Page X of N"), zero bitmaps.

import { formatUsd, formatIsoDate } from './cents.mjs';
import { getRevenueDescription } from './ub04-spec.mjs';
import { UB04_LINES_PER_PAGE } from './ub04-validator.mjs';
import { lineCmd, rectCmd, txtCmd, rightTxtCmd, clipText, assemblePdf } from './pdf-ub04-primitives.mjs';
import { L, R, W, drawHeaderAndFooter, drawTopBlocks, drawBottomBlocks } from './pdf-ub04-blocks.mjs';

export const LINES_PER_PAGE = UB04_LINES_PER_PAGE;

function drawRevenueTable(c, claim, pageLines, startIndex, claimPageNum, claimTotalPages) {
  const topY = 208;
  const totalLines = (claim.services || []).length;
  const endNum = Math.min(totalLines, startIndex + pageLines.length);
  const rangeTxt = totalLines > 0 ? `Lines ${startIndex + 1}-${endNum} of ${totalLines}` : '0 Lines';

  c.push('0.12 0.23 0.37 rg', rectCmd(L, topY, W, 13, true), '1 1 1 rg');
  c.push(txtCmd('F2', 7.3, L + 5, topY + 9.5, `FL 42-48 INSTITUTIONAL REVENUE LINES (${rangeTxt} | 22 Lines/Page + 0001 TOTALS)`));

  const tblY = topY + 13;
  const headH = 15;
  const rowH = 13.5;
  const bodyH = LINES_PER_PAGE * rowH;
  const totalRowH = 19;
  const tblH = headH + bodyH + totalRowH;

  const cols = [L, 60, 228, 296, 354, 404, 500, R];
  const headers = ['42 Rev', '43 Description', '44 HCPCS/HIPPS', '45 Serv Date', '46 Units', '47 Total Charges', '48 Non-Covered'];

  c.push('0.92 0.94 0.98 rg', rectCmd(L, tblY, W, headH, true), '0 0 0 RG 0 0 0 rg 0.55 w', rectCmd(L, tblY, W, tblH, false));
  c.push(lineCmd(L, tblY + headH, R, tblY + headH));
  // Vertical lines across header & 22 detail rows
  for (let i = 1; i < cols.length - 1; i += 1) {
    c.push(lineCmd(cols[i], tblY, cols[i], tblY + headH + bodyH));
  }
  headers.forEach((h, i) => {
    if (i >= 4) c.push(rightTxtCmd('F2', 6.6, cols[i + 1] - 3, tblY + 10.5, h));
    else c.push(txtCmd('F2', 6.6, cols[i] + 3, tblY + 10.5, h));
  });

  let pageChargeCents = 0n;
  let pageNonCovCents = 0n;
  for (let r = 0; r < LINES_PER_PAGE; r += 1) {
    const ry = tblY + headH + r * rowH;
    if (r > 0) c.push('0.72 0.77 0.84 RG 0.35 w', lineCmd(L, ry, R, ry), '0 0 0 RG 0.55 w');
    const line = pageLines[r];
    if (!line) continue;

    if (line.chargeCents !== null && line.chargeCents !== undefined) pageChargeCents += line.chargeCents;
    if (line.nonCoveredCents !== null && line.nonCoveredCents !== undefined) pageNonCovCents += line.nonCoveredCents;

    const desc = line.description || getRevenueDescription(line.revenueCode);
    const hcpcs = line.procCode
      ? `${line.procQualifier}:${line.procCode}${line.procModifiers?.length ? `:${line.procModifiers.join(':')}` : ''}`
      : (line.hcpcsRaw || '-');
    const unitsTxt = `${line.unitsRaw || '-'} ${line.unitType || ''}`.trim();
    const chgTxt = line.chargeCents !== null && line.chargeCents !== undefined ? formatUsd(line.chargeCents) : clipText(line.chargeRaw || 'INVALID', 14);
    const ncTxt = line.nonCoveredCents && line.nonCoveredCents > 0n
      ? formatUsd(line.nonCoveredCents)
      : (line.nonCoveredRaw ? clipText(line.nonCoveredRaw, 14) : '$0.00');

    const baseY = ry + 9.6;
    c.push(txtCmd('F3', 6.7, cols[0] + 4, baseY, clipText(line.revenueCode || '-', 4)));
    c.push(txtCmd('F3', 6.4, cols[1] + 3, baseY, clipText(desc, 38)));
    c.push(txtCmd('F3', 6.4, cols[2] + 3, baseY, clipText(hcpcs, 14)));
    c.push(txtCmd('F3', 6.4, cols[3] + 3, baseY, clipText(formatIsoDate(line.serviceDate), 10)));
    c.push(rightTxtCmd('F3', 6.4, cols[5] - 3, baseY, clipText(unitsTxt, 9)));
    c.push(rightTxtCmd('F3', 6.7, cols[6] - 3, baseY, clipText(chgTxt, 16)));
    c.push(rightTxtCmd('F3', 6.7, cols[7] - 3, baseY, clipText(ncTxt, 16)));
  }

  // Row 23: Reserved 0001 TOTALS summary bar (merged description span x 60..404 to prevent overflow)
  const totY = tblY + headH + bodyH;
  c.push('0.88 0.93 0.99 rg', rectCmd(L, totY, W, totalRowH, true));
  c.push('0.12 0.23 0.37 RG 0.7 w', rectCmd(L, totY, W, totalRowH, false));
  c.push(lineCmd(cols[1], totY, cols[1], totY + totalRowH));
  c.push(lineCmd(cols[5], totY, cols[5], totY + totalRowH));
  c.push(lineCmd(cols[6], totY, cols[6], totY + totalRowH));

  c.push('0.05 0.14 0.28 rg');
  c.push(txtCmd('F4', 7.3, cols[0] + 4, totY + 12.2, '0001'));
  const scopeLbl = claimTotalPages > 1
    ? `TOTALS (Claim Pg ${claimPageNum}/${claimTotalPages} | Page Sub: ${formatUsd(pageChargeCents)})`
    : `TOTALS (Claim Summary | Page Sub: ${formatUsd(pageChargeCents)})`;
  c.push(txtCmd('F2', 6.6, cols[1] + 4, totY + 8.5, clipText(scopeLbl, 74)));
  const sumNote = `Sum(SV203): ${formatUsd(claim.audit?.sumLinesCents ?? pageChargeCents)} | Page Non-Cov: ${formatUsd(pageNonCovCents)}`;
  c.push(txtCmd('F3', 6.1, cols[1] + 4, totY + 16.5, clipText(sumNote, 78)));

  const grandTotalTxt = claim.billedCents !== null ? formatUsd(claim.billedCents) : clipText(claim.billedRaw || 'INVALID', 16);
  const grandNcTxt = formatUsd(claim.audit?.sumNonCoveredCents ?? pageNonCovCents);
  c.push(rightTxtCmd('F4', 7.4, cols[6] - 3, totY + 12.5, clipText(grandTotalTxt, 16)));
  c.push(rightTxtCmd('F4', 7.0, cols[7] - 3, totY + 12.5, clipText(grandNcTxt, 16)));
}

export function buildUb04Pdf(claims, { maskIds = true } = {}) {
  const list = Array.isArray(claims) ? claims : [];
  if (list.length === 0) {
    throw new Error('Cannot render UB-04 (CMS-1450)-Compatible PDF with zero claims.');
  }

  const pageSpecs = [];
  for (const claim of list) {
    const lines = claim.services || [];
    const claimTotalPages = Math.max(1, Math.ceil(Math.max(1, lines.length) / LINES_PER_PAGE));
    for (let p = 0; p < claimTotalPages; p += 1) {
      pageSpecs.push({
        claim,
        pageLines: lines.slice(p * LINES_PER_PAGE, (p + 1) * LINES_PER_PAGE),
        startIndex: p * LINES_PER_PAGE,
        claimPageNum: p + 1,
        claimTotalPages
      });
    }
  }

  const totalPages = pageSpecs.length;
  const streams = pageSpecs.map((spec, idx) => {
    const c = ['0 0 0 RG 0 0 0 rg 0.6 w'];
    drawHeaderAndFooter(c, spec.claim, idx + 1, totalPages, maskIds);
    drawTopBlocks(c, spec.claim);
    drawRevenueTable(c, spec.claim, spec.pageLines, spec.startIndex, spec.claimPageNum, spec.claimTotalPages);
    drawBottomBlocks(c, spec.claim, maskIds);
    return c.join('\n');
  });

  return assemblePdf(streams);
}
