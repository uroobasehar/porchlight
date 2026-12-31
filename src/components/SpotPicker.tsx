import { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { distanceM, formatDistance, type LatLng } from '@/lib/geo';
import { findSpots, nameOfSpot } from '@/lib/location-task';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { PlacePicker } from './LiveMap';
import { Button, Field, Panel, Row, Txt } from './ui';

/** The browser preview has no address lookup. */
const canSearch = Platform.OS !== 'web';

/** Suggests a name for a spot, once the map has stopped moving. */
export function useSpotName(spot: LatLng): string | null {
  const [guess, setGuess] = useState<string | null>(null);
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => { void nameOfSpot(spot).then((n) => { if (!stale) setGuess(n); }); }, 700);
    return () => { stale = true; clearTimeout(t); };
  }, [spot]);
  return guess;
}

/** Find a spot by searching, or by dragging the map under a dot. */
export function SpotPicker({ spot, onChange, here, radiusM, placeholder, children }: {
  spot: LatLng; onChange: (spot: LatLng, name?: string) => void; here: LatLng | null; radiusM: number; placeholder: string; children?: string;
}) {
  const c = useColors();
  const say = useStore((s) => s.say);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<(LatLng & { name: string })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const away = here ? distanceM(here, spot) : null;

  async function find() {
    Keyboard.dismiss();
    setBusy(true);
    try {
      setFound(await findSpots(query.trim(), here));
    } catch {
      say('The search didn’t work. Drag the map instead.', true);
    }
    setBusy(false);
  }

  return (
    <View style={{ gap: 16 }}>
      {canSearch && (
        <View style={{ gap: 10 }}>
          <Field label="Search" value={query} onChangeText={(t) => { setQuery(t); setFound(null); }} placeholder={placeholder} returnKeyType="search" onSubmitEditing={() => query.trim() && void find()} />
          {!!query.trim() && !found && <Button label={busy ? 'Searching' : 'Search'} icon="search" kind="quiet" onPress={() => void find()} disabled={busy} />}
          {found && (
            <Panel>
              {found.map((f, i) => (
                <Row
                  key={`${f.lat},${f.lng}`} title={f.name} subtitle={here ? `${formatDistance(distanceM(here, f))} away` : undefined} last={i === found.length - 1}
                  onPress={() => { onChange({ lat: f.lat, lng: f.lng }, query.trim()); setFound(null); setQuery(''); }}
                />
              ))}
              {found.length === 0 && <Row title="Nothing found" subtitle="Try adding the city, or drag the map." last />}
            </Panel>
          )}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <View style={{ height: 280, borderRadius: 20, overflow: 'hidden', backgroundColor: c.sunken }}>
          <PlacePicker value={spot} radiusM={radiusM} onChange={onChange} />
        </View>
        <Txt kind="small" muted>{children ?? 'Drag the map until the dot is on the right spot.'}{away != null && away > radiusM ? ` It’s ${formatDistance(away)} from you.` : ''}</Txt>
      </View>
    </View>
  );
}
