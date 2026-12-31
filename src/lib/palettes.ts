/**
 * The colours of every theme, light and dark. Plain data, so scripts can check it.
 * Two colours never change between themes, because they carry meaning: lamp yellow is "live now",
 * and red is "something is wrong".
 */
export type Palette = {
  bg: string;
  /** Sheets, dialogs, and anything that floats over the map. */
  surface: string;
  sunken: string;
  line: string;
  text: string;
  muted: string;
  action: string;
  onAction: string;
  /** A quiet wash of the action colour. */
  soft: string;
};

const theme = (
  label: string, light: [string, string, string, string, string, string, string, string], dark: [string, string, string, string, string, string, string, string, string],
): { label: string; light: Palette; dark: Palette } => {
  const [bg, surface, sunken, line, text, muted, action, soft] = light;
  const [dbg, dsurface, dsunken, dline, dtext, dmuted, daction, donAction, dsoft] = dark;
  return {
    label,
    light: { bg, surface, sunken, line, text, muted, action, onAction: '#FFFFFF', soft },
    dark: { bg: dbg, surface: dsurface, sunken: dsunken, line: dline, text: dtext, muted: dmuted, action: daction, onAction: donAction, soft: dsoft },
  };
};

export const THEMES = {
  harbour: theme('Harbour',
    ['#F6F9F9', '#FFFFFF', '#EAF0F1', '#DBE4E6', '#10242B', '#53666D', '#0F5C6E', '#DCEBEE'],
    ['#0B1518', '#132126', '#1C2C32', '#293C43', '#E9F1F3', '#98ACB3', '#86CBD9', '#07242B', '#17363E']),
  cedar: theme('Cedar',
    ['#F6F8F5', '#FFFFFF', '#E9EEE7', '#DAE2D7', '#17231B', '#56665B', '#2B6244', '#DDEBE1'],
    ['#0D1410', '#15201A', '#1E2B23', '#2C3B32', '#EBF2ED', '#9CAFA3', '#95CDA9', '#0B2415', '#1B3526']),
  saffron: theme('Saffron',
    ['#FBF9F4', '#FFFFFF', '#F2EDE0', '#E5DECC', '#2A2212', '#6A5E47', '#875500', '#F8E8C4'],
    ['#15110A', '#201A10', '#2C2517', '#3E3422', '#F6EFE0', '#B9AB8D', '#F2BE55', '#2B1D00', '#3B2C0E']),
  rosewater: theme('Rosewater',
    ['#FBF7F8', '#FFFFFF', '#F3EAED', '#E7DADE', '#2B171D', '#6E565D', '#9B2F52', '#F7DFE6'],
    ['#170E11', '#22161A', '#2F2025', '#422D34', '#F7ECEF', '#BEA4AC', '#F0A0B8', '#3A0D1D', '#40202B']),
  night: theme('Night train',
    ['#F8F7FC', '#FFFFFF', '#EDEBF6', '#DFDCED', '#1B1830', '#5C5876', '#4F44A3', '#E4E0F6'],
    ['#0F0D18', '#191627', '#242036', '#353049', '#EFEDF8', '#A9A3C5', '#B9B0F4', '#1C1546', '#2D2750']),
  ink: theme('Ink',
    ['#F8F8F8', '#FFFFFF', '#EDEDED', '#DEDEDE', '#111111', '#5C5C5C', '#111111', '#E6E6E6'],
    ['#000000', '#121212', '#1F1F1F', '#2F2F2F', '#F5F5F5', '#A3A3A3', '#F5F5F5', '#000000', '#2B2B2B']),
};

export type ThemeName = keyof typeof THEMES;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** `amount` of `b` stirred into `a`. */
export const mix = (a: string, b: string, amount: number): string =>
  `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i]! - v) * amount).toString(16).padStart(2, '0')).join('')}`;

/** Everything else is worked out from the nine colours above, the same way in every theme. */
export function fullPalette(name: ThemeName, dark: boolean) {
  const p = THEMES[name][dark ? 'dark' : 'light'];
  const grey = name === 'ink';
  const water = grey ? (dark ? '#2A2A2A' : '#CFCFCF') : dark ? '#2C5A78' : '#8FBBD0';
  const green = grey ? (dark ? '#1D1D1D' : '#DADADA') : dark ? '#2F5A42' : '#A4C9A2';
  return {
    ...p,
    dark,
    lamp: '#F5A800',
    lampDim: dark ? '#8F7F55' : '#C3B083',
    /** The ring of someone who isn't sharing. */
    off: dark ? '#5C5F63' : '#A9ADB1',
    alarm: '#C4253C',
    onAlarm: '#FFFFFF',
    alarmText: dark ? '#FF9AA6' : '#B01E34',
    alarmSoft: dark ? mix(p.surface, '#C4253C', 0.28) : mix(p.surface, '#C4253C', 0.1),
    scrim: dark ? 'rgba(0, 0, 0, 0.66)' : 'rgba(12, 18, 22, 0.44)',
    /** On a dark map a shadow alone doesn't show, so floating things also get a fine edge. */
    shadow: dark ? `0 0 0 1px ${p.line}, 0 2px 14px rgba(0, 0, 0, 0.5)` : '0 2px 14px rgba(16, 24, 32, 0.12)',
    mapLand: dark ? mix(p.bg, p.sunken, 0.45) : mix(p.bg, p.sunken, 0.7),
    mapGreen: mix(dark ? p.sunken : p.sunken, green, dark ? 0.35 : 0.42),
    mapWater: mix(p.sunken, water, dark ? 0.42 : 0.55),
    mapBuilding: dark ? mix(p.sunken, p.line, 0.3) : mix(p.sunken, p.line, 0.6),
    mapRoad: dark ? mix(p.line, p.muted, 0.12) : '#FFFFFF',
    mapRoadEdge: dark ? p.bg : p.line,
    mapLabel: p.muted,
    mapHalo: dark ? p.bg : mix(p.bg, '#FFFFFF', 0.5),
  };
}
export type Colors = ReturnType<typeof fullPalette>;

/** Everyone picks one. White text is readable on all of them. */
export const PEOPLE = {
  spruce: '#2E6B57', teal: '#24708A', delft: '#3D5CB0', violet: '#6353AE', plum: '#8A4585', cranberry: '#B03A57', rust: '#A9552A', moss: '#627029',
} as const;
