// Compliant X12 837I (005010X223A2) Claim Splitter & EDI Serializer with SE01/GE01/IEA01 Self-Check.

import { EXPECTED_IMPL_REF } from './ub04-spec.mjs';
import { formatPlainDecimal } from './cents.mjs';
import { validate837IText } from './ub04-validator.mjs';

function cleanEdi(str) {
  return String(str ?? '').replace(/[*~:|\r\n]/g, ' ').trim();
}

function padRight(str, len) {
  const s = cleanEdi(str);
  return s.length >= len ? s.slice(0, len) : s.padEnd(len, ' ');
}

function pushHiSegments(segs, c) {
  if (c.principalDiag?.code) {
    const poa = cleanEdi(c.principalDiag.poa);
    segs.push(poa ? `HI*ABK:${cleanEdi(c.principalDiag.code)}:::::::${poa}` : `HI*ABK:${cleanEdi(c.principalDiag.code)}`);
  }
  if (c.admittingDiag?.code) {
    segs.push(`HI*ABJ:${cleanEdi(c.admittingDiag.code)}`);
  }
  if (c.otherDiags?.length) {
    const items = c.otherDiags.filter((d) => d.code).map((d) => {
      const poa = cleanEdi(d.poa);
      return poa ? `ABF:${cleanEdi(d.code)}:::::::${poa}` : `ABF:${cleanEdi(d.code)}`;
    });
    if (items.length) segs.push(`HI*${items.join('*')}`);
  }
  if (c.principalProc?.code) {
    const dt = cleanEdi(c.principalProc.date);
    segs.push(dt ? `HI*BBR:${cleanEdi(c.principalProc.code)}:D8:${dt}` : `HI*BBR:${cleanEdi(c.principalProc.code)}`);
  }
  if (c.otherProcs?.length) {
    const items = c.otherProcs.filter((p) => p.code).map((p) => {
      const dt = cleanEdi(p.date);
      return dt ? `BBQ:${cleanEdi(p.code)}:D8:${dt}` : `BBQ:${cleanEdi(p.code)}`;
    });
    if (items.length) segs.push(`HI*${items.join('*')}`);
  }
  if (c.conditionCodes?.length) {
    const items = c.conditionCodes.filter((x) => x.code).map((x) => `BG:${cleanEdi(x.code)}`);
    if (items.length) segs.push(`HI*${items.join('*')}`);
  }
  if (c.occurrenceCodes?.length) {
    const items = c.occurrenceCodes.filter((x) => x.code).map((x) => `BH:${cleanEdi(x.code)}:D8:${cleanEdi(x.date)}`);
    if (items.length) segs.push(`HI*${items.join('*')}`);
  }
  if (c.valueCodes?.length) {
    const items = c.valueCodes.filter((x) => x.code).map((x) => `BE:${cleanEdi(x.code)}:::${cleanEdi(x.amountRaw)}`);
    if (items.length) segs.push(`HI*${items.join('*')}`);
  }
}

export function build837IFromClaims(claims, { senderId = 'UB04SHEETLOCAL', receiverId = 'INSTPAYER', verify = true } = {}) {
  const list = Array.isArray(claims) ? claims : [];
  if (list.length === 0) {
    throw new Error('Cannot export .837I with zero claims.');
  }
  const nowDate = '20261226';
  const shortDate = '261226';
  const isaCtrl = '000000101';
  const gsCtrl = '101';
  const stCtrl = '0001';
  const segs = [];

  segs.push(`ISA*00*          *00*          *ZZ*${padRight(senderId, 15)}*ZZ*${padRight(receiverId, 15)}*${shortDate}*0800*^*00501*${isaCtrl}*0*P*:`);
  segs.push(`GS*HC*${cleanEdi(senderId)}*${cleanEdi(receiverId)}*${nowDate}*0800*${gsCtrl}*X*${EXPECTED_IMPL_REF}`);

  const txStart = segs.length;
  segs.push(`ST*837*${stCtrl}*${EXPECTED_IMPL_REF}`);
  segs.push(`BHT*0019*00*I837-${isaCtrl}*${nowDate}*0800*CH`);
  segs.push(`NM1*41*2*${cleanEdi(list[0].billingProvider?.lastOrOrg || 'INSTITUTIONAL SUBMITTER')}*****46*${cleanEdi(senderId)}`);
  segs.push(`NM1*40*2*${cleanEdi(list[0].payer?.lastOrOrg || 'INSTITUTIONAL RECEIVER')}*****46*${cleanEdi(receiverId)}`);

  let hl = 0;
  for (const c of list) {
    hl += 1;
    const provHl = hl;
    segs.push(`HL*${provHl}**20*1`);
    segs.push(`NM1*85*2*${cleanEdi(c.billingProvider.lastOrOrg)}*****XX*${cleanEdi(c.billingProvider.npi)}`);
    if (c.billingProvider.address1) segs.push(`N3*${cleanEdi(c.billingProvider.address1)}`);
    if (c.billingProvider.city) segs.push(`N4*${cleanEdi(c.billingProvider.city)}*${cleanEdi(c.billingProvider.state)}*${cleanEdi(c.billingProvider.zip)}`);
    if (c.billingProvider.taxId) segs.push(`REF*${c.billingProvider.taxIdType === 'SSN' ? 'SY' : 'EI'}*${cleanEdi(c.billingProvider.taxId)}`);
    if (c.billingProvider.phone) segs.push(`PER*IC*BILLING*TE*${cleanEdi(c.billingProvider.phone)}`);

    const sepPatient = c.patientRelCode && c.patientRelCode !== '18' && c.patient?.lastOrOrg;
    hl += 1;
    const subHl = hl;
    segs.push(`HL*${subHl}*${provHl}*22*${sepPatient ? '1' : '0'}`);
    segs.push(`SBR*${cleanEdi(c.subscriberMeta?.payerSeq || 'P')}*${sepPatient ? '' : cleanEdi(c.subscriberMeta?.relCode || '18')}*${cleanEdi(c.subscriberMeta?.groupNumber || '')}*${cleanEdi(c.subscriberMeta?.groupName || '')}*****${cleanEdi(c.subscriberMeta?.filingIndicator || 'CI')}`);
    segs.push(`NM1*IL*1*${cleanEdi(c.subscriber.lastOrOrg)}*${cleanEdi(c.subscriber.first)}*${cleanEdi(c.subscriber.middle || '')}***MI*${cleanEdi(c.subscriber.id)}`);
    if (c.subscriber.address1) segs.push(`N3*${cleanEdi(c.subscriber.address1)}`);
    if (c.subscriber.city) segs.push(`N4*${cleanEdi(c.subscriber.city)}*${cleanEdi(c.subscriber.state)}*${cleanEdi(c.subscriber.zip)}`);
    if (c.subscriber.dob) segs.push(`DMG*D8*${cleanEdi(c.subscriber.dob)}*${cleanEdi(c.subscriber.gender || 'U')}`);
    segs.push(`NM1*PR*2*${cleanEdi(c.payer.lastOrOrg)}*****PI*${cleanEdi(c.payer.id || 'PAYER01')}`);
    if (c.payer.address1) segs.push(`N3*${cleanEdi(c.payer.address1)}`);
    if (c.payer.city) segs.push(`N4*${cleanEdi(c.payer.city)}*${cleanEdi(c.payer.state)}*${cleanEdi(c.payer.zip)}`);

    if (sepPatient) {
      hl += 1;
      segs.push(`HL*${hl}*${subHl}*23*0`);
      segs.push(`PAT*${cleanEdi(c.patientRelCode)}`);
      segs.push(`NM1*QC*1*${cleanEdi(c.patient.lastOrOrg)}*${cleanEdi(c.patient.first)}*${cleanEdi(c.patient.middle || '')}`);
      if (c.patient.address1) segs.push(`N3*${cleanEdi(c.patient.address1)}`);
      if (c.patient.city) segs.push(`N4*${cleanEdi(c.patient.city)}*${cleanEdi(c.patient.state)}*${cleanEdi(c.patient.zip)}`);
      if (c.patient.dob) segs.push(`DMG*D8*${cleanEdi(c.patient.dob)}*${cleanEdi(c.patient.gender || 'U')}`);
    }

    const totalDec = c.billedCents !== null ? formatPlainDecimal(c.billedCents) : cleanEdi(c.billedRaw);
    const fc = cleanEdi(c.tobFacilityClass || '11');
    const bq = cleanEdi(c.tobBillQualifier || 'A');
    const fr = cleanEdi(c.tobFrequencyCode || '1');
    segs.push(`CLM*${cleanEdi(c.claimControl)}*${totalDec}***${fc}:${bq}:${fr}**A*Y*Y`);
    if (c.statementPeriodRaw) segs.push(`DTP*434*${cleanEdi(c.statementPeriodQual || 'RD8')}*${cleanEdi(c.statementPeriodRaw)}`);
    if (c.admissionDateRaw) {
      const aQual = cleanEdi(c.admissionDateQual) || (cleanEdi(c.admissionDateRaw).length === 12 ? 'DT' : 'D8');
      segs.push(`DTP*435*${aQual}*${cleanEdi(c.admissionDateRaw)}`);
    }
    if (c.cl1Present || c.admissionType || c.admissionSource || c.dischargeStatus) {
      segs.push(`CL1*${cleanEdi(c.admissionType)}*${cleanEdi(c.admissionSource)}*${cleanEdi(c.dischargeStatus)}`);
    }
    if (c.mrn) segs.push(`REF*EA*${cleanEdi(c.mrn)}`);
    if (c.priorAuthNumber) segs.push(`REF*G1*${cleanEdi(c.priorAuthNumber)}`);
    for (const note of c.notes || []) {
      if (note) segs.push(`NTE*ADD*${cleanEdi(note)}`);
    }
    pushHiSegments(segs, c);
    if (c.attendingProvider?.lastOrOrg) {
      const aNpi = cleanEdi(c.attendingProvider.npi || '');
      const aSuffix = aNpi ? `****XX*${aNpi}` : '';
      segs.push(`NM1*71*1*${cleanEdi(c.attendingProvider.lastOrOrg)}*${cleanEdi(c.attendingProvider.first || '')}${aSuffix}`);
    }
    if (c.operatingProvider?.lastOrOrg) {
      const oNpi = cleanEdi(c.operatingProvider.npi || '');
      const oSuffix = oNpi ? `****XX*${oNpi}` : '';
      segs.push(`NM1*72*1*${cleanEdi(c.operatingProvider.lastOrOrg)}*${cleanEdi(c.operatingProvider.first || '')}${oSuffix}`);
    }

    (c.services || []).forEach((line, idx) => {
      segs.push(`LX*${idx + 1}`);
      const chgDec = line.chargeCents !== null ? formatPlainDecimal(line.chargeCents) : cleanEdi(line.chargeRaw);
      const hcpcs = line.procCode
        ? `${cleanEdi(line.procQualifier || 'HC')}:${cleanEdi(line.procCode)}${line.procModifiers?.length ? `:${line.procModifiers.map(cleanEdi).join(':')}` : ''}`
        : '';
      const ncDec = line.nonCoveredCents && line.nonCoveredCents > 0n ? formatPlainDecimal(line.nonCoveredCents) : (line.nonCoveredRaw ? cleanEdi(line.nonCoveredRaw) : '');
      const sv2Fields = [
        'SV2', cleanEdi(line.revenueCode), hcpcs, chgDec, cleanEdi(line.unitType || 'UN'), cleanEdi(line.unitsRaw || '1')
      ];
      if (ncDec) { sv2Fields.push('', ncDec); }
      segs.push(sv2Fields.join('*'));
      if (line.serviceDate) segs.push(`DTP*472*D8*${cleanEdi(line.serviceDate)}`);
    });
  }

  const seCount = segs.length - txStart + 1;
  segs.push(`SE*${seCount}*${stCtrl}`);
  segs.push(`GE*1*${gsCtrl}`);
  segs.push(`IEA*1*${isaCtrl}`);
  const ediText = `${segs.join('~\n')}~\n`;

  if (verify) {
    const check = validate837IText(ediText);
    if (check.envelopeFatal) {
      throw new Error(`Exported .837I failed internal envelope self-check: ${check.allIssues[0]?.message || 'Unknown error'}`);
    }
  }
  return ediText;
}
