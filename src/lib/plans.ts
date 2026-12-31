import { clock } from './describe';
import { clockGap, dayLabel, daysBetween, today, wall } from './time';
import type { ItemKind, Plan, PlanItem } from './types';
import { findCities, zoneAt, type City } from './where';

type KindInfo = { label: string; title: string; example: string; moves: boolean; starts: string; ends: string };
export const KINDS: Record<ItemKind, KindInfo> = {
  flight: { label: 'Flight', title: 'Flight number', example: 'PK 303', moves: true, starts: 'Leaves', ends: 'Lands' },
  train: { label: 'Train', title: 'Train', example: 'Green Line 5 Up', moves: true, starts: 'Leaves', ends: 'Arrives' },
  bus: { label: 'Bus', title: 'Bus', example: 'Daewoo, seat 14', moves: true, starts: 'Leaves', ends: 'Arrives' },
  car: { label: 'Drive', title: 'What to call it', example: 'Drive up to Hunza', moves: true, starts: 'Leaves', ends: 'Arrives' },
  boat: { label: 'Boat', title: 'Boat', example: 'Ferry', moves: true, starts: 'Leaves', ends: 'Arrives' },
  stay: { label: 'Stay', title: 'Where you’re staying', example: 'Hotel or a friend’s flat', moves: false, starts: 'Check in', ends: 'Check out' },
  other: { label: 'Plan', title: 'What’s happening', example: 'Dinner with Sana', moves: false, starts: 'Starts', ends: 'Ends' },
};

export type Stage = 'now' | 'soon' | 'past';
export const stageOf = (p: Plan, now = Date.now()): Stage => (p.endsOn < today(now) ? 'past' : p.startsOn > today(now) ? 'soon' : 'now');

export function countdown(p: Plan, now = Date.now()): string {
  const stage = stageOf(p, now);
  if (stage === 'past') return 'Over';
  if (stage === 'now') {
    const left = daysBetween(today(now), p.endsOn);
    return left === 0 ? 'Last day' : `Day ${daysBetween(p.startsOn, today(now)) + 1} of ${daysBetween(p.startsOn, p.endsOn) + 1}`;
  }
  const days = daysBetween(today(now), p.startsOn);
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/** Where a trip goes: its title if that's a city, or else the first place on the plan. */
export function destination(p: Plan): (City & { tz: string }) | null {
  const names = [p.title, ...p.title.split(/[\s,]+/).filter((w) => w.length > 3), ...p.items.map((i) => i.to ?? '')];
  for (const n of names) {
    const city = n && findCities(n, 1)[0];
    if (city && city.name.localeCompare(n, undefined, { sensitivity: 'base' }) === 0) return { ...city, tz: zoneAt(city) };
  }
  return null;
}

/** "Lands Thu 14 Jan, 6:25 PM. Clocks are 3 h ahead". Times are always the local ones. */
export function endsLine(i: PlanItem): string | null {
  if (!i.endsAt) return null;
  const tz = i.endsTz ?? i.startsTz;
  const day = wall(i.endsAt, tz).date;
  const other = day !== wall(i.startsAt, i.startsTz).date;
  const gap = clockGap(tz, i.startsTz, Date.parse(i.endsAt));
  return `${KINDS[i.kind].ends} ${other ? `${dayLabel(day)}, ` : ''}${clock(i.endsAt, tz)}${gap ? `. Clocks are ${gap}` : ''}`;
}

export const nextItem = (p: Plan, now: number): PlanItem | null => p.items.find((i) => Date.parse(i.endsAt ?? i.startsAt) > now && i.kind !== 'stay') ?? null;

/** The whole plan as a message, for people who don't have the app. */
export function planText(p: Plan, names: string[]): string {
  const lines = p.items.map((i) => {
    const route = i.from && i.to ? `, ${i.from} to ${i.to}` : i.to ? `, ${i.to}` : '';
    return `${dayLabel(wall(i.startsAt, i.startsTz).date)}, ${clock(i.startsAt, i.startsTz)}: ${i.title}${route}${endsLine(i) ? `. ${endsLine(i)}` : ''}`;
  });
  return [`${p.title}, ${dayLabel(p.startsOn)} to ${dayLabel(p.endsOn)}`, names.length ? `Going: ${names.join(', ')}` : '', '', ...lines].filter((l, i) => l || i === 2).join('\n').trim();
}
