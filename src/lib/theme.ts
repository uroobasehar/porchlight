import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { create } from 'zustand';
import { setUnits, type Units } from './geo';
import { fullPalette, PEOPLE, THEMES, type Colors, type ThemeName } from './palettes';

export { THEMES, type Colors, type ThemeName };

export type Mode = 'auto' | 'light' | 'dark';
type Look = { theme: ThemeName; mode: Mode; units: Units; ready: boolean };

export const useLook = create<Look>(() => ({ theme: 'harbour', mode: 'auto', units: 'auto', ready: false }));

// The keyboard and the phone's own pop-ups follow this. The browser has no such setting.
const tellPhone = (mode: Mode) => {
  if (Platform.OS !== 'web') Appearance.setColorScheme(mode === 'auto' ? 'unspecified' : mode);
};

export async function loadLook(): Promise<void> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem('look')) ?? '{}') as Partial<Look>;
    const mode = saved.mode === 'light' || saved.mode === 'dark' ? saved.mode : 'auto';
    const units = saved.units === 'km' || saved.units === 'mi' ? saved.units : 'auto';
    setUnits(units);
    useLook.setState({ theme: saved.theme && saved.theme in THEMES ? saved.theme : 'harbour', mode, units });
    if (mode !== 'auto') tellPhone(mode);
  } catch {
    // Nothing saved yet, or it can't be read. The defaults are fine.
  }
  useLook.setState({ ready: true });
}

export function setLook(next: Partial<Pick<Look, 'theme' | 'mode' | 'units'>>): void {
  if (next.units) setUnits(next.units);
  useLook.setState(next);
  const { theme, mode, units } = useLook.getState();
  if (next.mode) tellPhone(mode);
  AsyncStorage.setItem('look', JSON.stringify({ theme, mode, units })).catch(() => {});
}

export function useColors(): Colors {
  const { theme, mode } = useLook();
  const phoneIsDark = useColorScheme() === 'dark';
  const dark = mode === 'auto' ? phoneIsDark : mode === 'dark';
  return useMemo(() => fullPalette(theme, dark), [theme, dark]);
}

export type PersonColor = keyof typeof PEOPLE;
export const PERSON_COLORS = Object.keys(PEOPLE) as PersonColor[];
export const personColor = (name: string): string => PEOPLE[name as PersonColor] ?? PEOPLE.spruce;

/** Emoji people can wear instead of initials, and give to a circle. */
export const SIGNS = ['🌷', '🎸', '⚽', '🐱', '🐶', '🦊', '🐼', '🦄', '🚲', '🎮', '📚', '🎨', '☕', '🍕', '👑', '⭐', '🌙', '🔥', '🧤', '🌵'];
export const CIRCLE_SIGNS = ['🏡', '❤️', '✈️', '🏕️', '🏖️', '🚗', '🎉', '⚽', '🎓', '💼', '🎮', '🐾'];

export const font = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
} as const;

/** The sky at an hour of the day, 0 to 24, and where the sun or moon stands in it (0 to 1 across). */
export type Sky = { top: string; bottom: string; ground: string; orb: string; across: number; up: number; night: boolean };

export function skyAt(hour: number): Sky {
  const night = hour < 5 || hour >= 20;
  // The sun rises at 6 and sets at 19. The moon takes the other half.
  const across = night ? (((hour - 19 + 24) % 24) / 11) : (hour - 5) / 15;
  const up = Math.sin(Math.max(0, Math.min(1, across)) * Math.PI);
  if (night) return { top: '#101B33', bottom: '#33456B', ground: '#0B1222', orb: '#EEF1F6', across, up, night };
  if (hour < 8) return { top: '#6E93B8', bottom: '#F3CDB0', ground: '#5B6E80', orb: '#FFF1D6', across, up, night };
  if (hour < 17) return { top: '#86B9DA', bottom: '#DCECF2', ground: '#6E9A8C', orb: '#FFF6DC', across, up, night };
  return { top: '#4A4A78', bottom: '#EBA27C', ground: '#3A3350', orb: '#FFD9A3', across, up, night };
}
