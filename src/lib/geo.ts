export type LatLng = { lat: number; lng: number };

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LatLng, b: LatLng): number {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** How far `p` is from the straight line between `a` and `b`. The server does the same sum. */
export function segmentDistanceM(a: LatLng, b: LatLng, p: LatLng): number {
  const s = toMetres(p, a);
  const e = toMetres(p, b);
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(s.x * dx + s.y * dy) / len2));
  return Math.hypot(s.x + t * dx, s.y + t * dy);
}

/** Moves a point by metres east (x) and north (y). */
export function offset(from: LatLng, x: number, y: number): LatLng {
  return {
    lat: from.lat + (y / R) * (180 / Math.PI),
    lng: from.lng + (x / (R * Math.cos(rad(from.lat)))) * (180 / Math.PI),
  };
}

/** The reverse of `offset`. */
export function toMetres(from: LatLng, p: LatLng): { x: number; y: number } {
  return { x: rad(p.lng - from.lng) * R * Math.cos(rad(from.lat)), y: rad(p.lat - from.lat) * R };
}

const region = Intl.DateTimeFormat().resolvedOptions().locale.split('-').pop() ?? '';
export const miles = ['US', 'GB', 'LR', 'MM'].includes(region);

export function formatDistance(m: number): string {
  if (miles && m < 160) return `${Math.max(100, Math.round((m * 3.281) / 50) * 50)} ft`;
  if (!miles && m < 950) return `${Math.max(50, Math.round(m / 50) * 50)} m`;
  const n = m / (miles ? 1609.34 : 1000);
  return `${n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString()} ${miles ? 'mi' : 'km'}`;
}

/** Takes metres per second. */
export function formatSpeed(mps: number): string {
  return miles ? `${Math.round(mps * 2.237)} mph` : `${Math.round(mps * 3.6)} km/h`;
}
