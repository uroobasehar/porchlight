import { distanceM, formatDistance, formatSpeed } from './geo';
import { clock, myZone, offsetOf } from './time';
import type { Circle, CircleEvent, Member, PlanItem } from './types';
import { cityAt, zoneAt } from './where';

export { clock };

/** How fresh someone's position is. 'air' means the plan says they're on a flight, train or boat. */
export type Light = 'on' | 'dim' | 'off' | 'sos' | 'air';

const MIN = 60_000;
/** Phones that aren't moving report less often, so these are generous. */
export const LIVE_FOR = 15 * MIN;
export const DIM_FOR = 120 * MIN;

export function ago(iso: string, now: number): string {
  const min = Math.floor((now - Date.parse(iso)) / MIN);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

/** "in 3 days", "tomorrow", "in 2 hr". */
export function until(iso: string, now: number): string {
  const min = Math.round((Date.parse(iso) - now) / MIN);
  if (min < 1) return 'now';
  if (min < 60) return `in ${min} min`;
  const h = Math.round(min / 60);
  if (h < 36) return `in ${h} hr`;
  return `in ${Math.round(h / 24)} days`;
}

export function isPaused(m: Pick<Member, 'pausedAt' | 'pausedUntil'>, now: number): boolean {
  return !!m.pausedAt && (!m.pausedUntil || Date.parse(m.pausedUntil) > now);
}

/** The time where someone is, when that isn't the time here. */
export function theirTime(m: Member, now: number): string | null {
  if (m.lat == null || m.lng == null) return null;
  const tz = zoneAt({ lat: m.lat, lng: m.lng });
  return offsetOf(tz, now) === offsetOf(myZone(), now) ? null : clock(now, tz);
}

const RIDES = { flight: 'In the air', train: 'On a train', bus: 'On a bus', boat: 'At sea', car: null, stay: null, other: null } as const;

/** The flight or train someone should be on right now, by the plan. */
export function rideNow(m: Member, circle: Circle, now: number): PlanItem | null {
  for (const plan of circle.plans) {
    if (!plan.people.includes(m.userId)) continue;
    for (const i of plan.items) {
      if (RIDES[i.kind] && i.endsAt && Date.parse(i.startsAt) <= now && now < Date.parse(i.endsAt) + 60 * MIN) return i;
    }
  }
  return null;
}

export type Description = { light: Light; line: string };

export function describe(m: Member, circle: Circle, now: number): Description {
  if (m.sosSince) return { light: 'sos', line: `Sent an SOS ${ago(m.sosSince, now)}` };
  if (isPaused(m, now)) {
    return { light: 'off', line: m.pausedUntil ? `Paused until ${clock(m.pausedUntil)}` : 'Sharing paused' };
  }

  const age = m.updatedAt ? now - Date.parse(m.updatedAt) : Infinity;
  const light: Light = m.lat == null ? 'off' : age < LIVE_FOR ? 'on' : age < DIM_FOR ? 'dim' : 'off';
  if (light !== 'on') {
    const ride = rideNow(m, circle, now);
    if (ride) {
      const to = ride.to ? ` to ${ride.to}` : '';
      const lands = clock(ride.endsAt!);
      const word = ride.kind === 'flight' ? 'lands' : 'arrives';
      return Date.parse(ride.endsAt!) > now
        ? { light: 'air', line: `${RIDES[ride.kind]}${to}, ${word} ${lands} your time` }
        : { light: 'air', line: `Due in${ride.to ? ` ${ride.to}` : ''} at ${lands}, no signal yet` };
    }
  }
  if (m.lat == null || m.lng == null || !m.updatedAt) return { light: 'off', line: 'No location yet' };

  const here = { lat: m.lat, lng: m.lng };
  const place = circle.places.find((p) => p.id === m.placeId);
  const city = cityAt(here);
  const town = city && `${city.near ? 'near' : 'in'} ${city.name}`;

  if (light !== 'on') {
    const seen = ago(m.updatedAt, now);
    return { light, line: `Last seen ${place ? `at ${place.name}, ` : town ? `${town}, ` : ''}${seen}` };
  }
  if (m.approximate) return { light, line: city ? `Around ${city.name}, rough area` : 'Sharing a rough area' };
  if (place) {
    return { light, line: m.placeSince ? `At ${place.name} since ${clock(m.placeSince)}` : `At ${place.name}` };
  }

  const mps = m.speed ?? 0;
  const goal = circle.places.find((p) => p.id === m.headingPlaceId);
  if (goal) return { light, line: `On the way to ${goal.name}, ${formatDistance(distanceM(here, goal))} to go` };
  const nearest = circle.places
    .map((p) => ({ name: p.name, d: distanceM(here, p) }))
    .sort((a, b) => a.d - b.d)[0];
  const near = nearest && nearest.d < 20_000 ? `${formatDistance(nearest.d)} from ${nearest.name}` : null;
  const spot = near ? `, ${near}` : town ? ` ${town}` : '';

  if (mps >= 7) return { light, line: `On the road at ${formatSpeed(mps)}${spot}` };
  if (mps >= 2.5) return { light, line: `Moving at ${formatSpeed(mps)}${spot}` };
  if (mps >= 0.8) return { light, line: `Walking${spot}` };
  if (near) return { light, line: `Out, ${near}` };
  return { light, line: city ? `${city.near ? 'Near' : 'In'} ${city.name}, ${city.country}` : 'Out and about' };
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
    case 'battery_low': return mine ? 'Your phone is low on battery' : `${who}’s phone is low on battery`;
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
    case 'city': return `${who} reached ${e.note}`;
    case 'planned': return `${who} planned a trip: ${e.note}`;
    case 'meet': return `${who} asked everyone to meet at ${place}`;
    case 'meet_there': return `${who} got to ${place}`;
    case 'missed': return mine ? 'Your circle was told you missed your daily check-in' : `${who} missed the daily check-in`;
    case 'sos': return `${who} sent an SOS`;
    case 'sos_end': return `${who} ended the SOS`;
    default: return `${who} did something this version of the app doesn’t know yet`;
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
