import { offset, type LatLng } from './geo';
import { myZone } from './time';
import { findCities, zoneAt } from './where';

/**
 * A small invented town, in metres east (x) and north (y) of its centre. The demo people live
 * here, and the browser preview draws its streets. Phones show the real map instead.
 */
export type Pt = readonly [number, number];

const LONDON = { name: 'London', lat: 51.4545, lng: -0.148 };

/** The city this phone's time zone is named after, so the demo's clocks match the one on the wall. */
function home(): LatLng & { name: string } {
  const tz = myZone();
  const city = findCities((tz.split('/').pop() ?? '').replace(/_/g, ' '), 1)[0];
  // Istanbul is where the demo travels to.
  return city && tz !== 'Europe/Istanbul' && zoneAt(city) === tz ? { name: city.name, lat: city.lat, lng: city.lng } : LONDON;
}
export const TOWN = home();
export const TOWN_CENTRE: LatLng = { lat: TOWN.lat, lng: TOWN.lng };
export const at = ([x, y]: Pt): LatLng => offset(TOWN_CENTRE, x, y);

export const MAIN_ROADS: { name: string; path: Pt[] }[] = [
  { name: 'Mill Road', path: [[-2400, 330], [-1300, 250], [-600, 180], [200, 260], [640, 180], [1300, 130], [2400, 260]] },
  { name: 'High Street', path: [[-300, 2400], [-200, 900], [-80, 235], [60, -500], [20, -1300], [120, -2400]] },
  { name: 'Station Road', path: [[820, 2400], [700, 800], [640, 180], [800, -600], [740, -1400], [860, -2400]] },
];

export const SIDE_ROADS: Pt[][] = [
  [[-2400, 700], [-1300, 640], [-230, 570], [675, 550], [1500, 590], [2400, 560]],
  [[-2400, 1080], [-1200, 1010], [-205, 930], [715, 900], [2400, 960]],
  [[-2400, 1500], [-240, 1390], [745, 1330], [2400, 1400]],
  [[-2400, -40], [-1200, -120], [0, -180], [715, -200], [1500, -160], [2400, -220]],
  [[-1150, -560], [-560, -520], [60, -500], [785, -560], [1500, -520], [2400, -600]],
  [[-720, -900], [40, -880], [770, -930], [2400, -900]],
  [[-300, -1300], [20, -1300], [740, -1400], [2400, -1300]],
  [[-1000, 2400], [-960, 1020], [-930, 215], [-900, -110], [-880, -540]],
  [[-640, 2400], [-610, 970], [-600, 180], [-560, -520], [-520, -890], [-300, -1300]],
  [[-1400, 2400], [-1350, 260], [-1300, -110]],
  [[260, 2400], [250, 915], [290, 245], [380, -190], [400, -530], [380, -905], [350, -1350]],
  [[1130, 2400], [1120, 575], [1150, 145], [1140, -180], [1180, -540], [1160, -915], [1200, -2400]],
  [[1580, 2400], [1560, 590], [1600, 160], [1560, -520], [1600, -2400]],
];

export const PARKS: Pt[][] = [
  [[-575, 130], [-120, 195], [-60, -140], [-520, -120]],
  [[1180, 880], [1530, 900], [1530, 620], [1150, 600]],
  [[100, -920], [350, -930], [330, -1290], [60, -1270]],
];

export const RIVER: Pt[] = [
  [-2400, -300], [-1700, -480], [-1250, -800], [-900, -1080], [-560, -1500], [-300, -1900], [-200, -2400],
];

export const SPOTS = {
  home: [-760, -330],
  school: [460, 735],
  work: [960, -370],
  gym: [140, 420],
  pitch: [1340, 750],
  grandad: [-1130, 820],
} satisfies Record<string, Pt>;

/** Omar's drive: work, up Station Road, along Mill Road to the house, and back. */
export const DRIVE: Pt[] = [
  [785, -370], [715, -200], [640, 180], [200, 260], [-80, 235], [-600, 180], [-575, -330], [-600, 180],
  [-80, 235], [200, 260], [640, 180], [715, -200],
];
export const WALK: Pt[] = [[-90, 290], [-205, 930], [250, 915], [290, 245], [200, 260]];
