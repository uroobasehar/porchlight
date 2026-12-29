import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { inExpoGo } from './env';
import { supabase } from './supabase';

const supported = Platform.OS !== 'web' && !inExpoGo;
// Loaded only where it works. Expo Go on Android logs an error just for importing it.
const notifications = () => import('expo-notifications');
let token: string | null = null;

async function setUpChannels() {
  const N = await notifications();
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync('default', { name: 'Circle updates', importance: N.AndroidImportance.DEFAULT });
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
  if (!projectId) return; // Added by `npx eas-cli@latest init`.
  try {
    await setUpChannels();
    const N = await notifications();
    if (!(await N.getPermissionsAsync()).granted) return;
    token = (await N.getExpoPushTokenAsync({ projectId })).data;
    await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  } catch {
    // Offline, or push credentials aren't set up yet. The next launch tries again.
  }
}

export async function unregisterPhone(): Promise<void> {
  if (token && supabase) await supabase.from('push_tokens').delete().eq('token', token);
  token = null;
}

/** Runs `open` when someone taps a notification, including the one that launched the app. */
export function onNotificationTap(open: (circleId: string, userId: string) => void): () => void {
  if (!supported) return () => {};
  let stop = () => {};
  let cancelled = false;
  const read = (data: Record<string, unknown> | undefined) => {
    if (typeof data?.circleId === 'string' && typeof data.userId === 'string') open(data.circleId, data.userId);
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
