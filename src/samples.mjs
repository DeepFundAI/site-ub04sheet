// Three 100% synthetic zero-PHI X12 837I (005010X223A2) samples for immediate validation & PDF verification.
// Valid 80840-Luhn test NPIs: 1234567893, 1987654328, 1555555550 (invalid test NPI: 1234567890).

import { wrap837ITx, buildStress837ISample } from './samples-stress.mjs';

export const SAMPLE_CLEAN_837I = wrap837ITx([
  'NM1*41*2*CASCADE GENERAL HOSPITAL*****46*CASCADEMEDCTR',
  'NM1*40*2*BLUE CROSS INSTITUTIONAL SYNTHETIC*****46*BLUECROSSSYNTH',
  'HL*1**20*1',
  'NM1*85*2*CASCADE GENERAL HOSPITAL*****XX*1234567893',
  'N3*1200 HARBORVIEW MEDICAL WAY',
  'N4*SEATTLE*WA*98104',
  'REF*EI*912345678',
  'PER*IC*HOSPITAL RCM*TE*2065550199',
  'HL*2*1*22*0',
  'SBR*P*18*GRP-77401*CASCADE EMPLOYER PLAN*****BL',
  'NM1*IL*1*MORGAN*DAVID*R***MI*INST774019922',
  'N3*4410 PINECREST AVE NE',
  'N4*SEATTLE*WA*98105',
  'DMG*D8*19680514*M',
  'NM1*PR*2*BLUE CROSS INSTITUTIONAL SYNTHETIC*****PI*BCWA01',
  'N3*PO BOX 75983',
  'N4*SEATTLE*WA*98175',
  // Claim 1: Clean Inpatient Hospital 0111
  'CLM*INPAT-2026-001*18450.00***11:A:1**A*Y*Y',
  'DTP*434*RD8*20261214-20261217',
  'DTP*435*DT*202612140915',
  'CL1*1*1*01',
  'REF*EA*MRN-402918',
  'REF*G1*PA-2026-881',
  'NTE*ADD*Synthetic acute inpatient pneumonia stay with ICU, pharmacy, radiology, and lab revenue lines.',
  'HI*ABK:J189:::::::Y',
  'HI*ABJ:R0602',
  'HI*ABF:E119:::::::Y*ABF:I10:::::::Y',
  'HI*BBR:0BH17EZ:D8:20261215',
  'HI*BG:A1',
  'HI*BH:01:D8:20261214',
  'HI*BE:80:::3.00',
  'NM1*71*1*NGUYEN*LINDA****XX*1987654328',
  'LX*1', 'SV2*0120**4800.00*DA*3**150.00', 'DTP*472*D8*20261214',
  'LX*2', 'SV2*0200**6200.00*DA*1', 'DTP*472*D8*20261214',
  'LX*3', 'SV2*0250**2950.00*UN*12', 'DTP*472*D8*20261215',
  'LX*4', 'SV2*0300*HC:85025*1100.00*UN*4', 'DTP*472*D8*20261215',
  'LX*5', 'SV2*0350*HC:71260*3400.00*UN*1', 'DTP*472*D8*20261215',
  // Claim 2: Clean Outpatient Hospital 0131
  'HL*3*1*22*0',
  'SBR*P*18*GRP-77401*CASCADE EMPLOYER PLAN*****BL',
  'NM1*IL*1*CHEN*SOPHIA****MI*INST774019988',
  'DMG*D8*19901102*F',
  'NM1*PR*2*BLUE CROSS INSTITUTIONAL SYNTHETIC*****PI*BCWA01',
  'CLM*OUTPAT-2026-002*2480.00***13:A:1**A*Y*Y',
  'DTP*434*RD8*20261218-20261218',
  'REF*EA*MRN-402990',
  'NTE*ADD*Synthetic hospital outpatient ER visit (TOB 0131) with radiology and EKG.',
  'HI*ABK:S93401A',
  'NM1*71*1*PATEL*RAJ****XX*1555555550',
  'LX*1', 'SV2*0450*HC:99284*1650.00*UN*1', 'DTP*472*D8*20261218',
  'LX*2', 'SV2*0320*HC:73610*520.00*UN*1', 'DTP*472*D8*20261218',
  'LX*3', 'SV2*0730*HC:93005*310.00*UN*1', 'DTP*472*D8*20261218'
], '000000101', '101', '0001');

export const SAMPLE_MIXED_DEFECTS_837I = wrap837ITx([
  'NM1*41*2*CASCADE GENERAL HOSPITAL*****46*CASCADEMEDCTR',
  'NM1*40*2*AETNA INSTITUTIONAL SYNTHETIC*****46*AETNAINST',
  'HL*1**20*1',
  'NM1*85*2*CASCADE GENERAL HOSPITAL*****XX*1234567893',
  'N3*1200 HARBORVIEW MEDICAL WAY',
  'N4*SEATTLE*WA*98104',
  'REF*EI*912345678',
  'HL*2*1*22*0',
  'SBR*P*18*GRP-5501*PACIFIC PLAN*****CI',
  'NM1*IL*1*BROOKS*HANNAH****MI*AE55010011',
  'DMG*D8*19860420*F',
  'NM1*PR*2*AETNA INSTITUTIONAL SYNTHETIC*****PI*AET001',
  // Claim 1: Clean Ambulatory Surgery Center (ASC 0831)
  'CLM*CLEAN-ASC-01*4200.00***83:A:1**A*Y*Y',
  'DTP*434*RD8*20261219-20261219',
  'HI*ABK:K8020',
  'NM1*71*1*PATEL*RAJ****XX*1555555550',
  'LX*1', 'SV2*0490*HC:47562*3600.00*UN*1', 'DTP*472*D8*20261219',
  'LX*2', 'SV2*0710**600.00*UN*1', 'DTP*472*D8*20261219',
  // Claim 2: Defective Institutional Claim (Bad NPI, Bad TOB, Reversed Statement Period, Bad Rev 0001/99, Unbalanced CLM02, Non-Covered > Charge)
  'HL*3**20*1',
  'NM1*85*2*BROKEN HOSPITAL BILLING LLC*****XX*1234567890',
  'REF*EI*912345678',
  'HL*4*3*22*0',
  'SBR*P*18*GRP-5501*PACIFIC PLAN*****CI',
  'NM1*IL*1*REYES*MARCUS****MI*AE55010022',
  'DMG*D8*19810312*M',
  'NM1*PR*2*AETNA INSTITUTIONAL SYNTHETIC*****PI*AET001',
  'CLM*REJECT-DEFECT-02*9999.00***99:B:1**A*Y*Y',
  'DTP*434*RD8*20261220-20261210',
  'HI*ABK:J189:::::::Z',
  'NM1*71*1*INVALID*ATTENDING****XX*1234567890',
  'LX*1', 'SV2*0001**1500.00*UN*1', 'DTP*472*D8*20261218',
  'LX*2', 'SV2*99**500.00*UN*1**750.00', 'DTP*472*D8*20261218',
  // Claim 3: Defective Inpatient 0111 missing CL1 & DTP*435
  'CLM*REJECT-INPAT-03*1200.00***11:A:1**A*Y*Y',
  'DTP*434*RD8*20261218-20261219',
  'HI*ABK:I509:::::::Y',
  'LX*1', 'SV2*0120**1200.00*DA*1', 'DTP*472*D8*20261218'
], '000000202', '202', '0002');

export const SAMPLE_STRESS_837I = buildStress837ISample();

export const SAMPLES = Object.freeze({
  clean: {
    id: 'clean',
    label: 'Clean Inpatient + Outpatient (2 Claims)',
    description: '2 compliant 005010X223A2 institutional claims (Inpatient 0111 with CL1/DTP*435/POA/PCS + Outpatient 0131).',
    edi: SAMPLE_CLEAN_837I
  },
  mixed: {
    id: 'mixed',
    label: 'Mixed Defects (1 Clean / 2 Rejected)',
    description: '1 clean ASC 0831 claim + 2 rejected claims (bad TOB/NPI/Rev 0001 & 99/unbalanced CLM02/Non-Covered > Charge/missing inpatient CL1 & DTP*435).',
    edi: SAMPLE_MIXED_DEFECTS_837I
  },
  stress: {
    id: 'stress',
    label: '26-Line Pagination + $99,999,999.99 Stress',
    description: '26-line 2-page inpatient claim (22+4 lines) with long hospital/patient names & $999,999.99 line + $99,999,999.99 BigInt total claim.',
    edi: SAMPLE_STRESS_837I
  }
});
