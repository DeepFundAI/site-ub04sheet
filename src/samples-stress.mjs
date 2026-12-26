// Synthetic 26-Line Multi-Page Continuation + Extreme $99,999,999.99 Institutional Stress Sample.

export function wrap837ITx(bodySegments, ctrl = '000000101', gsCtrl = '101', stCtrl = '0001') {
  const isa = `ISA*00*          *00*          *ZZ*CASCADEMEDCTR  *ZZ*BLUECROSSSYNTH *261226*0830*^*00501*${ctrl}*0*P*:`;
  const gs = `GS*HC*CASCADEMEDCTR*BLUECROSSSYNTH*20261226*0830*${gsCtrl}*X*005010X223A2`;
  const st = `ST*837*${stCtrl}*005010X223A2`;
  const bht = `BHT*0019*00*I837-${ctrl}*20261226*0830*CH`;
  const txSegs = [st, bht, ...bodySegments];
  const se = `SE*${txSegs.length + 1}*${stCtrl}`;
  const ge = `GE*1*${gsCtrl}`;
  const iea = `IEA*1*${ctrl}`;
  return `${[isa, gs, ...txSegs, se, ge, iea].join('~\n')}~\n`;
}

export function buildStress837ISample() {
  const segs = [
    'NM1*41*2*PACIFIC NORTHWEST UNIVERSITY REGIONAL MEDICAL CENTER AND TRAUMA INSTITUTE*****46*PNWMEDCTR',
    'NM1*40*2*PREMERA BLUE CROSS INSTITUTIONAL SYNTHETIC BENEFIT ADMINISTRATORS*****46*PBCINST',
    'HL*1**20*1',
    'NM1*85*2*PACIFIC NORTHWEST UNIVERSITY REGIONAL MEDICAL CENTER AND TRAUMA INSTITUTE*****XX*1234567893',
    'N3*1959 NE PACIFIC STREET HEALTH SCIENCES PAVILION TOWER WEST SUITE 1800',
    'N4*SEATTLE*WA*98195',
    'REF*EI*912345678',
    'PER*IC*HOSPITAL BILLING*TE*2065550188',
    'HL*2*1*22*0',
    'SBR*P*18*GRP-STRESS-837I*INSTITUTIONAL STRESS PLAN*****BL',
    'NM1*IL*1*MONTGOMERY-HENDERSON*ALEXANDRIA*ELIZABETH***MI*UBSTRESS99887766',
    'N3*88200 LONGVIEW HIGHLAND CREST PARKWAY APARTMENT BUILDING WEST 405',
    'N4*BELLEVUE*WA*98004',
    'DMG*D8*19740822*F',
    'NM1*PR*2*PREMERA BLUE CROSS INSTITUTIONAL SYNTHETIC BENEFIT ADMINISTRATORS*****PI*PBC999',
    'N3*PO BOX 327 SEATTLE INSTITUTIONAL CLAIMS CENTER',
    'N4*SEATTLE*WA*98111'
  ];

  // Claim 1: 26 Revenue Lines spanning 2 UB-04 pages (22 + 4) + $999,999.99 single line + long text
  const twentySixLines = [
    ['0110', '', '1800.00', 'DA', '2', '0.00'],
    ['0120', '', '3200.00', 'DA', '4', '200.00'],
    ['0200', '', '9500.00', 'DA', '2', '0.00'],
    ['0250', '', '1425.50', 'UN', '18', '75.50'],
    ['0258', '', '640.00', 'UN', '8', '0.00'],
    ['0270', '', '890.00', 'UN', '12', '40.00'],
    ['0272', '', '1120.00', 'UN', '6', '0.00'],
    ['0278', 'HC:C1713', '4850.00', 'UN', '2', '0.00'],
    ['0300', 'HC:80053', '215.00', 'UN', '3', '0.00'],
    ['0301', 'HC:82947', '95.00', 'UN', '4', '0.00'],
    ['0302', 'HC:86003', '185.00', 'UN', '2', '0.00'],
    ['0305', 'HC:85025', '140.00', 'UN', '3', '0.00'],
    ['0306', 'HC:87070', '260.00', 'UN', '2', '0.00'],
    ['0320', 'HC:71046', '380.00', 'UN', '1', '0.00'],
    ['0324', 'HC:71045', '290.00', 'UN', '1', '0.00'],
    ['0350', 'HC:74177', '2450.00', 'UN', '1', '0.00'],
    ['0351', 'HC:70450', '1650.00', 'UN', '1', '0.00'],
    ['0360', '', '14500.00', 'UN', '180', '0.00'],
    ['0370', '', '3850.00', 'UN', '12', '0.00'],
    ['0390', 'HC:P9016', '1320.00', 'UN', '2', '0.00'],
    ['0410', 'HC:94640', '460.00', 'UN', '4', '0.00'],
    ['0420', 'HC:97110', '520.00', 'UN', '4', '0.00'],
    ['0450', 'HC:99285', '2150.00', 'UN', '1', '0.00'],
    ['0636', 'HC:J1745', '4200.00', 'UN', '40', '0.00'],
    ['0710', '', '1950.00', 'UN', '60', '0.00'],
    ['0730', 'HC:93005', '999999.99', 'UN', '1', '1000.00']
  ];
  let sum1Cents = 0n;
  for (const l of twentySixLines) {
    const [w, f = '00'] = l[2].split('.');
    sum1Cents += BigInt(w) * 100n + BigInt(f.padEnd(2, '0'));
  }
  const sum1Dec = `${(sum1Cents / 100n).toString()}.${(sum1Cents % 100n).toString().padStart(2, '0')}`;

  segs.push(`CLM*STRESS-26LN-001*${sum1Dec}***11:A:1**A*Y*Y`);
  segs.push('DTP*434*RD8*20261210-20261218');
  segs.push('DTP*435*DT*202612100830');
  segs.push('CL1*1*1*01');
  segs.push('REF*EA*MRN-99887766');
  segs.push('REF*G1*PA-INST-88412');
  segs.push('NTE*ADD*Long institutional remarks stress test: 26 revenue lines spanning Page 1 of 2 (22 lines) and Page 2 of 2 (4 lines) with extended hospital name, patient address, and $999,999.99 single-line charge.');
  segs.push('HI*ABK:I5023:::::::Y');
  segs.push('HI*ABJ:R0602');
  segs.push('HI*ABF:E119:::::::Y*ABF:N1831:::::::Y*ABF:I10:::::::Y');
  segs.push('HI*BBR:02HV33Z:D8:20261212');
  segs.push('HI*BBQ:0BH17EZ:D8:20261211');
  segs.push('HI*BG:A1*BG:44');
  segs.push('HI*BH:01:D8:20261210');
  segs.push('HI*BE:80:::8.00*BE:01:::1500.00');
  segs.push('NM1*71*1*VANDERBILT-SCHMIDT*CHRISTOPHER****XX*1987654328');
  twentySixLines.forEach(([rev, hcpcs, chg, unit, qty, nc], idx) => {
    segs.push(`LX*${idx + 1}`);
    const sv2 = ['SV2', rev, hcpcs, chg, unit, qty];
    if (nc !== '0.00') sv2.push('', nc);
    segs.push(sv2.join('*'));
    segs.push('DTP*472*D8*20261212');
  });

  // Claim 2: Extreme $99,999,999.99 institutional BigInt exact-cent claim
  segs.push('CLM*STRESS-MAX-99M*99999999.99***11:A:1**A*Y*Y');
  segs.push('DTP*434*RD8*20261218-20261224');
  segs.push('DTP*435*D8*20261218');
  segs.push('CL1*3*1*01');
  segs.push('REF*EA*MRN-99999999');
  segs.push('NTE*ADD*Extreme $99,999,999.99 BigInt exact-cent UB-04 TOTALS verification with $1,250,000.00 non-covered.');
  segs.push('HI*ABK:C9200:::::::Y');
  segs.push('HI*BBR:30233G0:D8:20261219');
  segs.push('NM1*71*1*PATEL*ANANYA****XX*1555555550');
  segs.push('LX*1', 'SV2*0360**50000000.00*UN*1**1000000.00', 'DTP*472*D8*20261219');
  segs.push('LX*2', 'SV2*0636*HC:Q2041*49999999.99*UN*1**250000.00', 'DTP*472*D8*20261220');

  return wrap837ITx(segs, '000000303', '303', '0003');
}
