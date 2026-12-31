import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';
import { checkForNews } from './alerts';
import { toEvent } from './backend/supabase';
import { inExpoGo } from './env';
import { distanceM } from './geo';
import { cityAt } from './where';
import { notifications } from './push';
import { supabase } from './supabase';

const TASK = 'porchlight-location';
const CITY = 'last-city';

/**
 * Tells the circles when someone reaches another country, or a city more than 100 km from the last
 * one. Passing through at speed doesn't count, so a motorway drive isn't a string of alerts.
 */
async function announceCity(loc: Location.LocationObject): Promise<void> {
  const here = { lat: loc.coords.latitude, lng: loc.coords.longitude };
  const speed = loc.coords.speed ?? 0;
  const city = (loc.coords.accuracy ?? 0) <= 2000 ? cityAt(here) : null;
  if (!supabase || !city || speed > 70) return;
  const last = JSON.parse((await AsyncStorage.getItem(CITY)) ?? 'null') as { name: string; cc: string; lat: number; lng: number } | null;
  const keep = () => AsyncStorage.setItem(CITY, JSON.stringify({ name: city.name, cc: city.cc, ...here }));
  if (!last) return keep(); // The first one is just where they started.
  const moved = distanceM(last, here);
  const abroad = city.cc !== last.cc && moved > 5_000;
  if (!abroad && (moved < 100_000 || speed > 8 || city.name === last.name)) return;
  const { error } = await supabase.rpc('announce_city', { p_city: city.name, p_country: city.country });
  if (!error) await keep();
}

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
  await announceCity(loc);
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

/**
 * Two speeds. Normal reports about once a minute and goes easy on the battery. On a trip it uses GPS
 * and reports about every ten seconds, so a checkpoint isn't noticed a kilometre too late.
 */
const PACE = 'location-pace';
let fast: boolean | null = null;

const options = (trip: boolean): Location.LocationTaskOptions => ({
  accuracy: trip ? Location.Accuracy.High : Location.Accuracy.Balanced,
  // Android reports on a timer, so a phone sitting still keeps its light on.
  // iOS reports on movement, which is kinder to its battery.
  timeInterval: trip ? 10_000 : 60_000,
  distanceInterval: Platform.OS === 'ios' ? (trip ? 15 : 30) : 0,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: trip ? 'You’re on the road' : 'Your circle can see you',
    notificationBody: 'Sharing your location. Open Porchlight to pause.',
    notificationColor: '#0F5C6E',
  },
});

export async function setPace(trip: boolean): Promise<void> {
  if (Platform.OS === 'web' || inExpoGo) return;
  fast ??= (await AsyncStorage.getItem(PACE)) === 'trip';
  // Android only allows this change while the app is open. The store asks again when it is.
  if (fast === trip || AppState.currentState !== 'active') return;
  fast = trip;
  await AsyncStorage.setItem(PACE, trip ? 'trip' : 'normal');
  watching?.remove();
  watching = null;
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.startLocationUpdatesAsync(TASK, options(trip));
  await startSharing();
}

export async function startSharing(): Promise<LocationAccess> {
  const access = await getAccess();
  if (access !== 'open' && access !== 'always') return access;

  fast ??= (await AsyncStorage.getItem(PACE)) === 'trip';
  // Finer updates while the app is open.
  watching ??= await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, timeInterval: fast ? 5_000 : 15_000, distanceInterval: fast ? 5 : 10 },
    (loc) => { void report(loc).catch(() => {}); },
  );

  if (access === 'always' && !(await Location.hasStartedLocationUpdatesAsync(TASK))) {
    await Location.startLocationUpdatesAsync(TASK, options(fast));
  }
  return access;
}

export async function stopSharing(): Promise<void> {
  watching?.remove();
  watching = null;
  await AsyncStorage.removeItem(CITY);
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

/** Turns "Kalar Kahar" into spots on the map, nearest first. Uses the phone's own address lookup. */
export async function findSpots(text: string, near: { lat: number; lng: number } | null): Promise<{ name: string; lat: number; lng: number }[]> {
  const hits = (await Location.geocodeAsync(text)).slice(0, 5);
  const named = await Promise.all(hits.map(async (h) => {
    const spot = { lat: h.latitude, lng: h.longitude };
    return { ...spot, name: (await nameOfSpot(spot, true)) ?? text };
  }));
  return near ? named.sort((a, b) => distanceM(near, a) - distanceM(near, b)) : named;
}

/** A short name for a spot, such as its road. Null if the phone doesn't know. */
export async function nameOfSpot(p: { lat: number; lng: number }, long = false): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return null;
    const [a] = await Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng });
    if (!a) return null;
    const plain = a.name && !/^[\d\s\-+,/]*$/.test(a.name) && !a.name.includes('+') ? a.name : null;
    const short = a.street ?? plain ?? a.district ?? a.city;
    if (!long) return short;
    return [...new Set([plain ?? a.street, a.district, a.city].filter(Boolean))].slice(0, 3).join(', ') || null;
  } catch {
    return null;
  }
}

export type Health = { location: LocationAccess; alerts: boolean; battery: boolean };

/** Whether anything in the phone's settings could stop people from seeing you, or you from hearing them. */
export async function checkHealth(): Promise<Health> {
  if (Platform.OS === 'web') return { location: 'open', alerts: false, battery: true };
  const [location, alerts, limited] = await Promise.all([
    getAccess(),
    inExpoGo ? true : notifications().then((N) => N.getPermissionsAsync()).then((p) => p.granted),
    Platform.OS === 'android' ? Battery.isBatteryOptimizationEnabledAsync().catch(() => false) : false,
  ]);
  return { location, alerts, battery: !limited };
}
