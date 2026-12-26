// Full X12 837I (005010X223A2) Institutional Scrubber: Envelope, NPI, TOB, Statement Period, Inpatient CL1, HI & SV2.

import { parse837I } from './x12-837i-parser.mjs';
import { formatUsd, isValidYmd, isValidDtpDateOrDateTime, parseRd8Range } from './cents.mjs';
import {
  ADMISSION_TYPES, VALID_ADMISSION_SOURCES, DISCHARGE_STATUS_CODES,
  isValidNpiLuhn, isValidTaxId, validateTypeOfBill
} from './ub04-spec.mjs';
import { validateHiCodes, validateSv2Lines } from './ub04-validator-hi-sv2.mjs';

export const UB04_LINES_PER_PAGE = 22;

export function validateInstitutionalClaim(claim) {
  const issues = [];
  const push = (severity, code, field, segIndex, message) => {
    issues.push({ severity, code, field, segIndex: segIndex || claim.segIndex, claimControl: claim.claimControl || '(blank)', message });
  };

  if (!claim.claimControl) {
    push('error', 'EMPTY_CLM01', 'FL 3a CLM01', claim.segIndex, 'Patient Control Number (CLM01) is blank.');
  }
  if (claim.billedCents === null) {
    push('error', 'INVALID_CLM02', 'CLM02', claim.segIndex, claim.billedError || `Invalid CLM02 total charge "${claim.billedRaw}".`);
  }

  // FL 56 Billing Provider NPI & FL 5 Federal Tax ID (2010AA)
  if (!claim.billingProvider?.lastOrOrg) {
    push('error', 'MISSING_BILLING_NAME', 'FL 1 2010AA NM1*85', claim.segIndex, 'Billing Facility / Provider name is missing.');
  }
  if (!claim.billingProvider?.npi) {
    push('error', 'MISSING_BILLING_NPI', 'FL 56 2010AA NM109', claim.segIndex, 'Billing Provider 10-digit NPI is missing.');
  } else if (!isValidNpiLuhn(claim.billingProvider.npi)) {
    push('error', 'INVALID_BILLING_NPI', 'FL 56 2010AA NM109', claim.segIndex, `Billing NPI "${claim.billingProvider.npi}" fails CMS 80840-Luhn check.`);
  }
  if (!claim.billingProvider?.taxId) {
    push('error', 'MISSING_TAX_ID', 'FL 5 2010AA REF*EI', claim.segIndex, 'Billing Provider 9-digit Federal Tax ID (REF*EI) is missing.');
  } else if (!isValidTaxId(claim.billingProvider.taxId)) {
    push('error', 'INVALID_TAX_ID', 'FL 5 2010AA REF*EI', claim.segIndex, `Billing Tax ID "${claim.billingProvider.taxId}" must be exactly 9 digits.`);
  }

  // FL 76 Attending Provider NPI (2310A NM1*71)
  if (claim.attendingProvider?.npi && !isValidNpiLuhn(claim.attendingProvider.npi)) {
    push('error', 'INVALID_ATTENDING_NPI', 'FL 76 2310A NM1*71', claim.segIndex, `Attending Provider NPI "${claim.attendingProvider.npi}" fails CMS 80840-Luhn check.`);
  }

  // Subscriber / Patient / Payer
  if (!claim.subscriber?.lastOrOrg) {
    push('error', 'MISSING_SUBSCRIBER', 'FL 58 2010BA NM1*IL', claim.segIndex, 'Subscriber last name is missing.');
  }
  if (!claim.subscriber?.id) {
    push('error', 'MISSING_SUBSCRIBER_ID', 'FL 60 2010BA NM109', claim.segIndex, 'Subscriber Member ID is missing.');
  }
  if (!claim.payer?.lastOrOrg) {
    push('error', 'MISSING_PAYER', 'FL 50 2010BB NM1*PR', claim.segIndex, 'Destination Institutional Payer name is missing.');
  }
  if (claim.patient?.dob && !isValidYmd(claim.patient.dob)) {
    push('error', 'INVALID_PATIENT_DOB', 'FL 10 DMG02', claim.segIndex, `Patient DOB "${claim.patient.dob}" is not a valid CCYYMMDD date.`);
  }

  // FL 4 Type of Bill (CLM05-1 + CLM05-2==='A' + CLM05-3)
  const tobRes = validateTypeOfBill(claim.tobFacilityClass, claim.tobBillQualifier, claim.tobFrequencyCode);
  claim.tobNormalized4 = tobRes.normalized4;
  claim.isInpatient = tobRes.isInpatient;
  for (const te of tobRes.errors) {
    push('error', te.code, 'FL 4 CLM05', claim.segIndex, te.message);
  }

  // FL 6 Statement Covers Period (DTP*434*RD8*YYYYMMDD-YYYYMMDD)
  if (!claim.statementPeriodRaw) {
    push('error', 'MISSING_STATEMENT_PERIOD', 'FL 6 DTP*434', claim.segIndex, 'Statement Covers Period (DTP*434*RD8) is required.');
  } else {
    if (claim.statementPeriodQual !== 'RD8') {
      push('error', 'INVALID_DTP434_QUAL', 'FL 6 DTP*434', claim.statementSegIndex, `DTP*434 format qualifier "${claim.statementPeriodQual || 'blank'}" must be "RD8".`);
    }
    const rd8 = parseRd8Range(claim.statementPeriodRaw);
    if (!rd8.ok) {
      push('error', 'INVALID_STATEMENT_PERIOD', 'FL 6 DTP*434', claim.statementSegIndex, rd8.error);
    } else {
      claim.statementFrom = rd8.from;
      claim.statementThrough = rd8.through;
    }
  }

  // FL 12-17 Inpatient Mandatory Linkage (11x / 12x / 18x / 21x -> CL1 + DTP*435)
  if (tobRes.isInpatient) {
    if (!claim.admissionDateRaw) {
      push('error', 'MISSING_INPATIENT_ADMIT_DATE', 'FL 12 DTP*435', claim.segIndex, `Inpatient TOB ${tobRes.normalized4} requires Admission Date/Time (DTP*435).`);
    } else if (!isValidDtpDateOrDateTime(claim.admissionDateRaw)) {
      push('error', 'INVALID_ADMIT_DATE', 'FL 12 DTP*435', claim.admissionSegIndex, `Admission Date/Time "${claim.admissionDateRaw}" must be valid CCYYMMDD or CCYYMMDDHHMM.`);
    }

    if (!claim.cl1Present) {
      push('error', 'MISSING_INPATIENT_CL1', 'FL 14-17 CL1', claim.segIndex, `Inpatient TOB ${tobRes.normalized4} requires CL1 (Admission Type, Admission Source & Discharge Status).`);
    } else {
      if (!Object.prototype.hasOwnProperty.call(ADMISSION_TYPES, claim.admissionType)) {
        push('error', 'INVALID_CL101_ADMIT_TYPE', 'FL 14 CL101', claim.cl1SegIndex, `Admission Type "${claim.admissionType || 'blank'}" is invalid (allowed: 1, 2, 3, 4, 5, 9).`);
      }
      if (!VALID_ADMISSION_SOURCES.has(claim.admissionSource)) {
        push('error', 'INVALID_CL102_ADMIT_SOURCE', 'FL 15 CL102', claim.cl1SegIndex, `Admission Source "${claim.admissionSource || 'blank'}" is invalid (allowed: 1-9, A-F).`);
      }
      if (!Object.prototype.hasOwnProperty.call(DISCHARGE_STATUS_CODES, claim.dischargeStatus)) {
        push('error', 'INVALID_CL103_DISCHARGE', 'FL 17 CL103', claim.cl1SegIndex, `Discharge Status "${claim.dischargeStatus || 'blank'}" must be a valid 2-digit NUBC status code (e.g. 01, 02, 03, 06, 20, 30).`);
      }
    }
  } else {
    if (claim.admissionDateRaw && !isValidDtpDateOrDateTime(claim.admissionDateRaw)) {
      push('error', 'INVALID_ADMIT_DATE', 'FL 12 DTP*435', claim.admissionSegIndex, `Admission Date/Time "${claim.admissionDateRaw}" must be valid CCYYMMDD or CCYYMMDDHHMM.`);
    }
    if (claim.cl1Present) {
      if (claim.admissionType && !Object.prototype.hasOwnProperty.call(ADMISSION_TYPES, claim.admissionType)) {
        push('error', 'INVALID_CL101_ADMIT_TYPE', 'FL 14 CL101', claim.cl1SegIndex, `Admission Type "${claim.admissionType}" is invalid (allowed: 1, 2, 3, 4, 5, 9).`);
      }
      if (claim.admissionSource && !VALID_ADMISSION_SOURCES.has(claim.admissionSource)) {
        push('error', 'INVALID_CL102_ADMIT_SOURCE', 'FL 15 CL102', claim.cl1SegIndex, `Admission Source "${claim.admissionSource}" is invalid (allowed: 1-9, A-F).`);
      }
      if (claim.dischargeStatus && !Object.prototype.hasOwnProperty.call(DISCHARGE_STATUS_CODES, claim.dischargeStatus)) {
        push('error', 'INVALID_CL103_DISCHARGE', 'FL 17 CL103', claim.cl1SegIndex, `Discharge Status "${claim.dischargeStatus}" is not a valid 2-digit NUBC status code.`);
      }
    }
  }

  // HI Diagnoses, POA, PCS, Condition/Occurrence/Value & Loop 2400 SV2 Revenue Lines
  validateHiCodes(claim, tobRes.isInpatient, push);
  const { sumChargesCents, sumNonCoveredCents, allLineChargesValid } = validateSv2Lines(claim, push);

  // Exact BigInt cent balancing: CLM02 === Sum(SV203)
  let varianceCents = null;
  if (claim.billedCents !== null && allLineChargesValid) {
    varianceCents = claim.billedCents - sumChargesCents;
    if (varianceCents !== 0n) {
      push(
        'error',
        'CLM02_BALANCE_MISMATCH',
        'CLM02 vs Sum(SV203)',
        claim.segIndex,
        `Claim total CLM02 (${formatUsd(claim.billedCents)}) does not equal Sum(SV203) (${formatUsd(sumChargesCents)}); variance ${formatUsd(varianceCents)}.`
      );
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    claimControl: claim.claimControl,
    sumLinesCents: sumChargesCents,
    sumNonCoveredCents,
    varianceCents,
    errorCount,
    warningCount,
    pass: errorCount === 0,
    issues
  };
}

export function validate837IText(rawText) {
  const parsed = parse837I(rawText);
  const claims = [];
  const cleanClaims = [];
  const rejectedClaims = [];
  let totalBilledCents = 0n;
  let totalServiceLines = 0;

  for (const claim of parsed.claims) {
    const audit = validateInstitutionalClaim(claim);
    const pageCount = Math.max(1, Math.ceil(Math.max(1, claim.services.length) / UB04_LINES_PER_PAGE));
    const enriched = { ...claim, audit, pageCount };
    claims.push(enriched);
    if (!parsed.envelopeFatal && audit.pass) cleanClaims.push(enriched);
    else rejectedClaims.push(enriched);
    if (claim.billedCents !== null) totalBilledCents += claim.billedCents;
    totalServiceLines += claim.services.length;
  }

  const allIssues = [
    ...parsed.envelopeIssues.map((i) => ({ ...i, claimControl: 'ENVELOPE' })),
    ...claims.flatMap((c) => c.audit.issues)
  ];
  const errorCount = allIssues.filter((i) => i.severity === 'error').length;
  const warningCount = allIssues.filter((i) => i.severity === 'warning').length;

  return {
    ok: !parsed.envelopeFatal && errorCount === 0 && claims.length > 0,
    envelopeFatal: parsed.envelopeFatal,
    wrongTransaction: Boolean(parsed.wrongTransaction),
    delimiters: parsed.delimiters,
    segments: parsed.segments,
    claims,
    cleanClaims,
    rejectedClaims,
    allIssues,
    totals: {
      claimCount: claims.length,
      cleanCount: cleanClaims.length,
      rejectedCount: rejectedClaims.length,
      serviceLineCount: totalServiceLines,
      totalBilledCents,
      errorCount,
      warningCount
    }
  };
}
