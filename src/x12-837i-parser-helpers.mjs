// Data constructors, party/address helpers & HI/SV2 segment decoders for X12 837I (005010X223A2).

import { parseStrictPositiveCents, parseStrictNonNegativeCents } from './cents.mjs';

export function emptyParty() {
  return {
    entityCode: '', entityType: '', lastOrOrg: '', first: '', middle: '',
    idQualifier: '', id: '', npi: '', taxId: '', taxIdType: '',
    address1: '', address2: '', city: '', state: '', zip: '',
    dob: '', gender: '', phone: ''
  };
}

export function cloneParty(p) {
  return { ...emptyParty(), ...(p || {}) };
}

export function formatPartyName(p) {
  if (!p) return '';
  const parts = [p.lastOrOrg, [p.first, p.middle].filter(Boolean).join(' ')].filter(Boolean);
  return parts.join(', ');
}

export function applyNm1(party, f) {
  party.entityCode = (f[1] || '').trim();
  party.entityType = (f[2] || '').trim();
  party.lastOrOrg = (f[3] || '').trim();
  party.first = (f[4] || '').trim();
  party.middle = (f[5] || '').trim();
  party.idQualifier = (f[8] || '').trim();
  party.id = (f[9] || '').trim();
  if (party.idQualifier === 'XX') party.npi = party.id;
}

export function applyAddress(party, tag, f) {
  if (!party) return;
  if (tag === 'N3') {
    party.address1 = (f[1] || '').trim();
    party.address2 = (f[2] || '').trim();
  } else if (tag === 'N4') {
    party.city = (f[1] || '').trim();
    party.state = (f[2] || '').trim();
    party.zip = (f[3] || '').trim();
  } else if (tag === 'DMG') {
    if ((f[1] || '').trim() === 'D8') party.dob = (f[2] || '').trim();
    party.gender = (f[3] || '').trim();
  } else if (tag === 'REF') {
    const q = (f[1] || '').trim();
    const v = (f[2] || '').trim();
    if (q === 'EI' || q === 'SY') {
      party.taxId = v;
      party.taxIdType = q === 'SY' ? 'SSN' : 'EIN';
    }
  } else if (tag === 'PER') {
    for (let i = 3; i < f.length - 1; i += 2) {
      if ((f[i] || '').trim() === 'TE' && f[i + 1]) {
        party.phone = f[i + 1].trim();
        break;
      }
    }
  }
}

export function createEmptyClaim({ billingProvider, subscriber, subscriberMeta, payer, patient, patientRelCode, segIndex, rawClm }) {
  const effectivePatient = patient && patient.lastOrOrg ? cloneParty(patient) : cloneParty(subscriber);
  return {
    segIndex, rawClm,
    claimControl: '', mrn: '', priorAuthNumber: '',
    billedRaw: '', billedCents: null, billedError: null,
    tobFacilityClass: '', tobBillQualifier: '', tobFrequencyCode: '', tobNormalized4: '',
    statementPeriodQual: '', statementPeriodRaw: '', statementFrom: '', statementThrough: '', statementSegIndex: null,
    admissionDateQual: '', admissionDateRaw: '', admissionSegIndex: null,
    cl1Present: false, cl1SegIndex: null, admissionType: '', admissionSource: '', dischargeStatus: '',
    principalDiag: null, admittingDiag: null, otherDiags: [],
    principalProc: null, otherProcs: [],
    conditionCodes: [], occurrenceCodes: [], valueCodes: [],
    notes: [],
    billingProvider: cloneParty(billingProvider),
    subscriber: cloneParty(subscriber),
    subscriberMeta: { ...(subscriberMeta || {}) },
    payer: cloneParty(payer),
    patient: effectivePatient,
    patientRelCode: patient && patient.lastOrOrg ? (patientRelCode || '19') : '18',
    patientName: formatPartyName(effectivePatient),
    attendingProvider: emptyParty(),
    operatingProvider: emptyParty(),
    serviceFacility: emptyParty(),
    services: []
  };
}

export function parseHiSegment(claim, fields, compSep, segIndex, raw) {
  for (let i = 1; i < fields.length; i += 1) {
    const token = (fields[i] || '').trim();
    if (!token) continue;
    const p = token.split(compSep).map((x) => x.trim());
    const qual = (p[0] || '').toUpperCase();
    const code = (p[1] || '').toUpperCase();
    if (qual === 'ABK') {
      claim.principalDiag = { qual, code, poa: (p[8] || '').toUpperCase(), segIndex, raw };
    } else if (qual === 'ABJ') {
      claim.admittingDiag = { qual, code, segIndex, raw };
    } else if (qual === 'ABF') {
      claim.otherDiags.push({ qual, code, poa: (p[8] || '').toUpperCase(), segIndex, raw });
    } else if (qual === 'BBR') {
      claim.principalProc = { qual, code, dateQual: (p[2] || '').toUpperCase(), date: p[3] || '', segIndex, raw };
    } else if (qual === 'BBQ') {
      claim.otherProcs.push({ qual, code, dateQual: (p[2] || '').toUpperCase(), date: p[3] || '', segIndex, raw });
    } else if (qual === 'BG') {
      claim.conditionCodes.push({ code, segIndex, raw });
    } else if (qual === 'BH') {
      claim.occurrenceCodes.push({ code, dateQual: (p[2] || '').toUpperCase(), date: p[3] || '', segIndex, raw });
    } else if (qual === 'BE') {
      claim.valueCodes.push({ code, amountRaw: p[4] || '', segIndex, raw });
    }
  }
}

export function applySv2Segment(line, f, compSep, segIndex, raw) {
  line.sv2SegIndex = segIndex;
  line.rawSv2 = raw;
  line.revenueCode = (f[1] || '').trim();
  const compRaw = (f[2] || '').trim();
  line.hcpcsRaw = compRaw;
  if (compRaw) {
    const p = compRaw.split(compSep).map((x) => x.trim());
    line.procQualifier = (p[0] || '').toUpperCase();
    line.procCode = (p[1] || '').toUpperCase();
    line.procModifiers = p.slice(2).filter(Boolean).map((x) => x.toUpperCase());
  }
  line.chargeRaw = (f[3] || '').trim();
  const parsedChg = parseStrictPositiveCents(line.chargeRaw, { label: 'SV203' });
  line.chargeCents = parsedChg.ok ? parsedChg.cents : null;
  line.chargeError = parsedChg.error;

  line.unitType = (f[4] || '').trim().toUpperCase();
  line.unitsRaw = (f[5] || '').trim();

  line.nonCoveredRaw = (f[7] || '').trim();
  if (line.nonCoveredRaw) {
    const parsedNc = parseStrictNonNegativeCents(line.nonCoveredRaw, { label: 'SV207' });
    line.nonCoveredCents = parsedNc.ok ? parsedNc.cents : null;
    line.nonCoveredError = parsedNc.error;
  } else {
    line.nonCoveredCents = 0n;
    line.nonCoveredError = null;
  }
}

export function describeWrongTransaction(st01, implRef) {
  const ref = String(implRef || '').trim();
  if (st01 === '835' || ref === '005010X221A1') {
    return 'Detected X12 835 ERA Remittance Advice (005010X221A1), not Institutional 837I. Use Clear835 (clear835.deepfundai.com) for 835 ERA files.';
  }
  if (ref === '005010X222A1') {
    return 'Detected X12 837P Professional Claim (005010X222A1), not Institutional 837I. Use Claim1500 (claim1500.deepfundai.com) for 837P claims.';
  }
  if (ref === '005010X224A2') {
    return 'Detected X12 837D Dental Claim (005010X224A2), not Institutional 837I. Use Dental837 (dental837.deepfundai.com) for 837D dental claims.';
  }
  return `Expected X12 837I Institutional (ST01=837, Impl=005010X223A2) but received ST01="${st01 || 'blank'}", Impl="${ref || 'blank'}".`;
}
