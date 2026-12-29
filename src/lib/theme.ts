import { useColorScheme } from 'react-native';

/**
 * Lamp yellow means one thing in this app: someone's light is on, so their location is live.
 * Buttons and decoration never use it.
 */
const light = {
  bg: '#EDF1F7',
  surface: '#FFFFFF',
  sunken: '#E3E9F2',
  line: '#D3DBE7',
  text: '#1A2340',
  muted: '#566080',
  action: '#1A2340',
  onAction: '#FFFFFF',
  lamp: '#FFC22E',
  lampGlow: 'rgba(255, 194, 46, 0.38)',
  lampDim: '#D9BE82',
  lampOff: '#A9B2C6',
  doorOff: '#8793AF',
  alarm: '#C42B1C',
  alarmText: '#C42B1C',
  onAlarm: '#FFFFFF',
  alarmSoft: '#FBE7E4',
  scrim: 'rgba(16, 23, 46, 0.45)',
  mapLand: '#E6EBF2',
  mapPark: '#CFE0CF',
  mapWater: '#BCD2E8',
  mapRoad: '#FFFFFF',
  mapLabel: '#7480A0',
};

const dark: typeof light = {
  bg: '#111830',
  surface: '#1A2340',
  sunken: '#232E50',
  line: '#313D63',
  text: '#EEF2FA',
  muted: '#A5B0CE',
  action: '#EEF2FA',
  onAction: '#1A2340',
  lamp: '#FFC93F',
  lampGlow: 'rgba(255, 201, 63, 0.32)',
  lampDim: '#A8915A',
  lampOff: '#5B678C',
  doorOff: '#57638A',
  alarm: '#D13C2B',
  alarmText: '#FF9485',
  onAlarm: '#FFFFFF',
  alarmSoft: '#47232B',
  scrim: 'rgba(5, 8, 20, 0.6)',
  mapLand: '#1D2747',
  mapPark: '#21403E',
  mapWater: '#173459',
  mapRoad: '#33406A',
  mapLabel: '#8390B5',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Everyone picks a front door. White text is readable on all of them. */
export const DOORS = {
  spruce: '#2B6A5B',
  cranberry: '#AE3347',
  delft: '#3659AB',
  plum: '#84487A',
  rust: '#AD5216',
  moss: '#4C6B1E',
  teal: '#1B7285',
  violet: '#66499A',
} as const;

export type DoorName = keyof typeof DOORS;
export const doorColor = (name: string): string => DOORS[name as DoorName] ?? DOORS.spruce;

export const font = {
  regular: 'FamiljenGrotesk_400Regular',
  medium: 'FamiljenGrotesk_500Medium',
  semibold: 'FamiljenGrotesk_600SemiBold',
  bold: 'FamiljenGrotesk_700Bold',
} as const;
