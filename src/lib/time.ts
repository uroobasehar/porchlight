/** Clocks and calendars for people in different time zones. Dates without a time are 'YYYY-MM-DD'. */
export const myZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const cache = new Map<string, Intl.DateTimeFormat>();
/** Making one of these is slow on a phone, so they're kept. */
function format(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options]);
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    cache.set(key, f);
  }
  return f;
}

const ms = (t: string | number) => (typeof t === 'number' ? t : Date.parse(t));

/** "9:40 PM", or "21:40" where that's usual. In another time zone if given. */
export const clock = (t: string | number, tz?: string): string => format(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(ms(t));

const probe = format(undefined, { hour: 'numeric' }).resolvedOptions();
export const twelveHour = probe.hour12 ?? /12/.test(probe.hourCycle ?? '');

type Parts = { date: string; time: string; hour: number };
/** What the calendar and clock on the wall say in a time zone. */
export function wall(t: string | number, tz: string): Parts {
  const p: Record<string, string> = {};
  const f = format('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const { type, value } of f.formatToParts(ms(t))) p[type] = value;
  const hour = Number(p.hour) % 24;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${String(hour).padStart(2, '0')}:${p.minute}`, hour: hour + Number(p.minute) / 60 };
}

/** Minutes ahead of UTC. */
export function offsetOf(tz: string, t: number): number {
  const w = wall(t, tz);
  return Math.round((Date.parse(`${w.date}T${w.time}:00Z`) - Math.floor(t / 60_000) * 60_000) / 60_000);
}

/** Turns a date and time on the wall in `tz` into a moment. */
export function momentOf(date: string, time: string, tz: string): string {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  // The offset can change overnight, so settle on the one that holds at the answer.
  const guess = asUtc - offsetOf(tz, asUtc) * 60_000;
  return new Date(asUtc - offsetOf(tz, guess) * 60_000).toISOString();
}

/** "2 h ahead", "30 min behind", or null when both clocks say the same. */
export function clockGap(tz: string, than: string, t: number): string | null {
  const min = offsetOf(tz, t) - offsetOf(than, t);
  if (min === 0) return null;
  const h = Math.floor(Math.abs(min) / 60);
  const m = Math.abs(min) % 60;
  return `${[h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')} ${min > 0 ? 'ahead' : 'behind'}`;
}

/** "3 h ahead of you", or null in the same time. */
export function fromMe(tz: string, t: number): string | null {
  const gap = clockGap(tz, myZone(), t);
  return gap && `${gap}${gap.endsWith('ahead') ? ' of' : ''} you`;
}

export const today = (now = Date.now()): string => wall(now, myZone()).date;
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const addDays = (date: string, n: number): string => new Date(utc(date) + n * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / 86_400_000);

export const dayLabel = (date: string, style: 'short' | 'long' = 'short'): string =>
  format(undefined, { timeZone: 'UTC', weekday: style, day: 'numeric', month: style === 'long' ? 'long' : 'short' }).format(utc(date));

/** "12 to 18 Jan", without repeating the month. */
export function rangeLabel(from: string, to: string): string {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => format(undefined, { timeZone: 'UTC', ...o }).format(utc(d));
  const full: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  if (from === to) return f(from, full);
  return `${f(from, full)} to ${f(to, full)}`;
}

/** Reads "1420", "14:20", "9.5" or "915" as a time. Null if it isn't one. */
export function readTime(raw: string, pm: boolean | null): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length > 4) return null;
  const parts = raw.split(/\D+/).filter(Boolean);
  let h = Number(parts.length > 1 ? parts[0] : digits.length <= 2 ? digits : digits.slice(0, -2));
  const m = Number(parts.length > 1 ? parts[1] : digits.length <= 2 ? 0 : digits.slice(-2));
  if (m > 59 || h > 23) return null;
  if (pm !== null) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (pm ? 12 : 0);
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
