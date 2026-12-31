import tzLookup from '@photostructure/tz-lookup';
import data from './cities.json';
import { distanceM, type LatLng } from './geo';

/**
 * Which city someone is in and what time it is there, worked out on this phone from the position
 * they already share. Nothing is looked up online, so it works without a signal and tells nobody.
 */
export type City = { name: string; country: string; cc: string; lat: number; lng: number };
type Row = [name: string, country: number, lat: number, lng: number, weight: number];
const rows = data.cities as Row[];
const countries = data.countries as [cc: string, name: string][];
const toCity = ([name, country, lat, lng]: Row): City => ({ name, country: countries[country]![1], cc: countries[country]![0], lat, lng });

const key = (p: LatLng) => `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;
function remember<T>(work: (p: LatLng) => T): (p: LatLng) => T {
  const seen = new Map<string, T>();
  return (p) => {
    const k = key(p);
    if (!seen.has(k)) {
      if (seen.size > 300) seen.clear();
      seen.set(k, work(p));
    }
    return seen.get(k)!;
  };
}

/** The nearest city, leaning towards bigger ones. Null at sea, or far from anywhere. */
export const cityAt = remember((p): (City & { near: boolean }) | null => {
  let best: Row | null = null;
  let score = Infinity;
  let far = 0;
  for (const r of rows) {
    if (Math.abs(r[2] - p.lat) > 1.4) continue;
    const d = distanceM(p, { lat: r[2], lng: r[3] });
    if (d < 150_000 && d / r[4] < score) {
      best = r;
      score = d / r[4];
      far = d;
    }
  }
  return best && { ...toCity(best), near: far > 25_000 };
});

export const zoneAt = remember((p): string => {
  try { return tzLookup(p.lat, p.lng); } catch { return 'UTC'; }
});

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let names: string[] | null = null;

/** Cities that start with what was typed, biggest first. */
export function findCities(text: string, most = 4): City[] {
  const q = plain(text.trim());
  if (q.length < 2) return [];
  names ??= rows.map((r) => plain(r[0]));
  return rows.filter((_, i) => names![i]!.startsWith(q)).sort((a, b) => b[4] - a[4]).slice(0, most).map(toCity);
}
