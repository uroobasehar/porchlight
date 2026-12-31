import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform, Vibration } from 'react-native';
import { formatDistance, formatSpeed } from './geo';
import { hasPush, notifications } from './push';
import { clock } from './time';
import type { CircleEvent, EventKind } from './types';

/**
 * Turns new events into something you notice.
 *
 *  - App open: a banner and a buzz, straight away.
 *  - App closed, with push set up: the server sends a push notification.
 *  - App closed, without push: the background location update also checks for news, about once a
 *    minute, and this shows a normal phone notification. So alerts work with no Firebase account.
 */

const QUIET: EventKind[] = ['left', 'removed', 'paused', 'resumed'];
const LOUD: EventKind[] = ['buzz', 'ask', 'sos', 'late', 'stopped', 'quiet', 'meet', 'missed'];
/** These also get a banner while the app is open. */
const BANNER: EventKind[] = [...LOUD, 'passed', 'nearly', 'arrive', 'watch_hit', 'city', 'planned', 'meet_there'];
const done = new Set<string>();
const key = (userId: string) => `alerts-seen:${userId}`;

export function alertText(e: CircleEvent, circleName: string): { title: string; body: string } {
  const who = e.actorName;
  const place = e.placeName ?? 'a place';
  const say = (body: string) => ({ title: circleName, body });
  switch (e.kind) {
    case 'sos': return { title: `SOS from ${who}`, body: 'They need help. Open to see where they are.' };
    case 'buzz': return { title: `${who} buzzed ${e.targetId ? 'you' : circleName}`, body: e.note ?? '' };
    case 'ask': return say(`${who} asked you to check in`);
    case 'check_in': return say(`${who}: ${e.note}`);
    case 'arrive': return say(`${who} arrived at ${place}`);
    case 'leave': return say(`${who} left ${place}`);
    case 'watch_hit': return say(`${who} ${e.note === 'leave' ? 'left' : 'arrived at'} ${place}`);
    case 'heading': return say(e.placeName ? `${who} is on the way to ${place}` : `${who} has set off`);
    case 'passed': return say(`${who} passed ${e.note}`);
    case 'nearly': return say(`${who} is nearly at ${place}, ${formatDistance(Number(e.note))} to go`);
    case 'late': return say(`${who} hasn’t reached ${e.placeName ?? 'the end of their trip'} yet, and said they would by now`);
    case 'stopped': return say(`${who} has been stopped for 15 minutes on the way`);
    case 'quiet': return say(`${who}’s phone hasn’t sent a location for 20 minutes, in the middle of a trip`);
    case 'speeding': return say(`${who} is driving at ${formatSpeed(Number(e.note) / 3.6)}`);
    case 'city': return say(`${who} is now in ${e.note}`);
    case 'planned': return say(`${who} planned a trip: ${e.note}`);
    case 'meet': return say(`${who} wants to meet at ${place}${e.note ? `, ${clock(e.note)}` : ''}`);
    case 'meet_there': return say(`${who} is at ${place}`);
    case 'missed': return say(`${who} hasn’t checked in today, and said they would by ${e.note}`);
    case 'battery_low': return say(`${who}’s phone is low on battery`);
    case 'sos_end': return say(`${who} ended the SOS`);
    case 'joined': return say(`${who} joined the circle`);
    default: return say(`${who} changed something`);
  }
}

async function showNotification(e: CircleEvent, circleName: string) {
  const N = await notifications();
  const { title, body } = alertText(e, circleName);
  const channelId = e.kind === 'sos' ? 'sos' : LOUD.includes(e.kind) ? 'buzz' : 'default';
  await N.scheduleNotificationAsync({
    identifier: e.id,
    content: { title, body, sound: 'default', data: { circleId: e.circleId, userId: e.actorId, kind: e.kind } },
    trigger: Platform.OS === 'android' ? { channelId } : null,
  });
}

/**
 * Counts everything so far as seen, so old news doesn't come flooding in after signing in.
 * Goes by the newest event, not the phone's clock, which can be wrong.
 */
export async function startFresh(userId: string, events: CircleEvent[], always = false): Promise<void> {
  if (!always && (await AsyncStorage.getItem(key(userId)))) return;
  await AsyncStorage.setItem(key(userId), events[0]?.createdAt ?? new Date(0).toISOString());
}

/**
 * Handles events that just arrived. `banner` shows one inside the app.
 */
export async function handleNews(
  userId: string,
  events: CircleEvent[],
  circleName: (id: string) => string,
  banner: (e: CircleEvent) => void,
): Promise<void> {
  const seen = await AsyncStorage.getItem(key(userId));
  if (!seen) return;
  const fresh = events
    .filter((e) => e.actorId !== userId && !done.has(e.id) && !QUIET.includes(e.kind) && Date.parse(e.createdAt) > Date.parse(seen))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (!fresh.length) return;
  fresh.forEach((e) => done.add(e.id));
  await AsyncStorage.setItem(key(userId), fresh[fresh.length - 1]!.createdAt);

  if (AppState.currentState === 'active') {
    const top = [...fresh].reverse().find((e) => e.kind === 'sos') ?? [...fresh].reverse().find((e) => LOUD.includes(e.kind)) ?? [...fresh].reverse().find((e) => BANNER.includes(e.kind));
    if (top) {
      Vibration.vibrate(top.kind === 'sos' ? [0, 500, 150, 500, 150, 500] : LOUD.includes(top.kind) ? [0, 90, 70, 160] : 90);
      banner(top);
    }
    return;
  }
  if (Platform.OS === 'web' || (await hasPush())) return;
  for (const e of fresh.slice(-5)) await showNotification(e, circleName(e.circleId)).catch(() => {});
}

/** Runs with each background location update. */
export async function checkForNews(db: SupabaseClient, userId: string, toEvent: (row: Record<string, unknown>) => CircleEvent): Promise<void> {
  if (AppState.currentState === 'active' || (await hasPush())) return;
  const seen = await AsyncStorage.getItem(key(userId));
  if (!seen) return;
  const { data } = await db
    .from('events')
    .select('*, circles(name), places(notify_arrive, notify_leave)')
    .gt('created_at', seen)
    .neq('actor_id', userId)
    .order('created_at')
    .limit(20);
  if (!data?.length) return;
  const wanted = data.filter((r) =>
    r.kind === 'arrive' ? r.places?.notify_arrive : r.kind === 'leave' ? r.places?.notify_leave : true);
  const names = new Map(data.map((r) => [r.circle_id as string, (r.circles?.name as string | undefined) ?? 'Your circle']));
  await handleNews(userId, wanted.map(toEvent), (id) => names.get(id) ?? 'Your circle', () => {});
}
