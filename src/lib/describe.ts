import { distanceM, formatDistance, formatSpeed } from './geo';
import type { Circle, CircleEvent, Member } from './types';

/** How bright someone's porch light is. */
export type Light = 'on' | 'dim' | 'off' | 'sos';

const MIN = 60_000;
/** Phones that aren't moving report less often, so these are generous. */
export const LIVE_FOR = 15 * MIN;
export const DIM_FOR = 120 * MIN;

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ago(iso: string, now: number): string {
  const min = Math.floor((now - Date.parse(iso)) / MIN);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function isPaused(m: Pick<Member, 'pausedAt' | 'pausedUntil'>, now: number): boolean {
  return !!m.pausedAt && (!m.pausedUntil || Date.parse(m.pausedUntil) > now);
}

export type Description = { light: Light; line: string };

export function describe(m: Member, circle: Circle, now: number): Description {
  if (m.sosSince) return { light: 'sos', line: `Sent an SOS ${ago(m.sosSince, now)}` };
  if (isPaused(m, now)) {
    return { light: 'off', line: m.pausedUntil ? `Paused until ${clock(m.pausedUntil)}` : 'Sharing paused' };
  }
  if (m.lat == null || m.lng == null || !m.updatedAt) {
    return { light: 'off', line: 'No location yet' };
  }

  const age = now - Date.parse(m.updatedAt);
  const light: Light = age < LIVE_FOR ? 'on' : age < DIM_FOR ? 'dim' : 'off';
  const place = circle.places.find((p) => p.id === m.placeId);

  if (light !== 'on') {
    const seen = ago(m.updatedAt, now);
    return { light, line: place ? `Last seen at ${place.name}, ${seen}` : `Last seen ${seen}` };
  }
  if (m.approximate) return { light, line: 'Sharing a rough area' };
  if (place) {
    return { light, line: m.placeSince ? `At ${place.name} since ${clock(m.placeSince)}` : `At ${place.name}` };
  }

  const mps = m.speed ?? 0;
  const here = { lat: m.lat, lng: m.lng };
  const goal = circle.places.find((p) => p.id === m.headingPlaceId);
  if (goal) return { light, line: `On the way to ${goal.name}, ${formatDistance(distanceM(here, goal))} to go` };
  const nearest = circle.places
    .map((p) => ({ name: p.name, d: distanceM(here, p) }))
    .sort((a, b) => a.d - b.d)[0];
  const near = nearest && nearest.d < 50_000 ? `, ${formatDistance(nearest.d)} from ${nearest.name}` : '';

  if (mps >= 7) return { light, line: `On the road at ${formatSpeed(mps)}${near}` };
  if (mps >= 2.5) return { light, line: `Moving at ${formatSpeed(mps)}${near}` };
  if (mps >= 0.8) return { light, line: `Walking${near}` };
  return { light, line: near ? `Out${near}` : 'Out and about' };
}

export function eventText(e: CircleEvent, myId: string, nameOf: (id: string | null) => string): string {
  const mine = e.actorId === myId;
  const who = mine ? 'You' : e.actorName;
  const place = e.placeName ?? 'a place';
  switch (e.kind) {
    case 'joined': return `${who} joined the circle`;
    case 'left': return `${who} left the circle`;
    case 'removed': return `${who} removed ${e.note ?? 'someone'}`;
    case 'arrive': return `${who} arrived at ${place}`;
    case 'leave': return `${who} left ${place}`;
    case 'check_in': return `${who} checked in: ${e.note}`;
    case 'ask': return mine ? `You asked ${nameOf(e.targetId)} to check in` : `${who} asked you to check in`;
    case 'watch_hit': {
      const what = e.note === 'leave' ? `left ${place}` : `arrived at ${place}`;
      return mine ? `${nameOf(e.targetId)} was told that you ${what}` : `You asked to know: ${who} ${what}`;
    }
    case 'paused': return `${who} paused sharing`;
    case 'resumed': return `${who} started sharing again`;
    case 'battery_low': return mine ? 'Your phone is low on battery' : `${who}'s phone is low on battery`;
    case 'buzz': {
      const to = e.targetId ? (mine ? ` to ${nameOf(e.targetId)}` : ' to you') : '';
      return `${who}${to}: ${e.note}`;
    }
    case 'heading': return e.placeName ? `${who} set off for ${place}` : `${who} set off`;
    case 'passed': return `${who} passed ${e.note}`;
    case 'nearly': return `${who} ${mine ? 'were' : 'was'} nearly at ${place}, ${formatDistance(Number(e.note))} to go`;
    case 'late': return mine ? `Your circle was told you’re late${e.placeName ? ` for ${place}` : ''}` : `${who} hadn’t reached ${e.placeName ?? 'the end of the trip'} in time`;
    case 'stopped': return `${who} stopped for 15 minutes on the way`;
    case 'quiet': return `${mine ? 'Your' : `${who}’s`} phone went quiet for 20 minutes on a trip`;
    case 'speeding': return `${who} drove at ${formatSpeed(Number(e.note) / 3.6)}`;
    case 'sos': return `${who} sent an SOS`;
    case 'sos_end': return `${who} ended the SOS`;
  }
}

/** An "are you OK?" that I haven't answered in this circle yet. */
export function openAsk(events: CircleEvent[], circleId: string, myId: string, now: number): CircleEvent | null {
  const mine = events.filter((e) => e.circleId === circleId);
  const ask = mine.find((e) => e.kind === 'ask' && e.targetId === myId);
  if (!ask || now - Date.parse(ask.createdAt) > 12 * 60 * MIN) return null;
  const answered = mine.some(
    (e) => e.kind === 'check_in' && e.actorId === myId && Date.parse(e.createdAt) >= Date.parse(ask.createdAt),
  );
  return answered ? null : ask;
}
