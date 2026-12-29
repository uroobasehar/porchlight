import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
/** Optional https address that opens the app, e.g. https://example.com. See the README. */
export const INVITE_URL = (process.env.EXPO_PUBLIC_INVITE_URL ?? '').replace(/\/$/, '');
/** Vector map styles from OpenFreeMap. They're free and need no key. */
export const MAP_STYLE = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/fiord',
};

export const hasServer = SUPABASE_URL !== '' && SUPABASE_KEY !== '';

/** Expo Go can't run background location or receive Android push, so those are skipped there. */
export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** The map library is part of real builds only. Expo Go and the browser draw the demo town. */
export const hasNativeMap = Platform.OS !== 'web' && !inExpoGo;
