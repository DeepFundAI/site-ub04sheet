// X12 837I (005010X223A2) & UB-04 (CMS-1450) Specification Validators.

import {
  EXPECTED_IMPL_REF, TOB_FACILITY_TYPES, TOB_CLASS_BY_FACILITY, INPATIENT_TOB_PREFIXES,
  VALID_TOB_FREQ_RE, ADMISSION_TYPES, VALID_ADMISSION_SOURCES, DISCHARGE_STATUS_CODES,
  VALID_POA_CODES, VALID_SV2_UNIT_CODES, REVENUE_CODE_DESCRIPTIONS
} from './ub04-spec-codes.mjs';

export {
  EXPECTED_IMPL_REF, TOB_FACILITY_TYPES, INPATIENT_TOB_PREFIXES, ADMISSION_TYPES,
  VALID_ADMISSION_SOURCES, DISCHARGE_STATUS_CODES, VALID_POA_CODES, VALID_SV2_UNIT_CODES,
  REVENUE_CODE_DESCRIPTIONS
};

export const ICD10_CM_RE = /^[A-TV-Z][0-9][0-9A-Z]{1,5}$/;
export const ICD10_PCS_RE = /^[0-9A-HJ-NP-Z]{7}$/;
export const HCPCS_CODE_RE = /^[A-Z0-9]{5}$/;
export const HCPCS_MODIFIER_RE = /^[A-Z0-9]{2}$/;
export const COND_OCC_VAL_CODE_RE = /^[A-Z0-9]{2}$/;

export function isValidNpiLuhn(npi) {
  const s = String(npi ?? '').trim();
  if (!/^\d{10}$/.test(s)) return false;
  if (s[0] !== '1' && s[0] !== '2') return false;
  const digits = `80840${s}`;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let v = Number.parseInt(digits[i], 10);
    if (alt) {
      v *= 2;
      if (v > 9) v -= 9;
    }
    sum += v;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidTaxId(tin) {
  return /^\d{9}$/.test(String(tin ?? '').trim());
}

export function validateTypeOfBill(facilityClass, billQualifier, frequencyCode) {
  const fc = String(facilityClass ?? '').trim();
  const qual = String(billQualifier ?? '').trim().toUpperCase();
  const freq = String(frequencyCode ?? '').trim().toUpperCase();
  const errors = [];

  if (qual !== 'A') {
    errors.push({
      code: 'INVALID_CLM05_2_QUAL',
      message: `CLM05-2 Facility Code Qualifier "${qual || 'blank'}" must be "A" (Uniform Billing Claim Form Bill Type) for 837I.`
    });
  }
  if (!/^\d{2}$/.test(fc)) {
    errors.push({
      code: 'INVALID_TOB_FACILITY_CLASS',
      message: `FL 4 Type of Bill prefix (CLM05-1) "${fc || 'blank'}" must be 2 digits (Facility Type + Classification).`
    });
  } else {
    const fac = fc[0];
    const cls = fc[1];
    if (!Object.prototype.hasOwnProperty.call(TOB_FACILITY_TYPES, fac)) {
      errors.push({
        code: 'INVALID_TOB_FACILITY_TYPE',
        message: `FL 4 Type of Bill facility digit "${fac}" in "${fc}" is invalid (allowed NUBC facility types: 1, 2, 3, 4, 7, 8).`
      });
    } else if (!TOB_CLASS_BY_FACILITY[fac].has(cls)) {
      errors.push({
        code: 'INVALID_TOB_CLASSIFICATION',
        message: `FL 4 Type of Bill classification "${cls}" is invalid for facility type "${fac}" (${TOB_FACILITY_TYPES[fac]}).`
      });
    }
  }

  if (!VALID_TOB_FREQ_RE.test(freq)) {
    errors.push({
      code: 'INVALID_TOB_FREQUENCY',
      message: `FL 4 Type of Bill frequency code (CLM05-3) "${freq || 'blank'}" must be a single NUBC frequency code (0-9 or A-Z).`
    });
  }

  const normalized4 = (/^\d{2}$/.test(fc) && VALID_TOB_FREQ_RE.test(freq)) ? `0${fc}${freq}` : `${fc}${freq}`;
  const isInpatient = INPATIENT_TOB_PREFIXES.has(fc);

  return { ok: errors.length === 0, normalized4, facilityClass: fc, frequencyCode: freq, isInpatient, errors };
}

export function normalizeTobInput(raw) {
  const s = String(raw ?? '').trim().toUpperCase();
  if (/^0\d{2}[0-9A-Z]$/.test(s)) return { ok: true, facilityClass: s.slice(1, 3), frequencyCode: s.slice(3, 4), raw: s };
  if (/^\d{2}[0-9A-Z]$/.test(s)) return { ok: true, facilityClass: s.slice(0, 2), frequencyCode: s.slice(2, 3), raw: s };
  return { ok: false, facilityClass: '', frequencyCode: '', raw: s };
}

export function isValidIcd10Cm(code) {
  const s = String(code ?? '').trim().toUpperCase();
  if (s.includes('.')) return false;
  return ICD10_CM_RE.test(s);
}

export function isValidIcd10Pcs(code) {
  return ICD10_PCS_RE.test(String(code ?? '').trim().toUpperCase());
}

export function validateRevenueCode(raw) {
  const s = String(raw ?? '').trim();
  if (s === '0001') {
    return { ok: false, code: 'REVENUE_CODE_0001_TOTAL_ONLY', message: 'Revenue Code "0001" is reserved for the UB-04 summary TOTALS row and cannot be billed as a detail SV2 service line.' };
  }
  if (!/^\d{4}$/.test(s)) {
    return { ok: false, code: 'INVALID_REVENUE_CODE', message: `SV201 Revenue Code "${s || 'blank'}" must be a 4-digit NUBC code between 0100 and 0999.` };
  }
  const n = Number.parseInt(s, 10);
  if (n < 100 || n > 999) {
    return { ok: false, code: 'INVALID_REVENUE_CODE', message: `SV201 Revenue Code "${s}" is out of range (allowed detail range: 0100-0999).` };
  }
  return { ok: true, code: null, message: null };
}

export function getRevenueDescription(code) {
  const s = String(code ?? '').trim();
  return REVENUE_CODE_DESCRIPTIONS[s] || `Institutional Revenue Code ${s || 'N/A'}`;
}

export function validateHcpcsComposite(qual, code) {
  const q = String(qual ?? '').trim().toUpperCase();
  const c = String(code ?? '').trim().toUpperCase();
  if (!q && !c) return { ok: true, error: null };
  if (q !== 'HC' && q !== 'HP') {
    return { ok: false, error: `SV202 qualifier "${q || 'blank'}" must be "HC" (HCPCS/CPT) or "HP" (HIPPS).` };
  }
  if (!HCPCS_CODE_RE.test(c)) {
    return { ok: false, error: `SV202 procedure/HIPPS code "${c || 'blank'}" must be exactly 5 alphanumeric characters.` };
  }
  return { ok: true, error: null };
}

export function isValidPositiveUnits(raw) {
  const s = String(raw ?? '').trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return false;
  return Number.parseFloat(s) > 0;
}

export function maskMemberId(id, masked = true) {
  const s = String(id ?? '').trim();
  if (!s) return '-';
  if (!masked) return s;
  if (s.length <= 4) return '****';
  return `${'*'.repeat(Math.min(6, s.length - 4))}${s.slice(-4)}`;
}
