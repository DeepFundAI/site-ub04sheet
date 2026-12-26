// Tab 2 (837I Builder) UI helpers: dynamic FL 42-48 Revenue Line table, synthetic preset, form reader & dirty lock.

import { $, el, clearNode } from './dom-utils.mjs';

export const DEFAULT_BUILDER_LINES = [
  { revenueCode: '0120', hcpcs: '', serviceDate: '2026-12-14', unitType: 'DA', units: '3', charge: '4800.00', nonCovered: '150.00' },
  { revenueCode: '0250', hcpcs: '', serviceDate: '2026-12-15', unitType: 'UN', units: '10', charge: '1950.00', nonCovered: '' },
  { revenueCode: '0300', hcpcs: 'HC:85025', serviceDate: '2026-12-15', unitType: 'UN', units: '2', charge: '420.00', nonCovered: '' }
];

export function setBuilderExportsEnabled(enabled, dirtyMsg = '') {
  const dl = $('builderDownloadBtn');
  const send = $('builderSendToAuditBtn');
  const note = $('builderDirtyBanner');
  if (dl) dl.disabled = !enabled;
  if (send) send.disabled = !enabled;
  if (note) {
    if (dirtyMsg) { note.textContent = dirtyMsg; note.hidden = false; }
    else { note.textContent = ''; note.hidden = true; }
  }
}

export function renderBuilderLines(lines, { onDirty, onRemove } = {}) {
  const tbody = $('builderLinesBody');
  clearNode(tbody);
  lines.forEach((line, idx) => {
    const mkInput = (field, val, placeholder, cls = 'line-input') => {
      const inp = el('input', {
        type: 'text', className: cls, value: val ?? '', placeholder,
        'data-line-idx': String(idx), 'data-field': field, 'aria-label': `Line ${idx + 1} ${field}`
      });
      inp.addEventListener('input', () => {
        lines[idx][field] = inp.value;
        if (onDirty) onDirty();
      });
      return inp;
    };

    const rmBtn = el('button', { type: 'button', className: 'btn-danger', textContent: 'Remove' });
    rmBtn.addEventListener('click', () => { if (onRemove) onRemove(idx); });

    tbody.appendChild(el('tr', {}, [
      el('td', { 'data-label': 'FL 42 Rev' }, [mkInput('revenueCode', line.revenueCode, '0120')]),
      el('td', { 'data-label': 'FL 44 HCPCS' }, [mkInput('hcpcs', line.hcpcs, 'HC:99284')]),
      el('td', { 'data-label': 'FL 45 Date' }, [mkInput('serviceDate', line.serviceDate, '2026-12-15', 'line-input w-date')]),
      el('td', { 'data-label': 'Basis' }, [mkInput('unitType', line.unitType, 'UN/DA', 'line-input w-unit')]),
      el('td', { 'data-label': 'FL 46 Units' }, [mkInput('units', line.units, '1', 'line-input w-unit')]),
      el('td', { 'data-label': 'FL 47 Charge' }, [mkInput('charge', line.charge, '1250.00', 'line-input w-money')]),
      el('td', { 'data-label': 'FL 48 Non-Cov' }, [mkInput('nonCovered', line.nonCovered, '0.00', 'line-input w-money')]),
      el('td', { 'data-label': 'Action' }, [rmBtn])
    ]));
  });
}

export function readBuilderForm(lines) {
  const v = (id) => ($(id)?.value ?? '').trim();
  return {
    billingName: v('bBillingName'), billingNpi: v('bBillingNpi'), billingTin: v('bBillingTin'),
    billingAddress: v('bBillingAddr'), billingCity: v('bBillingCity'), billingState: v('bBillingState'), billingZip: v('bBillingZip'),
    attendingLast: v('bAttendLast'), attendingFirst: v('bAttendFirst'), attendingNpi: v('bAttendNpi'),
    payerName: v('bPayerName'), payerId: v('bPayerId'),
    subscriberLast: v('bSubLast'), subscriberFirst: v('bSubFirst'), subscriberId: v('bSubId'),
    subscriberDob: v('bSubDob'), subscriberGender: v('bSubGender'), groupNumber: v('bGroupNum'),
    claimControl: v('bClaimControl'), mrn: v('bMrn'), typeOfBill: v('bTypeOfBill'),
    statementFrom: v('bStmtFrom'), statementThrough: v('bStmtThru'),
    admissionDate: v('bAdmitDate'), admissionType: v('bAdmitType'), admissionSource: v('bAdmitSrc'), dischargeStatus: v('bDischarge'),
    principalDiag: v('bPrinDiag'), principalPoa: v('bPrinPoa'), otherDiags: v('bOtherDiags'),
    principalPcs: v('bPrinPcs'), principalPcsDate: v('bPrinPcsDate'),
    priorAuth: v('bPriorAuth'), remarks: v('bRemarks'),
    lines: lines.map((l) => ({ ...l }))
  };
}

export function resetBuilderFields(preset = false) {
  const vals = preset
    ? {
      bBillingName: 'CASCADE GENERAL HOSPITAL', bBillingNpi: '1234567893', bBillingTin: '912345678',
      bBillingAddr: '1200 HARBORVIEW MEDICAL WAY', bBillingCity: 'SEATTLE', bBillingState: 'WA', bBillingZip: '98104',
      bAttendLast: 'NGUYEN', bAttendFirst: 'LINDA', bAttendNpi: '1987654328',
      bPayerName: 'BLUE CROSS INSTITUTIONAL SYNTHETIC', bPayerId: 'BCWA01',
      bSubLast: 'MORGAN', bSubFirst: 'DAVID', bSubId: 'INST774019922', bSubDob: '1968-05-14', bSubGender: 'M',
      bGroupNum: 'GRP-77401', bClaimControl: 'UB-BLD-2026-001', bMrn: 'MRN-402918',
      bTypeOfBill: '0111', bStmtFrom: '2026-12-14', bStmtThru: '2026-12-17',
      bAdmitDate: '2026-12-14', bAdmitType: '1', bAdmitSrc: '1', bDischarge: '01',
      bPrinDiag: 'J189', bPrinPoa: 'Y', bOtherDiags: 'E119:Y, I10:Y',
      bPrinPcs: '0BH17EZ', bPrinPcsDate: '2026-12-15',
      bPriorAuth: 'PA-2026-881', bRemarks: 'Synthetic inpatient 0111 builder pre-flight claim.'
    }
    : {
      bBillingName: '', bBillingNpi: '', bBillingTin: '', bBillingAddr: '', bBillingCity: '', bBillingState: '', bBillingZip: '',
      bAttendLast: '', bAttendFirst: '', bAttendNpi: '', bPayerName: '', bPayerId: '',
      bSubLast: '', bSubFirst: '', bSubId: '', bSubDob: '', bSubGender: '', bGroupNum: '',
      bClaimControl: '', bMrn: '', bTypeOfBill: '', bStmtFrom: '', bStmtThru: '',
      bAdmitDate: '', bAdmitType: '', bAdmitSrc: '', bDischarge: '',
      bPrinDiag: '', bPrinPoa: '', bOtherDiags: '', bPrinPcs: '', bPrinPcsDate: '', bPriorAuth: '', bRemarks: ''
    };
  for (const [id, val] of Object.entries(vals)) {
    const node = $(id);
    if (node) node.value = val;
  }
}
