// UB-04 (CMS-1450)-Compatible Header, Top FL 1-41 Blocks & Bottom FL 50-80 Blocks.

import { formatUsd, formatIsoDate } from './cents.mjs';
import { ADMISSION_TYPES, DISCHARGE_STATUS_CODES, maskMemberId } from './ub04-spec.mjs';
import { lineCmd, rectCmd, txtCmd, clipText, wrapTextLines } from './pdf-ub04-primitives.mjs';

export const L = 24;
export const R = 588;
export const W = R - L;

function formatAddr(p) {
  if (!p) return '-';
  const cityLine = [p.city, p.state, p.zip].filter(Boolean).join(' ');
  return [p.address1, cityLine].filter(Boolean).join(', ') || '-';
}

export function drawHeaderAndFooter(c, claim, pageNum, totalPages, maskIds) {
  c.push('0.91 0.94 0.99 rg', rectCmd(L, 18, W, 40, true), '0.12 0.23 0.37 RG 0.85 w', rectCmd(L, 18, W, 40, false));
  c.push('0.6 w', lineCmd(432, 18, 432, 58));
  c.push('0.09 0.19 0.33 rg');
  c.push(txtCmd('F2', 9.2, L + 7, 30, 'UB-04 (CMS-1450)-Compatible Institutional Claim Summary / Pre-Flight Review Copy'));
  c.push(txtCmd('F1', 6.5, L + 7, 42, 'NOT an Official NUBC/CMS Form - NOT affiliated with NUBC, AHA, or CMS - NOT a Clearinghouse Submission'));
  c.push(txtCmd('F1', 6.5, L + 7, 52, 'UB04Sheet Local (ub04.deepfundai.com) | X12 837I 005010X223A2 | 100% Browser RAM Only'));

  const statusTxt = claim.audit?.pass ? 'AUDIT: CLEAN' : `AUDIT: ${claim.audit?.errorCount || 0} ERR`;
  c.push(txtCmd('F2', 8.5, 439, 30, clipText(statusTxt, 22)));
  c.push(txtCmd('F3', 6.5, 439, 42, clipText(`FL4:${claim.tobNormalized4 || '-'} | ${claim.claimControl || '-'}`, 34)));
  c.push(txtCmd('F2', 7.6, 439, 53, `Page ${pageNum} of ${totalPages}`));

  // Bottom compliance footer
  c.push('0.15 0.22 0.30 RG 0.15 0.22 0.30 rg 0.6 w', lineCmd(L, 738, R, 738));
  c.push(txtCmd('F2', 6.9, L, 749, 'UB-04 (CMS-1450)-Compatible Pre-Flight Review Copy - NOT an Official NUBC/CMS Form - NOT a Clearinghouse Submission'));
  c.push(txtCmd('F1', 6.5, L, 761, 'NOT affiliated with or endorsed by NUBC (National Uniform Billing Committee), AHA, or CMS. Zero PHI uploaded - rendered 100% in browser RAM.'));
  const idMode = maskIds ? 'Masked Member ID' : 'Full Member ID';
  c.push(txtCmd('F1', 6.5, L, 772, `Subscriber ID mode: ${idMode} | Claim ${clipText(claim.claimControl, 26)} | FL 4 TOB ${claim.tobNormalized4 || '-'} | Page ${pageNum} of ${totalPages}`));
}

export function drawTopBlocks(c, claim) {
  // Row A: FL 1 Billing Provider | FL 3a/3b/5/56 | FL 4 TOB & FL 6 Statement Period (y 62..114)
  c.push('0 0 0 RG 0 0 0 rg 0.55 w', rectCmd(L, 62, W, 52, false), lineCmd(234, 62, 234, 114), lineCmd(422, 62, 422, 114));
  const bp = claim.billingProvider || {};
  c.push(txtCmd('F2', 6.4, L + 4, 71, 'FL 1 BILLING FACILITY / PROVIDER'));
  wrapTextLines(bp.lastOrOrg || '-', 34, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.6, L + 4, 81 + i * 8.5, ln)));
  wrapTextLines(formatAddr(bp), 36, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.2, L + 4, 99 + i * 8.2, ln)));

  c.push(txtCmd('F2', 6.4, 238, 71, 'FL 3a PAT CTRL / FL 3b MRN / FL 5 TAX'));
  c.push(txtCmd('F3', 6.6, 238, 82, clipText(`3a: ${claim.claimControl || '-'}`, 42)));
  c.push(txtCmd('F3', 6.6, 238, 93, clipText(`3b MRN: ${claim.mrn || '-'}`, 42)));
  c.push(txtCmd('F3', 6.3, 238, 105, clipText(`5 EIN: ${bp.taxId || '-'} | 56: ${bp.npi || '-'}`, 44)));

  c.push(txtCmd('F2', 6.4, 426, 71, 'FL 4 TYPE OF BILL / FL 6 STATEMENT'));
  const tobTag = claim.isInpatient ? 'Inpatient' : 'Outpatient/Other';
  c.push(txtCmd('F4', 7.4, 426, 83, clipText(`FL 4 TOB: ${claim.tobNormalized4 || '-'} (${tobTag})`, 26)));
  c.push(txtCmd('F3', 6.6, 426, 95, clipText(`FL 6 From: ${formatIsoDate(claim.statementFrom || claim.statementPeriodRaw)}`, 28)));
  c.push(txtCmd('F3', 6.6, 426, 106, clipText(`FL 6 Thru: ${formatIsoDate(claim.statementThrough)}`, 28)));

  // Row B: FL 8-9 Patient | FL 10-11 DOB/Sex | FL 12-17 Admission & Discharge (y 114..160)
  c.push('0 0 0 rg 0.55 w', rectCmd(L, 114, W, 46, false), lineCmd(250, 114, 250, 160), lineCmd(366, 114, 366, 160));
  c.push(txtCmd('F2', 6.4, L + 4, 123, 'FL 8-9 PATIENT NAME & ADDRESS'));
  wrapTextLines(claim.patientName || '-', 38, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.7, L + 4, 133 + i * 8.8, ln)));
  c.push(txtCmd('F3', 6.2, L + 4, 153, clipText(formatAddr(claim.patient), 42)));

  c.push(txtCmd('F2', 6.4, 254, 123, 'FL 10-11 DOB / SEX / REL'));
  c.push(txtCmd('F3', 6.7, 254, 136, `DOB: ${formatIsoDate(claim.patient?.dob)}`));
  c.push(txtCmd('F3', 6.7, 254, 149, `Sex: ${claim.patient?.gender || 'U'} | Rel: ${claim.patientRelCode || '18'}`));

  c.push(txtCmd('F2', 6.4, 370, 123, 'FL 12-17 ADMISSION & DISCHARGE (CL1 / DTP*435)'));
  const admTypeLbl = ADMISSION_TYPES[claim.admissionType] ? `${claim.admissionType}-${ADMISSION_TYPES[claim.admissionType]}` : (claim.admissionType || '-');
  c.push(txtCmd('F3', 6.3, 370, 136, clipText(`12 Admit: ${formatIsoDate(claim.admissionDateRaw)} | 14 Type: ${admTypeLbl}`, 54)));
  const disLbl = DISCHARGE_STATUS_CODES[claim.dischargeStatus] ? `${claim.dischargeStatus} (${DISCHARGE_STATUS_CODES[claim.dischargeStatus]})` : (claim.dischargeStatus || '-');
  c.push(txtCmd('F3', 6.3, 370, 149, clipText(`15 Src: ${claim.admissionSource || '-'} | 17 Stat: ${disLbl}`, 54)));

  // Row C: FL 18-28 Condition | FL 31-34 Occurrence | FL 39-41 Value Codes (y 160..204)
  c.push('0 0 0 rg 0.55 w', rectCmd(L, 160, W, 44, false), lineCmd(190, 160, 190, 204), lineCmd(388, 160, 388, 204));
  const condStr = (claim.conditionCodes || []).map((x) => x.code).join(', ') || 'None';
  const occStr = (claim.occurrenceCodes || []).map((x) => `${x.code}:${formatIsoDate(x.date)}`).join('; ') || 'None';
  const valStr = (claim.valueCodes || []).map((x) => `${x.code}=${x.amountCents !== undefined ? formatUsd(x.amountCents) : x.amountRaw}`).join('; ') || 'None';

  c.push(txtCmd('F2', 6.3, L + 4, 169, 'FL 18-28 CONDITION CODES (BG)'));
  wrapTextLines(condStr, 28, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.5, L + 4, 181 + i * 10, ln)));
  c.push(txtCmd('F2', 6.3, 194, 169, 'FL 31-34 OCCURRENCE CODES (BH)'));
  wrapTextLines(occStr, 34, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.5, 194, 181 + i * 10, ln)));
  c.push(txtCmd('F2', 6.3, 392, 169, 'FL 39-41 VALUE CODES (BE)'));
  wrapTextLines(valStr, 34, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.5, 392, 181 + i * 10, ln)));
}

export function drawBottomBlocks(c, claim, maskIds) {
  // Row D: FL 50 Payer & FL 58-62 Subscriber | FL 56/63 & Balance Check (y 556..608)
  c.push('0 0 0 rg 0.55 w', rectCmd(L, 556, W, 52, false), lineCmd(340, 556, 340, 608));
  c.push(txtCmd('F2', 6.4, L + 4, 565, 'FL 50 PAYER / FL 58-62 INSURED & MEMBER ID'));
  c.push(txtCmd('F3', 6.6, L + 4, 576, clipText(`FL 50 Payer: ${claim.payer?.lastOrOrg || '-'} (ID: ${claim.payer?.id || '-'})`, 56)));
  const subName = `${claim.subscriber?.lastOrOrg || '-'}, ${claim.subscriber?.first || ''}`.replace(/,\s*$/, '');
  c.push(txtCmd('F3', 6.6, L + 4, 588, clipText(`FL 58 Insured: ${subName} | FL 62 Grp: ${claim.subscriberMeta?.groupNumber || '-'}`, 56)));
  c.push(txtCmd('F3', 6.6, L + 4, 600, clipText(`FL 60 Cert/ID: ${maskMemberId(claim.subscriber?.id, maskIds)} | Filing: ${claim.subscriberMeta?.filingIndicator || 'CI'}`, 56)));

  c.push(txtCmd('F2', 6.4, 344, 565, 'FL 56 NPI / FL 63 PRIOR AUTH / CENT BALANCE'));
  c.push(txtCmd('F3', 6.4, 344, 576, clipText(`FL 56 NPI: ${claim.billingProvider?.npi || '-'} | FL 5 EIN: ${claim.billingProvider?.taxId || '-'}`, 58)));
  c.push(txtCmd('F3', 6.4, 344, 588, clipText(`FL 63 Prior Auth: ${claim.priorAuthNumber || '-'} | Audit: ${claim.audit?.pass ? 'CLEAN' : `${claim.audit?.errorCount} ERR`}`, 58)));
  const clmTxt = claim.billedCents !== null ? formatUsd(claim.billedCents) : 'INVALID';
  const sumTxt = claim.audit?.sumLinesCents !== undefined ? formatUsd(claim.audit.sumLinesCents) : '-';
  c.push(txtCmd('F4', 6.4, 344, 600, clipText(`CLM02: ${clmTxt} | Sum: ${sumTxt}`, 58)));

  // Row E: FL 66-70 ICD-10-CM + POA | FL 74 ICD-10-PCS (y 608..678)
  c.push('0 0 0 rg 0.55 w', rectCmd(L, 608, W, 70, false), lineCmd(364, 608, 364, 678));
  c.push(txtCmd('F2', 6.4, L + 4, 617, 'FL 66-70 ICD-10-CM DIAGNOSES & POA (ABK / ABJ / ABF)'));
  const pd = claim.principalDiag;
  const pdStr = pd?.code ? `${pd.code}${pd.poa ? ` [POA:${pd.poa}]` : ''}` : 'MISSING';
  const adStr = claim.admittingDiag?.code || '-';
  c.push(txtCmd('F4', 6.8, L + 4, 629, clipText(`FL 67 Principal: ${pdStr} | FL 69 Admit: ${adStr}`, 58)));
  const otherDxStr = (claim.otherDiags || []).map((d) => `${d.code}${d.poa ? `(${d.poa})` : ''}`).join(', ') || 'None';
  wrapTextLines(`FL 67A-Q Other: ${otherDxStr}`, 60, 3).forEach((ln, i) => c.push(txtCmd('F3', 6.5, L + 4, 642 + i * 11, ln)));

  c.push(txtCmd('F2', 6.4, 368, 617, 'FL 74 ICD-10-PCS PROCEDURES (BBR / BBQ)'));
  const pp = claim.principalProc;
  const ppStr = pp?.code ? `${pp.code}${pp.date ? ` (${formatIsoDate(pp.date)})` : ''}` : 'None';
  c.push(txtCmd('F4', 6.8, 368, 629, clipText(`FL 74 Prin: ${ppStr}`, 36)));
  const otherPcsStr = (claim.otherProcs || []).map((p) => `${p.code}${p.date ? `(${formatIsoDate(p.date)})` : ''}`).join(', ') || 'None';
  wrapTextLines(`FL 74A-E Other: ${otherPcsStr}`, 38, 3).forEach((ln, i) => c.push(txtCmd('F3', 6.5, 368, 642 + i * 11, ln)));

  // Row F: FL 76 Attending / FL 77 Operating | FL 80 Remarks (y 678..732)
  c.push('0 0 0 rg 0.55 w', rectCmd(L, 678, W, 54, false), lineCmd(306, 678, 306, 732));
  c.push(txtCmd('F2', 6.4, L + 4, 687, 'FL 76 ATTENDING PROVIDER (2310A) / FL 77 OPERATING'));
  const att = claim.attendingProvider || {};
  const attName = att.lastOrOrg ? `${att.lastOrOrg}${att.first ? `, ${att.first}` : ''} (NPI: ${att.npi || '-'})` : 'Not Reported';
  wrapTextLines(`FL 76: ${attName}`, 48, 2).forEach((ln, i) => c.push(txtCmd('F3', 6.6, L + 4, 699 + i * 10, ln)));
  const op = claim.operatingProvider || {};
  const opName = op.lastOrOrg ? `${op.lastOrOrg}${op.first ? `, ${op.first}` : ''} (NPI: ${op.npi || '-'})` : 'None';
  c.push(txtCmd('F3', 6.5, L + 4, 723, clipText(`FL 77: ${opName}`, 48)));

  c.push(txtCmd('F2', 6.4, 310, 687, 'FL 80 REMARKS (LOOP 2300 NTE)'));
  const remarkStr = (claim.notes || []).join(' | ') || 'None';
  wrapTextLines(remarkStr, 48, 3).forEach((ln, i) => c.push(txtCmd('F3', 6.5, 310, 699 + i * 10.5, ln)));
}
