/**
 * Who to call for help, by country: one number, or police, ambulance and fire. Put together in
 * December 2026 by comparing Microsoft's emergency number reference, the emergency-numbers package
 * and Wikipedia. Countries where they disagreed were left out. Numbers do change, so the app also
 * tells people to check when they arrive.
 */
const NUMBERS: Record<string, string> = {
  AD: '110 118 118', AE: '999 998 997', AG: '911', AI: '911', AL: '129 127 128', AM: '102 103 101', AR: '911 107 100',
  AT: '133 144 122', AU: '000', AX: '112', AZ: '102 103 112', BA: '122 124 123', BB: '211 511 311', BD: '999',
  BE: '101 100 112', BG: '112', BH: '999', BM: '911', BN: '993 991 995', BR: '190 192 193', BS: '919',
  BT: '113 112 110', BW: '999 997 999', BY: '102 103 101', BZ: '911', CA: '911', CH: '117 144 118', CI: '111 185 180',
  CL: '133 131 132', CN: '110 120 119', CO: '112 123 119', CR: '911', CY: '112', CZ: '158 155 150', DE: '110 112 112',
  DK: '112', DO: '911', EC: '911', EE: '112', EG: '122 123 180', ES: '112', ET: '911 907 939', FI: '112', FJ: '911',
  FO: '112', FR: '17 15 112', GB: '999', GE: '112', GH: '191 193 192', GL: '112', GM: '117 116 118',
  GR: '100 166 112', HK: '999', HR: '192 194 193', HU: '107 104 112', ID: '112', IE: '112', IL: '100 101 102',
  IN: '100 102 101', IQ: '104 122 115', IS: '112', IT: '113 118 115', JM: '119 110 110', JO: '191 193 199',
  JP: '110 119 119', KE: '999', KG: '102 103 101', KH: '117 119 118', KR: '112 119 119', KW: '112', KZ: '112',
  LB: '112 140 175', LI: '117 144 118', LK: '119 110 110', LT: '112', LU: '113 112 112', LV: '110 113 112',
  LY: '1515', MA: '19 15 15', MC: '112', MD: '112', ME: '122 124 123', MK: '192 194 193', MN: '102 103 101',
  MT: '112', MU: '112 114 115', MV: '119 102 118', MX: '911', MY: '999', MZ: '119 117 198', NA: '10111 112 112',
  NG: '112', NL: '112', NO: '112 113 110', NP: '100 102 101', NZ: '111', OM: '9999', PA: '104 911 103', PG: '111',
  PH: '911', PK: '15 115 16', PL: '997 999 998', PR: '911', PT: '112', PY: '911', QA: '999', RO: '112',
  RS: '192 194 193', RU: '102 103 101', RW: '112', SA: '999 997 998', SC: '999', SE: '112', SG: '999 995 995',
  SI: '113 112 112', SK: '158 155 112', SV: '911 132 913', TH: '191 1669 199', TJ: '102 103 101', TN: '197 190 198',
  TR: '112', TT: '999 990 990', TW: '110 119 119', TZ: '112 115 114', UG: '999 112 112', US: '911', UY: '911 105 104',
  UZ: '102 103 101', VE: '911', VI: '911', VN: '113 115 114', ZA: '10111 10177 10177', ZM: '999',
};

export type Help = { label: string; number: string };

export function helpIn(cc: string | undefined): Help[] | null {
  const found = cc ? NUMBERS[cc]?.split(' ') : undefined;
  if (!found) return null;
  if (found.length === 1) return [{ label: 'Police, ambulance, fire', number: found[0]! }];
  const [police, ambulance, fire] = found as [string, string, string];
  return [{ label: 'Police', number: police }, { label: 'Ambulance', number: ambulance }, { label: 'Fire', number: fire }];
}
