// NUBC / X12 837I (005010X223A2) Code Catalogs for FL 4 TOB, FL 14-17 Inpatient, & FL 42 Revenue Codes.

export const EXPECTED_IMPL_REF = '005010X223A2';

export const TOB_FACILITY_TYPES = Object.freeze({
  '1': 'Hospital',
  '2': 'Skilled Nursing (SNF)',
  '3': 'Home Health',
  '4': 'Religious Nonmedical Health Care Institution',
  '7': 'Clinic / Renal Dialysis / FQHC',
  '8': 'Special Facility (ASC / Hospice / CAH)'
});

export const TOB_CLASS_BY_FACILITY = Object.freeze({
  '1': new Set(['1', '2', '3', '4', '8']),
  '2': new Set(['1', '2', '3', '4', '8']),
  '3': new Set(['2', '3', '4']),
  '4': new Set(['1']),
  '7': new Set(['1', '2', '3', '4', '5', '6', '7', '8']),
  '8': new Set(['1', '2', '3', '4', '5', '9'])
});

// Inpatient Type of Bill prefixes requiring CL1 (Admission/Discharge) + DTP*435 (Admission Date)
export const INPATIENT_TOB_PREFIXES = new Set(['11', '12', '18', '21']);

// Valid NUBC frequency codes (CLM05-3): 0-9 or A-Z (single character)
export const VALID_TOB_FREQ_RE = /^[0-9A-Z]$/;

export const ADMISSION_TYPES = Object.freeze({
  '1': 'Emergency',
  '2': 'Urgent',
  '3': 'Elective',
  '4': 'Newborn',
  '5': 'Trauma Center',
  '9': 'Information Not Available'
});

export const VALID_ADMISSION_SOURCES = new Set([
  '1', '2', '3', '4', '5', '6', '7', '8', '9', 'A', 'B', 'C', 'D', 'E', 'F'
]);

export const DISCHARGE_STATUS_CODES = Object.freeze({
  '01': 'Discharged to Home / Self Care',
  '02': 'Discharged/Transferred to Short-Term Hospital',
  '03': 'Discharged/Transferred to SNF',
  '04': 'Discharged/Transferred to Custodial Care',
  '05': 'Discharged/Transferred to Designated Cancer Center',
  '06': 'Discharged to Home Under Home Health Care',
  '07': 'Left Against Medical Advice (AMA)',
  '09': 'Admitted as Inpatient to This Hospital',
  '20': 'Expired',
  '21': 'Discharged/Transferred to Court/Law Enforcement',
  '30': 'Still Patient',
  '40': 'Expired at Home',
  '41': 'Expired in Medical Facility',
  '42': 'Expired - Place Unknown',
  '43': 'Discharged/Transferred to Federal Hospital',
  '50': 'Hospice - Home',
  '51': 'Hospice - Medical Facility',
  '61': 'Discharged/Transferred to Swing Bed',
  '62': 'Discharged/Transferred to Rehab Facility',
  '63': 'Discharged/Transferred to Long Term Care Hospital',
  '64': 'Discharged/Transferred to Medicaid Nursing Facility',
  '65': 'Discharged/Transferred to Psychiatric Hospital',
  '66': 'Discharged/Transferred to Critical Access Hospital',
  '69': 'Discharged/Transferred to Other Healthcare Institution',
  '70': 'Discharged/Transferred to Another Institution',
  '81': 'Discharged to Home with Planned Acute Readmission',
  '82': 'Discharged to Short-Term Hospital w/ Planned Readmission',
  '83': 'Discharged to SNF w/ Planned Readmission',
  '85': 'Discharged to Rehab w/ Planned Readmission',
  '86': 'Discharged to Home Health w/ Planned Readmission',
  '90': 'Discharged to IRF w/ Planned Readmission',
  '91': 'Discharged to LTCH w/ Planned Readmission',
  '93': 'Discharged to Psych Hospital w/ Planned Readmission',
  '94': 'Discharged to CAH w/ Planned Readmission',
  '95': 'Discharged to Other Institution w/ Planned Readmission'
});

export const VALID_POA_CODES = new Set(['Y', 'N', 'U', 'W', '1']);
export const VALID_SV2_UNIT_CODES = new Set(['UN', 'DA']);

export const REVENUE_CODE_DESCRIPTIONS = Object.freeze({
  '0001': 'TOTALS (Reserved UB-04 Summary Line)',
  '0110': 'Room & Board - Private (General)',
  '0111': 'Room & Board - Private Med/Surg/Gyn',
  '0120': 'Room & Board - Semi-Private Two Bed',
  '0121': 'Room & Board - Semi-Private Med/Surg',
  '0124': 'Room & Board - Semi-Private Psychiatric',
  '0200': 'Intensive Care Unit (ICU) - General',
  '0202': 'Intensive Care Unit - Surgical',
  '0210': 'Coronary Care Unit (CCU) - General',
  '0250': 'Pharmacy - General Classification',
  '0258': 'Pharmacy - IV Solutions',
  '0270': 'Medical/Surgical Supplies - General',
  '0272': 'Medical/Surgical Supplies - Sterile Supply',
  '0278': 'Medical/Surgical Supplies - Other Implants',
  '0300': 'Laboratory - General Classification',
  '0301': 'Laboratory - Chemistry',
  '0302': 'Laboratory - Immunology',
  '0305': 'Laboratory - Hematology',
  '0306': 'Laboratory - Bacteriology & Microbiology',
  '0320': 'Radiology - Diagnostic General',
  '0324': 'Radiology - Chest X-Ray',
  '0350': 'CT Scan - General Classification',
  '0351': 'CT Scan - Head Scan',
  '0352': 'CT Scan - Body Scan',
  '0360': 'Operating Room Services - General',
  '0370': 'Anesthesia - General Classification',
  '0390': 'Administration, Processing & Storage for Blood',
  '0410': 'Respiratory Services - General',
  '0420': 'Physical Therapy - General',
  '0430': 'Occupational Therapy - General',
  '0450': 'Emergency Room - General Classification',
  '0480': 'Cardiology - General Classification',
  '0490': 'Ambulatory Surgical Care - General',
  '0510': 'Clinic - General Classification',
  '0550': 'Skilled Nursing - General',
  '0610': 'Magnetic Resonance Technology (MRI) - General',
  '0636': 'Drugs Requiring Detailed Coding',
  '0710': 'Recovery Room - General Classification',
  '0730': 'EKG/ECG (Electrocardiogram) - General',
  '0761': 'Specialty Services - Treatment Room',
  '0762': 'Specialty Services - Observation Hours',
  '0821': 'Hemodialysis - Outpatient or Home',
  '0920': 'Other Diagnostic Services - General'
});
