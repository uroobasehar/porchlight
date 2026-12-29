import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { checkForNews } from './alerts';
import { toEvent } from './backend/supabase';
import { inExpoGo } from './env';
import { supabase } from './supabase';

const TASK = 'porchlight-location';

async function report(loc: Location.LocationObject): Promise<void> {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  const [level, state] = await Promise.all([
    Battery.getBatteryLevelAsync().catch(() => -1),
    Battery.getBatteryStateAsync().catch(() => Battery.BatteryState.UNKNOWN),
  ]);
  await supabase.rpc('report_location', {
    p_lat: loc.coords.latitude,
    p_lng: loc.coords.longitude,
    p_accuracy: loc.coords.accuracy,
    p_speed: loc.coords.speed,
    p_heading: loc.coords.heading,
    p_battery: level < 0 ? null : level,
    p_charging: state === Battery.BatteryState.CHARGING || state === Battery.BatteryState.FULL,
    p_at: new Date(loc.timestamp).toISOString(),
  });
}

if (Platform.OS !== 'web' && !inExpoGo) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    const latest = data?.locations.at(-1);
    if (error || !latest) return;
    try {
      await report(latest);
      const { data: auth } = (await supabase?.auth.getSession()) ?? {};
      if (supabase && auth?.session) await checkForNews(supabase, auth.session.user.id, toEvent);
    } catch {
      // No signal. The next update carries a newer position, so this one can be dropped.
    }
  });
}

/** 'always' keeps the circle up to date in the background; 'open' only while the app is open. */
export type LocationAccess = 'unasked' | 'denied' | 'open' | 'always';

export async function getAccess(): Promise<LocationAccess> {
  if (Platform.OS === 'web') return 'open';
  const fg = await Location.getForegroundPermissionsAsync();
  if (!fg.granted) return fg.canAskAgain && fg.status === 'undetermined' ? 'unasked' : 'denied';
  if (inExpoGo) return 'open';
  const bg = await Location.getBackgroundPermissionsAsync();
  return bg.granted ? 'always' : 'open';
}

/** The phone insists on two steps: first "while using", then "always". */
export async function requestAccess(): Promise<LocationAccess> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.granted && !inExpoGo && Platform.OS !== 'web') await Location.requestBackgroundPermissionsAsync();
  return getAccess();
}

let watching: Location.LocationSubscription | null = null;

export async function startSharing(): Promise<LocationAccess> {
  const access = await getAccess();
  if (access !== 'open' && access !== 'always') return access;

  // Finer updates while the app is open.
  watching ??= await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 10 },
    (loc) => { void report(loc).catch(() => {}); },
  );

  if (access === 'always' && !(await Location.hasStartedLocationUpdatesAsync(TASK))) {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.Balanced,
      // Android reports on a timer, so a phone sitting still keeps its light on.
      // iOS reports on movement, which is kinder to its battery.
      timeInterval: 60_000,
      distanceInterval: Platform.OS === 'ios' ? 30 : 0,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'Your porch light is on',
        notificationBody: 'Sharing your location with your circles. Open the app to pause.',
        notificationColor: '#14183A',
      },
    });
  }
  return access;
}

export async function stopSharing(): Promise<void> {
  watching?.remove();
  watching = null;
  if (Platform.OS === 'web' || inExpoGo) return;
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
}

/** The best position available within a few seconds. Used by SOS and by "add a place". */
export async function whereAmI(): Promise<{ lat: number; lng: number } | null> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
    const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    const giveUp = new Promise<null>((done) => setTimeout(() => done(null), 5000));
    const loc = (await Promise.race([fresh, giveUp])) ?? (await Location.getLastKnownPositionAsync());
    return loc ? { lat: loc.coords.latitude, lng: loc.coords.longitude } : null;
  } catch {
    return null;
  }
}
