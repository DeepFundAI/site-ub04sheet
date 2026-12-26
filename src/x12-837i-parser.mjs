// Strict X12 837I (005010X223A2) Institutional Claim Parser with full envelope verification.

import { detectX12Delimiters, tokenizeX12Segments } from './x12-tokenizer.mjs';
import { EXPECTED_IMPL_REF } from './ub04-spec.mjs';
import { parseStrictPositiveCents } from './cents.mjs';
import {
  emptyParty, applyNm1, applyAddress, createEmptyClaim,
  parseHiSegment, applySv2Segment, describeWrongTransaction
} from './x12-837i-parser-helpers.mjs';

function makeEmptyLine(segIndex, lineNumber) {
  return {
    segIndex, lineNumber, sv2SegIndex: null, rawSv2: '',
    revenueCode: '', hcpcsRaw: '', procQualifier: '', procCode: '', procModifiers: [],
    chargeRaw: '', chargeCents: null, chargeError: null,
    unitType: '', unitsRaw: '',
    nonCoveredRaw: '', nonCoveredCents: 0n, nonCoveredError: null,
    serviceDate: '', controlNumber: '', description: ''
  };
}

export function parse837I(rawText) {
  const det = detectX12Delimiters(rawText);
  if (!det.ok) {
    return {
      ok: false, envelopeFatal: true, wrongTransaction: false, delimiters: null, segments: [], claims: [],
      envelopeIssues: [{ severity: 'error', code: det.errorCode, segIndex: 1, field: 'ISA', message: det.message }]
    };
  }

  const segments = tokenizeX12Segments(det.text, det.elementSep, det.segmentTerm);
  const compSep = det.componentSep;
  const envelopeIssues = [];
  const pushEnv = (code, segIndex, field, message, severity = 'error') => {
    envelopeIssues.push({ severity, code, segIndex, field, message });
  };

  let isaCtrl = '';
  let gsCount = 0;
  let gsOpen = null;
  let stOpen = null;
  let sawIea = false;
  let wrongTransaction = false;

  const claims = [];
  let billingProvider = emptyParty();
  let subscriber = emptyParty();
  let subscriberMeta = { payerSeq: 'P', relCode: '18', groupNumber: '', groupName: '', filingIndicator: 'CI' };
  let payer = emptyParty();
  let patient = emptyParty();
  let patientRelCode = '18';
  let activeParty = null;
  let currentClaim = null;
  let currentLine = null;

  for (const seg of segments) {
    const { tag, fields: f, index } = seg;
    if (seg.truncated) {
      pushEnv('TRUNCATED_SEGMENT', index, tag, `Segment ${tag} is missing trailing segment terminator "${det.segmentTerm}".`);
    }

    if (tag === 'ISA') {
      isaCtrl = (f[13] || '').trim();
    } else if (tag === 'GS') {
      gsCount += 1;
      const gs08 = (f[8] || '').trim();
      gsOpen = { ctrl: (f[6] || '').trim(), impl: gs08, stCount: 0, segIndex: index };
      if (gs08 !== EXPECTED_IMPL_REF) {
        wrongTransaction = true;
        pushEnv('WRONG_X12_TRANSACTION', index, 'GS08', describeWrongTransaction('', gs08));
      }
    } else if (tag === 'ST') {
      const st01 = (f[1] || '').trim();
      const st02 = (f[2] || '').trim();
      const st03 = (f[3] || '').trim();
      if (gsOpen) gsOpen.stCount += 1;
      stOpen = { ctrl: st02, startSeg: index, segCount: 1, st01, st03 };
      if (st01 !== '837' || st03 !== EXPECTED_IMPL_REF) {
        wrongTransaction = true;
        pushEnv('WRONG_X12_TRANSACTION', index, 'ST01/ST03', describeWrongTransaction(st01, st03));
      }
    } else if (stOpen) {
      stOpen.segCount += 1;
    }

    if (tag === 'SE') {
      if (!stOpen) {
        pushEnv('ORPHAN_SE', index, 'SE', 'Encountered SE segment without matching ST.');
      } else {
        const declCount = Number.parseInt((f[1] || '').trim(), 10);
        const seCtrl = (f[2] || '').trim();
        if (declCount !== stOpen.segCount) {
          pushEnv('ENVELOPE_SE01_MISMATCH', index, 'SE01', `SE01 declares ${f[1] || 'blank'} segments, actual ST-to-SE count is ${stOpen.segCount}.`);
        }
        if (seCtrl !== stOpen.ctrl) {
          pushEnv('ENVELOPE_SE02_MISMATCH', index, 'SE02', `SE02 control "${seCtrl}" does not match ST02 "${stOpen.ctrl}".`);
        }
        stOpen = null;
      }
      currentClaim = null;
      currentLine = null;
    } else if (tag === 'GE') {
      if (!gsOpen) {
        pushEnv('ORPHAN_GE', index, 'GE', 'Encountered GE segment without matching GS.');
      } else {
        const declSt = Number.parseInt((f[1] || '').trim(), 10);
        const geCtrl = (f[2] || '').trim();
        if (declSt !== gsOpen.stCount) {
          pushEnv('ENVELOPE_GE01_MISMATCH', index, 'GE01', `GE01 declares ${f[1] || 'blank'} transaction set(s), actual count is ${gsOpen.stCount}.`);
        }
        if (geCtrl !== gsOpen.ctrl) {
          pushEnv('ENVELOPE_GE02_MISMATCH', index, 'GE02', `GE02 control "${geCtrl}" does not match GS06 "${gsOpen.ctrl}".`);
        }
        gsOpen = null;
      }
    } else if (tag === 'IEA') {
      sawIea = true;
      const declGs = Number.parseInt((f[1] || '').trim(), 10);
      const ieaCtrl = (f[2] || '').trim();
      if (declGs !== gsCount) {
        pushEnv('ENVELOPE_IEA01_MISMATCH', index, 'IEA01', `IEA01 declares ${f[1] || 'blank'} functional group(s), actual count is ${gsCount}.`);
      }
      if (ieaCtrl !== isaCtrl) {
        pushEnv('ENVELOPE_IEA02_MISMATCH', index, 'IEA02', `IEA02 control "${ieaCtrl}" does not match ISA13 "${isaCtrl}".`);
      }
    } else if (wrongTransaction) {
      continue;
    } else if (tag === 'HL') {
      const hlLevel = (f[3] || '').trim();
      currentClaim = null;
      currentLine = null;
      if (hlLevel === '20') { billingProvider = emptyParty(); activeParty = billingProvider; }
      else if (hlLevel === '22') { subscriber = emptyParty(); payer = emptyParty(); patient = emptyParty(); patientRelCode = '18'; activeParty = subscriber; }
      else if (hlLevel === '23') { patient = emptyParty(); activeParty = patient; }
    } else if (tag === 'SBR') {
      if (!currentClaim) {
        subscriberMeta = {
          payerSeq: (f[1] || 'P').trim(), relCode: (f[2] || '').trim(),
          groupNumber: (f[3] || '').trim(), groupName: (f[4] || '').trim(),
          filingIndicator: (f[9] || 'CI').trim()
        };
      } else {
        // Loop 2320 COB (other subscriber/payer inside a claim): isolate from HL*22 outer state
        activeParty = null;
      }
    } else if (tag === 'PAT') {
      if (!currentClaim) patientRelCode = (f[1] || '19').trim();
    } else if (tag === 'NM1') {
      const role = (f[1] || '').trim();
      if (!currentClaim && role === '85') { applyNm1(billingProvider, f); activeParty = billingProvider; }
      else if (!currentClaim && role === 'IL') { applyNm1(subscriber, f); activeParty = subscriber; }
      else if (!currentClaim && role === 'PR') { applyNm1(payer, f); activeParty = payer; }
      else if (!currentClaim && role === 'QC') { applyNm1(patient, f); activeParty = patient; }
      else if (role === '71' && currentClaim) { applyNm1(currentClaim.attendingProvider, f); activeParty = currentClaim.attendingProvider; }
      else if (role === '72' && currentClaim) { applyNm1(currentClaim.operatingProvider, f); activeParty = currentClaim.operatingProvider; }
      else if (role === '77' && currentClaim) { applyNm1(currentClaim.serviceFacility, f); activeParty = currentClaim.serviceFacility; }
      else { activeParty = null; }
    } else if (tag === 'N3' || tag === 'N4' || tag === 'DMG' || tag === 'PER') {
      applyAddress(activeParty, tag, f);
    } else if (tag === 'REF') {
      const q = (f[1] || '').trim();
      if (currentLine && q === '6R') currentLine.controlNumber = (f[2] || '').trim();
      else if (currentClaim && q === 'EA') currentClaim.mrn = (f[2] || '').trim();
      else if (currentClaim && q === 'G1') currentClaim.priorAuthNumber = (f[2] || '').trim();
      else applyAddress(activeParty, tag, f);
    } else if (tag === 'CLM') {
      currentLine = null;
      const clm = createEmptyClaim({ billingProvider, subscriber, subscriberMeta, payer, patient, patientRelCode, segIndex: index, rawClm: seg.raw });
      clm.claimControl = (f[1] || '').trim();
      clm.billedRaw = (f[2] || '').trim();
      const parsedTotal = parseStrictPositiveCents(clm.billedRaw, { label: 'CLM02' });
      clm.billedCents = parsedTotal.ok ? parsedTotal.cents : null;
      clm.billedError = parsedTotal.error;
      const clm05 = (f[5] || '').split(compSep);
      clm.tobFacilityClass = (clm05[0] || '').trim();
      clm.tobBillQualifier = (clm05[1] || '').trim();
      clm.tobFrequencyCode = (clm05[2] || '').trim();
      claims.push(clm);
      currentClaim = clm;
      activeParty = null;
    } else if (tag === 'CL1' && currentClaim) {
      currentClaim.cl1Present = true;
      currentClaim.cl1SegIndex = index;
      currentClaim.admissionType = (f[1] || '').trim().toUpperCase();
      currentClaim.admissionSource = (f[2] || '').trim().toUpperCase();
      currentClaim.dischargeStatus = (f[3] || '').trim().toUpperCase();
    } else if (tag === 'HI' && currentClaim) {
      parseHiSegment(currentClaim, f, compSep, index, seg.raw);
    } else if (tag === 'NTE' && currentClaim) {
      const txt = (f[2] || '').trim();
      if (txt) currentClaim.notes.push(txt);
    } else if (tag === 'LX' && currentClaim) {
      currentLine = makeEmptyLine(index, (f[1] || '').trim() || String(currentClaim.services.length + 1));
      currentClaim.services.push(currentLine);
    } else if (tag === 'SV2' && currentClaim) {
      if (!currentLine) {
        currentLine = makeEmptyLine(index, String(currentClaim.services.length + 1));
        currentClaim.services.push(currentLine);
      }
      applySv2Segment(currentLine, f, compSep, index, seg.raw);
    } else if (tag === 'DTP') {
      const qual = (f[1] || '').trim();
      const fmtQual = (f[2] || '').trim().toUpperCase();
      const val = (f[3] || '').trim();
      if (qual === '472' && currentLine) {
        currentLine.serviceDate = val.includes('-') ? val.split('-')[0].trim() : val;
      } else if (qual === '434' && currentClaim) {
        currentClaim.statementPeriodQual = fmtQual;
        currentClaim.statementPeriodRaw = val;
        currentClaim.statementSegIndex = index;
      } else if (qual === '435' && currentClaim) {
        currentClaim.admissionDateQual = fmtQual;
        currentClaim.admissionDateRaw = val;
        currentClaim.admissionSegIndex = index;
      }
    }
  }

  if (stOpen) pushEnv('MISSING_SE', segments.length, 'SE', 'Missing SE transaction set trailer.');
  if (gsOpen) pushEnv('MISSING_GE', segments.length, 'GE', 'Missing GE functional group trailer.');
  if (!sawIea) pushEnv('MISSING_IEA', segments.length, 'IEA', 'Missing IEA interchange control trailer.');
  if (gsCount === 0) pushEnv('MISSING_GS', 1, 'GS', 'No GS functional group header found.');
  if (!wrongTransaction && claims.length === 0) {
    pushEnv('NO_CLAIMS_FOUND', segments.length, 'CLM', 'Zero institutional claims (CLM segments) found in 837I file.');
  }

  const envelopeFatal = envelopeIssues.some((i) => i.severity === 'error');
  return {
    ok: !envelopeFatal, envelopeFatal, wrongTransaction,
    delimiters: { elementSep: det.elementSep, componentSep: det.componentSep, repetitionSep: det.repetitionSep, segmentTerm: det.segmentTerm, isaMode: det.isaMode },
    segments, claims, envelopeIssues
  };
}
