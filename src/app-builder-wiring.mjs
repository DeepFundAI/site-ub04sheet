// Tab 2 (837I Builder) event wiring, CSV revenue-line bulk import, dirty lock & Tab 1 handoff.

import { $, el, clearNode, triggerDownload } from './dom-utils.mjs';
import { build837IFromForm } from './ub04-builder.mjs';
import { parseUb04LinesCsv } from './csv-codec.mjs';
import {
  DEFAULT_BUILDER_LINES, setBuilderExportsEnabled,
  renderBuilderLines, readBuilderForm, resetBuilderFields
} from './ui-builder.mjs';

const BUILDER_FIELD_IDS = [
  'bBillingName', 'bBillingNpi', 'bBillingTin', 'bBillingAddr', 'bBillingCity', 'bBillingState', 'bBillingZip',
  'bAttendLast', 'bAttendFirst', 'bAttendNpi', 'bPayerName', 'bPayerId',
  'bSubLast', 'bSubFirst', 'bSubId', 'bSubDob', 'bSubGender', 'bGroupNum',
  'bClaimControl', 'bMrn', 'bTypeOfBill', 'bStmtFrom', 'bStmtThru',
  'bAdmitDate', 'bAdmitType', 'bAdmitSrc', 'bDischarge',
  'bPrinDiag', 'bPrinPoa', 'bOtherDiags', 'bPrinPcs', 'bPrinPcsDate', 'bPriorAuth', 'bRemarks'
];

export function initBuilderController(state, { onSendToAudit }) {
  const showErrors = (errs) => {
    const box = $('builderErrors');
    clearNode(box);
    if (!errs || errs.length === 0) { box.hidden = true; return; }
    box.hidden = false;
    box.className = 'notice notice-err';
    box.appendChild(el('strong', { textContent: `Generation blocked (${errs.length} issue(s)):` }));
    box.appendChild(el('ul', { className: 'mt-12' }, errs.map((m) => el('li', { textContent: m }))));
  };

  const markBuilderDirty = (msg = 'Builder inputs changed — click Generate 837I to unlock exports.') => {
    state.generatedEdi = '';
    if ($('builderOutputPreview')) $('builderOutputPreview').value = '';
    setBuilderExportsEnabled(false, msg);
  };

  const redrawLines = () => {
    renderBuilderLines(state.builderLines, {
      onDirty: () => markBuilderDirty(),
      onRemove: (idx) => {
        state.builderLines.splice(idx, 1);
        redrawLines();
        markBuilderDirty();
      }
    });
  };

  const loadPreset = () => {
    resetBuilderFields(true);
    state.builderLines = DEFAULT_BUILDER_LINES.map((l) => ({ ...l }));
    redrawLines();
    showErrors([]);
    markBuilderDirty('');
  };

  for (const id of BUILDER_FIELD_IDS) {
    $(id)?.addEventListener('input', () => markBuilderDirty());
  }

  $('addRevenueLineBtn')?.addEventListener('click', () => {
    try {
      state.builderLines.push({
        revenueCode: '', hcpcs: '', serviceDate: '2026-12-26',
        unitType: 'UN', units: '1', charge: '', nonCovered: ''
      });
      redrawLines();
      markBuilderDirty();
    } catch (err) {
      showErrors([err.message || String(err)]);
    }
  });

  $('loadBuilderPresetBtn')?.addEventListener('click', () => {
    try { loadPreset(); } catch (err) { showErrors([err.message || String(err)]); }
  });

  $('builderCsvInput')?.addEventListener('change', async (ev) => {
    try {
      const file = ev.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const imported = parseUb04LinesCsv(text);
      state.builderLines = imported;
      redrawLines();
      showErrors([]);
      markBuilderDirty(`Imported ${imported.length} revenue line(s) from CSV — click Generate 837I to validate & build.`);
    } catch (err) {
      showErrors([`CSV import failed: ${err.message || String(err)}`]);
    } finally {
      ev.target.value = '';
    }
  });

  $('generate837Btn')?.addEventListener('click', () => {
    try {
      const payload = readBuilderForm(state.builderLines);
      const res = build837IFromForm(payload);
      if (!res.ok) {
        state.generatedEdi = '';
        if ($('builderOutputPreview')) $('builderOutputPreview').value = '';
        setBuilderExportsEnabled(false, '');
        showErrors(res.errors);
        return;
      }
      showErrors([]);
      state.generatedEdi = res.ediText;
      if ($('builderOutputPreview')) $('builderOutputPreview').value = res.ediText;
      setBuilderExportsEnabled(true, '');
    } catch (err) {
      state.generatedEdi = '';
      setBuilderExportsEnabled(false, '');
      showErrors([err.message || String(err)]);
    }
  });

  $('builderDownloadBtn')?.addEventListener('click', () => {
    try {
      if (!state.generatedEdi) return;
      const cid = ($('bClaimControl')?.value || 'claim').replace(/[^A-Za-z0-9_-]/g, '_');
      triggerDownload(state.generatedEdi, `ub04sheet-${cid}.837i`, 'text/plain;charset=utf-8');
    } catch (err) {
      showErrors([err.message || String(err)]);
    }
  });

  $('builderSendToAuditBtn')?.addEventListener('click', () => {
    try {
      if (!state.generatedEdi) return;
      onSendToAudit(state.generatedEdi);
    } catch (err) {
      showErrors([err.message || String(err)]);
    }
  });

  loadPreset();

  return {
    wipeBuilder() {
      resetBuilderFields(false);
      state.builderLines = [];
      state.generatedEdi = '';
      redrawLines();
      showErrors([]);
      if ($('builderOutputPreview')) $('builderOutputPreview').value = '';
      if ($('builderCsvInput')) $('builderCsvInput').value = '';
      setBuilderExportsEnabled(false, '');
    }
  };
}
