import { useEffect, useState } from 'react';
import type { City } from './where';

/**
 * The weather in a city, from Open-Meteo. It asks about the middle of the city, never about where
 * the person is. Free without a key for apps that don't make money.
 */
export type Weather = { temperature: string; words: string };

const WORDS: [upTo: number, words: string][] = [
  [0, 'clear'], [2, 'some cloud'], [3, 'cloudy'], [48, 'fog'], [57, 'drizzle'], [67, 'rain'], [77, 'snow'], [82, 'showers'], [86, 'snow showers'], [99, 'thunderstorms'],
];
const fahrenheit = /-(US|LR|BS|BZ|KY|PW)$/.test(Intl.DateTimeFormat().resolvedOptions().locale);
const kept = new Map<string, { at: number; value: Weather }>();

async function fetchWeather(c: City): Promise<Weather | null> {
  const key = `${c.lat},${c.lng}`;
  const old = kept.get(key);
  if (old && Date.now() - old.at < 30 * 60_000) return old.value;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&current=temperature_2m,weather_code${fahrenheit ? '&temperature_unit=fahrenheit' : ''}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const { current } = (await res.json()) as { current?: { temperature_2m?: number; weather_code?: number } };
    if (typeof current?.temperature_2m !== 'number') return null;
    const value = { temperature: `${Math.round(current.temperature_2m)}°`, words: WORDS.find(([n]) => (current.weather_code ?? 0) <= n)?.[1] ?? '' };
    kept.set(key, { at: Date.now(), value });
    return value;
  } catch {
    return null; // Offline. The page just leaves the weather out.
  }
}

export function useWeather(city: City | null): Weather | null {
  const [found, setFound] = useState<{ key: string; value: Weather | null } | null>(null);
  const key = city ? `${city.lat},${city.lng}` : '';
  useEffect(() => {
    if (!city) return;
    let stale = false;
    void fetchWeather(city).then((value) => { if (!stale) setFound({ key, value }); });
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key stands for the city
  }, [key]);
  return found && found.key === key ? found.value : null;
}
