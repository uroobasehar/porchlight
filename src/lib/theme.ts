import { useColorScheme } from 'react-native';

/**
 * The look: a street of front doors under a sky that follows the real time of day, with flat,
 * bright blocks of colour for things you can do. Lamp yellow still means one thing only: someone's
 * light is on, so their location is live.
 */
const light = {
  bg: '#F5F6FF',
  surface: '#FFFFFF',
  sunken: '#E9ECFF',
  line: '#D9DDF5',
  text: '#14183A',
  muted: '#575E8A',
  action: '#2F3FE0',
  onAction: '#FFFFFF',
  lamp: '#FFB800',
  lampGlow: 'rgba(255, 184, 0, 0.36)',
  lampDim: '#D8BC7C',
  lampOff: '#A6AECB',
  doorOff: '#838CB0',
  alarm: '#D81E3A',
  alarmText: '#C8132F',
  onAlarm: '#FFFFFF',
  alarmSoft: '#FFE3E7',
  scrim: 'rgba(12, 15, 44, 0.5)',
  road: '#3B4068',
  pavement: '#C9CFEA',
  mapLand: '#E7EBF5',
  mapPark: '#C8E6C4',
  mapWater: '#AFD8F7',
  mapRoad: '#FFFFFF',
  mapLabel: '#6B749C',
};

const dark: typeof light = {
  bg: '#0D1030',
  surface: '#191D47',
  sunken: '#262B5E',
  line: '#343A72',
  text: '#F1F3FF',
  muted: '#A9B1DA',
  action: '#8C98FF',
  onAction: '#0D1030',
  lamp: '#FFC629',
  lampGlow: 'rgba(255, 198, 41, 0.34)',
  lampDim: '#A8905A',
  lampOff: '#5C659A',
  doorOff: '#575F8C',
  alarm: '#D81E3A',
  alarmText: '#FF93A2',
  onAlarm: '#FFFFFF',
  alarmSoft: '#4A1F3C',
  scrim: 'rgba(4, 5, 20, 0.65)',
  road: '#070920',
  pavement: '#2E3468',
  mapLand: '#1B2050',
  mapPark: '#1F4448',
  mapWater: '#163C6E',
  mapRoad: '#343B74',
  mapLabel: '#8C95C4',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Colour blocks for actions. The same in light and dark, always with dark ink on top. */
export const BLOCK = {
  buzz: '#FF8FB8',
  checkIn: '#5FE0B0',
  heading: '#7CC8FF',
  invite: '#FFA96B',
  light: '#FFD45C',
  drives: '#C3B1FF',
} as const;
export const BLOCK_INK = '#14183A';
/** Each kind of place has its own colour. */
export const PLACE_COLOR = {
  home: BLOCK.light, school: BLOCK.heading, work: BLOCK.drives, gym: BLOCK.invite, shop: BLOCK.buzz, park: BLOCK.checkIn, pin: BLOCK.heading,
} as const;
export type BlockName = keyof typeof BLOCK;

/** Everyone picks a front door. White text is readable on all of them. */
export const DOORS = {
  spruce: '#0F7A5F',
  cranberry: '#C92149',
  delft: '#2F55D4',
  plum: '#9A3B94',
  rust: '#BF4E0C',
  moss: '#4E7510',
  teal: '#0B7793',
  violet: '#6B45C9',
} as const;

export type DoorName = keyof typeof DOORS;
export const doorColor = (name: string): string => DOORS[name as DoorName] ?? DOORS.spruce;

/** Emoji people can hang on their door, and give to a circle. */
export const SIGNS = ['🌷', '🎸', '⚽', '🐱', '🐶', '🦊', '🐼', '🦄', '🚲', '🎮', '📚', '🎨', '☕', '🍕', '👑', '⭐', '🌙', '🔥', '🧤', '🌵'];
export const CIRCLE_SIGNS = ['🏡', '❤️', '🎉', '⚽', '🚗', '✈️', '🏕️', '🎓', '💼', '🏖️', '🎮', '🐾'];

export const font = {
  regular: 'Gabarito_400Regular',
  medium: 'Gabarito_500Medium',
  semibold: 'Gabarito_600SemiBold',
  bold: 'Gabarito_700Bold',
  black: 'Gabarito_900Black',
} as const;

export type Sky = { name: 'dawn' | 'day' | 'dusk' | 'night'; stops: [string, string, string]; hills: string; ink: string };

export const SKIES: Record<Sky['name'], Sky> = {
  dawn: { name: 'dawn', stops: ['#7FB8FF', '#FFC3B8', '#FFE2A8'], hills: '#E79AA5', ink: '#14183A' },
  day: { name: 'day', stops: ['#4FB4FF', '#9AD8FF', '#D9F2FF'], hills: '#6CCB9A', ink: '#14183A' },
  dusk: { name: 'dusk', stops: ['#2C2A78', '#D6457F', '#FFA04D'], hills: '#5A2466', ink: '#FFFFFF' },
  night: { name: 'night', stops: ['#0A0D33', '#1E2470', '#3B3F9E'], hills: '#141850', ink: '#FFFFFF' },
};

export function skyAt(hour: number): Sky {
  if (hour >= 5 && hour < 8) return SKIES.dawn;
  if (hour >= 8 && hour < 17) return SKIES.day;
  if (hour >= 17 && hour < 20) return SKIES.dusk;
  return SKIES.night;
}
