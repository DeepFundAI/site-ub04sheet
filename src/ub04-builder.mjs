// Tab 2 Strict Zero-Fallback Form -> X12 837I (005010X223A2) Builder.

import {
  ADMISSION_TYPES, VALID_ADMISSION_SOURCES, DISCHARGE_STATUS_CODES, VALID_POA_CODES, VALID_SV2_UNIT_CODES,
  HCPCS_MODIFIER_RE, isValidNpiLuhn, isValidTaxId, normalizeTobInput, validateTypeOfBill,
  isValidIcd10Cm, isValidIcd10Pcs, validateRevenueCode, validateHcpcsComposite, isValidPositiveUnits
} from './ub04-spec.mjs';
import {
  parseStrictPositiveCents, parseStrictNonNegativeCents, isValidYmd, normalizeDateInput, MAX_CLAIM_TOTAL_CENTS
} from './cents.mjs';
import { build837IFromClaims } from './ub04-builder-edi.mjs';

export { build837IFromClaims };

export function build837IFromForm(input) {
  const errors = [];
  const reqStr = (val, label) => {
    const s = String(val ?? '').trim();
    if (!s) errors.push(`${label} is required.`);
    return s;
  };

  const billingName = reqStr(input.billingName, 'FL 1 Billing Facility Name');
  const billingNpi = reqStr(input.billingNpi, 'FL 56 Billing NPI');
  if (billingNpi && !isValidNpiLuhn(billingNpi)) errors.push(`Billing NPI "${billingNpi}" fails CMS 80840-Luhn validation.`);
  const billingTin = reqStr(input.billingTin, 'FL 5 Federal Tax ID (EIN)');
  if (billingTin && !isValidTaxId(billingTin)) errors.push(`Federal Tax ID "${billingTin}" must be exactly 9 digits.`);

  const attendingLast = String(input.attendingLast ?? '').trim();
  const attendingFirst = String(input.attendingFirst ?? '').trim();
  const attendingNpi = String(input.attendingNpi ?? '').trim();
  if (attendingLast && !attendingNpi) errors.push('FL 76 Attending Provider NPI is required when Attending Last Name is entered.');
  if (attendingNpi && !attendingLast) errors.push('FL 76 Attending Provider Last Name is required when Attending NPI is entered.');
  if (attendingNpi && !isValidNpiLuhn(attendingNpi)) errors.push(`FL 76 Attending NPI "${attendingNpi}" fails CMS 80840-Luhn validation.`);

  const payerName = reqStr(input.payerName, 'FL 50 Payer Name');
  const payerId = reqStr(input.payerId, 'Payer ID');
  const subLast = reqStr(input.subscriberLast, 'FL 8/58 Patient/Subscriber Last Name');
  const subFirst = reqStr(input.subscriberFirst, 'FL 8/58 Patient/Subscriber First Name');
  const subId = reqStr(input.subscriberId, 'FL 60 Subscriber Member ID');
  const subDob = normalizeDateInput(input.subscriberDob);
  if (subDob && !isValidYmd(subDob)) errors.push(`FL 10 Patient DOB "${input.subscriberDob}" must be valid YYYY-MM-DD or CCYYMMDD.`);

  const claimId = reqStr(input.claimControl, 'FL 3a Patient Control Number');
  const tobRaw = reqStr(input.typeOfBill, 'FL 4 Type of Bill');
  const normTob = normalizeTobInput(tobRaw);
  const { facilityClass, frequencyCode } = normTob;
  const tobRes = normTob.ok
    ? validateTypeOfBill(facilityClass, 'A', frequencyCode)
    : {
        ok: false, normalized4: tobRaw, facilityClass: '', frequencyCode: '', isInpatient: false,
        errors: [{ code: 'INVALID_TOB_FORMAT', message: `FL 4 Type of Bill "${tobRaw}" must be 3 chars (e.g. 111, 131) or 4 chars with leading 0 (e.g. 0111, 0117, 0138).` }]
      };
  if (tobRaw && !tobRes.ok) {
    for (const te of tobRes.errors) errors.push(te.message);
  }

  const stmtFrom = normalizeDateInput(input.statementFrom);
  const stmtThrough = normalizeDateInput(input.statementThrough);
  if (!stmtFrom || !isValidYmd(stmtFrom)) errors.push(`FL 6 Statement From Date "${input.statementFrom || ''}" must be a valid date.`);
  if (!stmtThrough || !isValidYmd(stmtThrough)) errors.push(`FL 6 Statement Through Date "${input.statementThrough || ''}" must be a valid date.`);
  if (stmtFrom && stmtThrough && isValidYmd(stmtFrom) && isValidYmd(stmtThrough) && stmtFrom > stmtThrough) {
    errors.push(`FL 6 Statement From Date (${stmtFrom}) cannot be after Through Date (${stmtThrough}).`);
  }

  const admitDate = normalizeDateInput(input.admissionDate);
  const admitType = String(input.admissionType ?? '').trim().toUpperCase();
  const admitSource = String(input.admissionSource ?? '').trim().toUpperCase();
  const dischargeStatus = String(input.dischargeStatus ?? '').trim().toUpperCase();

  if (tobRes.isInpatient) {
    if (!admitDate || !isValidYmd(admitDate)) errors.push(`FL 12 Admission Date "${input.admissionDate || ''}" is required for inpatient TOB ${tobRes.normalized4}.`);
    if (!Object.prototype.hasOwnProperty.call(ADMISSION_TYPES, admitType)) errors.push(`FL 14 Admission Type "${admitType || 'blank'}" is required for inpatient TOB (1, 2, 3, 4, 5, 9).`);
    if (!VALID_ADMISSION_SOURCES.has(admitSource)) errors.push(`FL 15 Admission Source "${admitSource || 'blank'}" is required for inpatient TOB (1-9, A-F).`);
    if (!Object.prototype.hasOwnProperty.call(DISCHARGE_STATUS_CODES, dischargeStatus)) errors.push(`FL 17 Discharge Status "${dischargeStatus || 'blank'}" must be a valid 2-digit NUBC code.`);
  } else {
    if (admitDate && !isValidYmd(admitDate)) errors.push(`FL 12 Admission Date "${input.admissionDate}" is not a valid date.`);
    if (admitType && !Object.prototype.hasOwnProperty.call(ADMISSION_TYPES, admitType)) {
      errors.push(`FL 14 Admission Type "${admitType}" is invalid (allowed: 1, 2, 3, 4, 5, 9).`);
    }
    if (admitSource && !VALID_ADMISSION_SOURCES.has(admitSource)) {
      errors.push(`FL 15 Admission Source "${admitSource}" is invalid (allowed: 1-9, A-F).`);
    }
    if (dischargeStatus && !Object.prototype.hasOwnProperty.call(DISCHARGE_STATUS_CODES, dischargeStatus)) {
      errors.push(`FL 17 Discharge Status "${dischargeStatus}" is not a valid 2-digit NUBC code.`);
    }
  }

  const prinDx = reqStr(input.principalDiag, 'FL 67 Principal ICD-10-CM').toUpperCase();
  const prinPoa = String(input.principalPoa ?? '').trim().toUpperCase();
  if (prinDx && !isValidIcd10Cm(prinDx)) errors.push(`FL 67 Principal ICD-10-CM "${prinDx}" is invalid (3-7 chars, no decimal).`);
  if (prinPoa && !VALID_POA_CODES.has(prinPoa)) errors.push(`FL 67 Principal POA "${prinPoa}" must be Y, N, U, W, or 1.`);

  const otherDiags = [];
  const otherDxRaw = String(input.otherDiags ?? '').trim();
  if (otherDxRaw) {
    for (const token of otherDxRaw.split(/[,\s]+/).filter(Boolean)) {
      const [codeRaw, poaRaw = ''] = token.toUpperCase().split(':');
      if (!isValidIcd10Cm(codeRaw)) errors.push(`FL 67A Secondary ICD-10-CM "${codeRaw}" is invalid.`);
      if (poaRaw && !VALID_POA_CODES.has(poaRaw)) errors.push(`FL 67A Secondary diagnosis "${codeRaw}" POA "${poaRaw}" must be Y, N, U, W, or 1.`);
      otherDiags.push({ qual: 'ABF', code: codeRaw, poa: poaRaw });
    }
  }

  let principalProc = null;
  const pcsCode = String(input.principalPcs ?? '').trim().toUpperCase();
  const pcsDate = normalizeDateInput(input.principalPcsDate);
  if (pcsCode) {
    if (!isValidIcd10Pcs(pcsCode)) errors.push(`FL 74 Principal ICD-10-PCS "${pcsCode}" must be 7 valid characters (no I/O).`);
    if (pcsDate && !isValidYmd(pcsDate)) errors.push(`FL 74 Procedure Date "${input.principalPcsDate}" must be a valid date.`);
    principalProc = { qual: 'BBR', code: pcsCode, dateQual: pcsDate ? 'D8' : '', date: pcsDate };
  }

  const rawLines = Array.isArray(input.lines) ? input.lines : [];
  if (rawLines.length === 0) errors.push('At least one FL 42-48 Revenue Line is required.');

  const services = [];
  let sumCents = 0n;
  rawLines.forEach((row, idx) => {
    const num = idx + 1;
    const rev = String(row.revenueCode ?? '').trim();
    const revCheck = validateRevenueCode(rev);
    if (!revCheck.ok) errors.push(`Line ${num}: ${revCheck.message}`);

    const hcpcsStr = String(row.hcpcs ?? '').trim().toUpperCase();
    let procQualifier = '';
    let procCode = '';
    let procModifiers = [];
    if (hcpcsStr) {
      if (hcpcsStr.includes(':')) {
        const parts = hcpcsStr.split(':').map((x) => x.trim());
        procQualifier = parts[0] || '';
        procCode = parts[1] || '';
        procModifiers = parts.slice(2);
      } else {
        procQualifier = 'HC';
        procCode = hcpcsStr;
      }
      const hCheck = validateHcpcsComposite(procQualifier, procCode);
      if (!hCheck.ok) errors.push(`Line ${num}: ${hCheck.error}`);
      if (procModifiers.length > 4) {
        errors.push(`Line ${num}: SV202 supports at most 4 procedure modifiers (got ${procModifiers.length}).`);
      }
      for (const mod of procModifiers) {
        if (!HCPCS_MODIFIER_RE.test(mod)) {
          errors.push(`Line ${num}: SV202 procedure modifier "${mod || 'blank'}" must be 2 alphanumeric characters.`);
        }
      }
    }

    const dos = normalizeDateInput(row.serviceDate);
    if (!dos || !isValidYmd(dos)) errors.push(`Line ${num}: FL 45 Service Date "${row.serviceDate || ''}" must be a valid date.`);

    const unitType = String(row.unitType ?? 'UN').trim().toUpperCase() || 'UN';
    if (!VALID_SV2_UNIT_CODES.has(unitType)) errors.push(`Line ${num}: FL 46 Unit Type "${unitType}" must be UN or DA.`);
    const unitsRaw = String(row.units ?? '').trim();
    if (!isValidPositiveUnits(unitsRaw)) errors.push(`Line ${num}: FL 46 Units "${unitsRaw}" must be a positive number.`);

    const chgRes = parseStrictPositiveCents(row.charge, { maxCents: MAX_CLAIM_TOTAL_CENTS, label: `Line ${num} Charge` });
    if (!chgRes.ok) errors.push(chgRes.error);
    else sumCents += chgRes.cents;

    const ncRaw = String(row.nonCovered ?? '').trim();
    let nonCoveredCents = 0n;
    if (ncRaw) {
      const ncRes = parseStrictNonNegativeCents(ncRaw, { maxCents: MAX_CLAIM_TOTAL_CENTS, label: `Line ${num} Non-Covered` });
      if (!ncRes.ok) errors.push(ncRes.error);
      else {
        nonCoveredCents = ncRes.cents;
        if (chgRes.ok && nonCoveredCents > chgRes.cents) {
          errors.push(`Line ${num}: FL 48 Non-Covered (${ncRaw}) cannot exceed FL 47 Charge (${row.charge}).`);
        }
      }
    }

    services.push({
      lineNumber: String(num), revenueCode: rev, procQualifier, procCode, procModifiers,
      chargeCents: chgRes.cents, chargeRaw: String(row.charge ?? ''),
      unitType, unitsRaw, nonCoveredCents, nonCoveredRaw: ncRaw, serviceDate: dos
    });
  });

  if (sumCents > MAX_CLAIM_TOTAL_CENTS) errors.push('Total institutional claim charge exceeds $99,999,999.99 limit.');
  if (errors.length > 0) return { ok: false, errors, ediText: '', claim: null };

  const claim = {
    claimControl: claimId, mrn: String(input.mrn ?? '').trim(), priorAuthNumber: String(input.priorAuth ?? '').trim(),
    billedCents: sumCents,
    tobFacilityClass: facilityClass, tobBillQualifier: 'A', tobFrequencyCode: frequencyCode,
    statementPeriodQual: 'RD8', statementPeriodRaw: `${stmtFrom}-${stmtThrough}`,
    admissionDateQual: admitDate ? 'D8' : '', admissionDateRaw: admitDate,
    cl1Present: Boolean(admitType || admitSource || dischargeStatus),
    admissionType: admitType, admissionSource: admitSource, dischargeStatus,
    principalDiag: { qual: 'ABK', code: prinDx, poa: prinPoa },
    admittingDiag: null, otherDiags, principalProc, otherProcs: [],
    conditionCodes: [], occurrenceCodes: [], valueCodes: [],
    notes: String(input.remarks ?? '').trim() ? [String(input.remarks).trim()] : [],
    billingProvider: {
      lastOrOrg: billingName, npi: billingNpi, taxId: billingTin, taxIdType: 'EIN',
      address1: String(input.billingAddress ?? '').trim(), city: String(input.billingCity ?? '').trim(),
      state: String(input.billingState ?? '').trim(), zip: String(input.billingZip ?? '').trim()
    },
    attendingProvider: attendingLast ? { lastOrOrg: attendingLast, first: attendingFirst, npi: attendingNpi } : {},
    payer: { lastOrOrg: payerName, id: payerId },
    subscriber: { lastOrOrg: subLast, first: subFirst, id: subId, dob: subDob, gender: String(input.subscriberGender ?? 'U').trim() || 'U' },
    subscriberMeta: { payerSeq: 'P', relCode: '18', groupNumber: String(input.groupNumber ?? '').trim(), filingIndicator: 'CI' },
    patientRelCode: '18',
    services
  };

  const ediText = build837IFromClaims([claim], { verify: true });
  return { ok: true, errors: [], ediText, claim };
}
