import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
/** Optional https address that opens the app, e.g. https://example.com. See the README. */
export const INVITE_URL = (process.env.EXPO_PUBLIC_INVITE_URL ?? '').replace(/\/$/, '');

export const hasServer = SUPABASE_URL !== '' && SUPABASE_KEY !== '';

/** Expo Go can't run background location or receive Android push, so those are skipped there. */
export const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** iPhones use Apple Maps, and Expo Go brings its own key. Android builds need a Google Maps key. */
export const hasNativeMap = Platform.OS === 'ios' || inExpoGo || Constants.expoConfig?.extra?.googleMaps === true;
