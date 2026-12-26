// HI (ICD-10-CM/POA, ICD-10-PCS, Condition/Occurrence/Value) & Loop 2400 SV2 Validators for 837I.

import {
  VALID_POA_CODES, VALID_SV2_UNIT_CODES, COND_OCC_VAL_CODE_RE,
  isValidIcd10Cm, isValidIcd10Pcs, validateRevenueCode, validateHcpcsComposite, isValidPositiveUnits
} from './ub04-spec.mjs';
import {
  formatUsd, isValidYmd, parseStrictNonNegativeCents, MAX_LINE_TYPICAL_CENTS
} from './cents.mjs';

export function validateHiCodes(claim, isInpatient, push) {
  // FL 66-70 Principal Diagnosis (HI*ABK) required
  if (!claim.principalDiag || !claim.principalDiag.code) {
    push('error', 'MISSING_PRINCIPAL_DIAG', 'FL 67 HI*ABK', claim.segIndex, 'Principal ICD-10-CM diagnosis (HI*ABK) is required.');
  } else {
    const pd = claim.principalDiag;
    if (!isValidIcd10Cm(pd.code)) {
      push('error', 'INVALID_ICD10_CM', 'FL 67 HI*ABK', pd.segIndex, `Principal diagnosis "${pd.code}" is not a valid decimal-free ICD-10-CM code (3-7 chars).`);
    }
    if (pd.poa && !VALID_POA_CODES.has(pd.poa)) {
      push('error', 'INVALID_POA_INDICATOR', 'FL 67 POA', pd.segIndex, `Principal diagnosis POA "${pd.poa}" is invalid (allowed: Y, N, U, W, 1).`);
    } else if (isInpatient && !pd.poa) {
      push('warning', 'MISSING_INPATIENT_POA', 'FL 67 POA', pd.segIndex, 'Inpatient claim principal diagnosis (HI*ABK) has no POA indicator (Y/N/U/W/1).');
    }
  }

  if (claim.admittingDiag?.code && !isValidIcd10Cm(claim.admittingDiag.code)) {
    push('error', 'INVALID_ADMITTING_DIAG', 'FL 69 HI*ABJ', claim.admittingDiag.segIndex, `Admitting diagnosis "${claim.admittingDiag.code}" is not a valid ICD-10-CM code.`);
  }

  for (const dx of claim.otherDiags || []) {
    if (!isValidIcd10Cm(dx.code)) {
      push('error', 'INVALID_OTHER_DIAG', 'FL 67A HI*ABF', dx.segIndex, `Secondary diagnosis "${dx.code}" is not a valid ICD-10-CM code.`);
    }
    if (dx.poa && !VALID_POA_CODES.has(dx.poa)) {
      push('error', 'INVALID_POA_INDICATOR', 'FL 67A POA', dx.segIndex, `Secondary diagnosis "${dx.code}" POA "${dx.poa}" is invalid (allowed: Y, N, U, W, 1).`);
    }
  }

  // FL 74 ICD-10-PCS Principal & Other Procedures (HI*BBR / HI*BBQ)
  if (claim.principalProc) {
    const pp = claim.principalProc;
    if (!isValidIcd10Pcs(pp.code)) {
      push('error', 'INVALID_ICD10_PCS', 'FL 74 HI*BBR', pp.segIndex, `Principal procedure "${pp.code}" must be a valid 7-character ICD-10-PCS code (no I/O).`);
    }
    if (pp.date && !isValidYmd(pp.date)) {
      push('error', 'INVALID_PROC_DATE', 'FL 74 HI*BBR', pp.segIndex, `Principal procedure date "${pp.date}" is not a valid CCYYMMDD date.`);
    }
  }
  for (const op of claim.otherProcs || []) {
    if (!isValidIcd10Pcs(op.code)) {
      push('error', 'INVALID_ICD10_PCS', 'FL 74A HI*BBQ', op.segIndex, `Other procedure "${op.code}" must be a valid 7-character ICD-10-PCS code (no I/O).`);
    }
    if (op.date && !isValidYmd(op.date)) {
      push('error', 'INVALID_PROC_DATE', 'FL 74A HI*BBQ', op.segIndex, `Other procedure date "${op.date}" is not a valid CCYYMMDD date.`);
    }
  }

  // FL 18-28 Condition Codes (HI*BG)
  for (const cc of claim.conditionCodes || []) {
    if (!COND_OCC_VAL_CODE_RE.test(cc.code)) {
      push('error', 'INVALID_CONDITION_CODE', 'FL 18-28 HI*BG', cc.segIndex, `Condition code "${cc.code}" must be 2 alphanumeric characters.`);
    }
  }

  // FL 31-34 Occurrence Codes (HI*BH)
  for (const oc of claim.occurrenceCodes || []) {
    if (!COND_OCC_VAL_CODE_RE.test(oc.code)) {
      push('error', 'INVALID_OCCURRENCE_CODE', 'FL 31-34 HI*BH', oc.segIndex, `Occurrence code "${oc.code}" must be 2 alphanumeric characters.`);
    }
    if (!oc.date || !isValidYmd(oc.date)) {
      push('error', 'INVALID_OCCURRENCE_DATE', 'FL 31-34 HI*BH', oc.segIndex, `Occurrence code "${oc.code}" requires a valid CCYYMMDD date (got "${oc.date || 'blank'}").`);
    }
  }

  // FL 39-41 Value Codes (HI*BE)
  for (const vc of claim.valueCodes || []) {
    if (!COND_OCC_VAL_CODE_RE.test(vc.code)) {
      push('error', 'INVALID_VALUE_CODE', 'FL 39-41 HI*BE', vc.segIndex, `Value code "${vc.code}" must be 2 alphanumeric characters.`);
    }
    const amt = parseStrictNonNegativeCents(vc.amountRaw, { label: `Value code ${vc.code} amount` });
    if (!amt.ok) {
      push('error', 'INVALID_VALUE_AMOUNT', 'FL 39-41 HI*BE', vc.segIndex, amt.error);
    } else {
      vc.amountCents = amt.cents;
    }
  }
}

export function validateSv2Lines(claim, push) {
  let sumChargesCents = 0n;
  let sumNonCoveredCents = 0n;
  let allLineChargesValid = true;

  if (!claim.services || claim.services.length === 0) {
    push('error', 'NO_REVENUE_LINES', '2400 SV2', claim.segIndex, 'Institutional claim contains zero SV2 revenue lines.');
    return { sumChargesCents, sumNonCoveredCents, allLineChargesValid: false };
  }

  for (const line of claim.services) {
    const tag = `Line ${line.lineNumber}`;
    const lineSeg = line.sv2SegIndex || line.segIndex || claim.segIndex;

    // SV201: FL 42 Revenue Code 0100-0999 (reject 0001 detail line)
    const revCheck = validateRevenueCode(line.revenueCode);
    if (!revCheck.ok) {
      push('error', revCheck.code, `FL 42 SV201 ${tag}`, lineSeg, revCheck.message);
    }

    // SV202: FL 44 HCPCS/CPT/HIPPS (optional, validated when present)
    if (line.hcpcsRaw) {
      const hCheck = validateHcpcsComposite(line.procQualifier, line.procCode);
      if (!hCheck.ok) {
        push('error', 'INVALID_SV202_HCPCS', `FL 44 SV202 ${tag}`, lineSeg, hCheck.error);
      }
    }

    // SV203: FL 47 Total Line Charge (strict positive BigInt cents)
    if (line.chargeCents === null) {
      allLineChargesValid = false;
      push('error', 'INVALID_SV203_CHARGE', `FL 47 SV203 ${tag}`, lineSeg, line.chargeError || `Invalid SV203 line charge "${line.chargeRaw}".`);
    } else {
      sumChargesCents += line.chargeCents;
      if (line.chargeCents > MAX_LINE_TYPICAL_CENTS) {
        push('warning', 'HIGH_LINE_CHARGE', `FL 47 SV203 ${tag}`, lineSeg, `Single revenue line charge ${formatUsd(line.chargeCents)} exceeds standard $999,999.99 single-line reference.`);
      }
    }

    // SV204 / SV205: FL 46 Units (UN or DA + positive numeric)
    if (!VALID_SV2_UNIT_CODES.has(line.unitType)) {
      push('error', 'INVALID_SV204_UNIT_TYPE', `FL 46 SV204 ${tag}`, lineSeg, `SV204 unit qualifier "${line.unitType || 'blank'}" must be "UN" (Units) or "DA" (Days).`);
    }
    if (!isValidPositiveUnits(line.unitsRaw)) {
      push('error', 'INVALID_SV205_UNITS', `FL 46 SV205 ${tag}`, lineSeg, `SV205 service units "${line.unitsRaw || 'blank'}" must be a positive number.`);
    }

    // SV207: FL 48 Non-Covered Charges (0 <= SV207 <= SV203)
    if (line.nonCoveredRaw) {
      if (line.nonCoveredCents === null) {
        push('error', 'INVALID_SV207_NONCOVERED', `FL 48 SV207 ${tag}`, lineSeg, line.nonCoveredError || `Invalid SV207 non-covered charge "${line.nonCoveredRaw}".`);
      } else {
        sumNonCoveredCents += line.nonCoveredCents;
        if (line.chargeCents !== null && line.nonCoveredCents > line.chargeCents) {
          push(
            'error',
            'SV207_EXCEEDS_SV203',
            `FL 48 SV207 ${tag}`,
            lineSeg,
            `Non-Covered charge ${formatUsd(line.nonCoveredCents)} exceeds line total charge ${formatUsd(line.chargeCents)}.`
          );
        }
      }
    }

    // DTP*472: FL 45 Line Service Date
    if (line.serviceDate && !isValidYmd(line.serviceDate)) {
      push('error', 'INVALID_SERVICE_DATE', `FL 45 DTP*472 ${tag}`, lineSeg, `Line service date "${line.serviceDate}" is not a valid CCYYMMDD date.`);
    }
  }

  return { sumChargesCents, sumNonCoveredCents, allLineChargesValid };
}
