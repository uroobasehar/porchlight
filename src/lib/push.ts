import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { inExpoGo } from './env';
import { supabase } from './supabase';

const supported = Platform.OS !== 'web' && !inExpoGo;
// Loaded only where it works. Expo Go on Android logs an error just for importing it.
export const notifications = () => import('expo-notifications');
let token: string | null = null;
const FLAG = 'push-registered';

/** True once the server can reach this phone, so the app needn't look for news itself. */
export const hasPush = async () => (await AsyncStorage.getItem(FLAG)) === 'yes';

async function setUpChannels() {
  const N = await notifications();
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('default', { name: 'Circle updates', importance: N.AndroidImportance.DEFAULT });
    await N.setNotificationChannelAsync('buzz', {
      name: 'Buzz messages', importance: N.AndroidImportance.HIGH, vibrationPattern: [0, 90, 70, 160],
    });
    await N.setNotificationChannelAsync('sos', {
      name: 'SOS alerts', importance: N.AndroidImportance.MAX, vibrationPattern: [0, 600, 200, 600, 200, 600],
    });
  }
}

export async function askForNotifications(): Promise<boolean> {
  if (!supported) return false;
  await setUpChannels(); // Android 13+ shows no prompt until a channel exists.
  const N = await notifications();
  return (await N.requestPermissionsAsync()).granted;
}

/** Tells the server which phone to notify. Safe to call on every launch. */
export async function registerPhone(): Promise<void> {
  if (!supported || !supabase || !Device.isDevice) return;
  const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
  try {
    await setUpChannels();
    if (!projectId) return; // Added by `npx eas-cli@latest init`. Until then alerts.ts does the job.
    const N = await notifications();
    if (!(await N.getPermissionsAsync()).granted) return;
    token = (await N.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
    await AsyncStorage.setItem(FLAG, error ? 'no' : 'yes');
  } catch {
    // Offline, or push credentials aren't set up yet. The next launch tries again.
  }
}

export async function unregisterPhone(): Promise<void> {
  if (token && supabase) await supabase.from('push_tokens').delete().eq('token', token);
  token = null;
  await AsyncStorage.removeItem(FLAG);
}

/** Runs `open` when someone taps a notification, including the one that launched the app. */
export function onNotificationTap(open: (circleId: string, userId: string, kind: string) => void): () => void {
  if (!supported) return () => {};
  let stop = () => {};
  let cancelled = false;
  const read = (data: Record<string, unknown> | undefined) => {
    if (typeof data?.circleId === 'string' && typeof data.userId === 'string') open(data.circleId, data.userId, String(data.kind ?? ''));
  };
  void notifications().then((N) => {
    if (cancelled) return;
    const first = N.getLastNotificationResponse();
    if (first) {
      read(first.notification.request.content.data);
      N.clearLastNotificationResponse();
    }
    const sub = N.addNotificationResponseReceivedListener((r) => read(r.notification.request.content.data));
    stop = () => sub.remove();
  });
  return () => { cancelled = true; stop(); };
}
