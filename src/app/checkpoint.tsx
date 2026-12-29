import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import { PlacePicker } from '@/components/LiveMap';
import { Button, Choice, Field, goBack, Page, Panel, Row, Txt } from '@/components/ui';
import { isPaused } from '@/lib/describe';
import { distanceM, formatDistance, offset } from '@/lib/geo';
import { findSpots, nameOfSpot } from '@/lib/location-task';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

const RADIUS = 200;
/** The browser preview has no address lookup. */
const canSearch = Platform.OS !== 'web';

/** Adds a point that tells the circle when you pass it. A long press on the map opens it there. */
export default function NewCheckpoint() {
  const c = useColors();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const demo = useStore((s) => s.demo);
  const { run, say } = useStore.getState();
  const here = me?.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const [spot, setSpot] = useState(() =>
    params.lat && params.lng ? { lat: Number(params.lat), lng: Number(params.lng) }
      : here ? offset(here, demo ? 320 : 600, demo ? 0 : 600) : { lat: circle?.places[0]?.lat ?? 51.5072, lng: circle?.places[0]?.lng ?? -0.1276 });
  const [name, setName] = useState('');
  const [guess, setGuess] = useState<string | null>(null);
  const [often, setOften] = useState<'once' | 'always'>('once');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ name: string; lat: number; lng: number }[] | null>(null);
  const [busy, setBusy] = useState<'find' | 'save' | null>(null);

  // Suggest the road's name once the map has stopped moving.
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => { void nameOfSpot(spot).then((n) => { if (!stale) setGuess(n); }); }, 700);
    return () => { stale = true; clearTimeout(t); };
  }, [spot]);

  if (!circle || !me) return null;
  const label = name.trim() || guess || 'Checkpoint';
  const hidden = isPaused(me, now) || me.approximate;
  const away = here ? distanceM(here, spot) : null;

  async function find() {
    Keyboard.dismiss();
    setBusy('find');
    try {
      setFound(await findSpots(query.trim(), here));
    } catch {
      say('The search didn’t work. Drag the map instead.', true);
    }
    setBusy(null);
  }
  async function save() {
    setBusy('save');
    const res = await run((b) => b.addCheckpoint(circle!.id, { name: label.slice(0, 60), ...spot, everyTime: often === 'always' }), `${circle!.name} will hear when you pass ${label}`);
    setBusy(null);
    if (res.ok) goBack();
  }

  return (
    <Page title="Add a checkpoint" close="close">
      <Txt muted>Drop a point on your way. When you go past it, everyone in {circle.name} gets a notification.</Txt>
      {canSearch && (
        <View style={{ gap: 10 }}>
          <Field label="Search" value={query} onChangeText={(t) => { setQuery(t); setFound(null); }} placeholder="Toll plaza, bridge, town" returnKeyType="search" onSubmitEditing={() => query.trim() && void find()} />
          {!!query.trim() && !found && <Button label={busy === 'find' ? 'Searching' : 'Search'} icon="search" kind="quiet" onPress={() => void find()} disabled={!!busy} />}
          {found && (
            <Panel>
              {found.map((f, i) => (
                <Row key={`${f.lat},${f.lng}`} title={f.name} subtitle={here ? `${formatDistance(distanceM(here, f))} away` : undefined} onPress={() => { setSpot({ lat: f.lat, lng: f.lng }); setName(query.trim()); setFound(null); setQuery(''); }} last={i === found.length - 1} />
              ))}
              {found.length === 0 && <Row title="Nothing found" subtitle="Try adding the city, or drag the map." last />}
            </Panel>
          )}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <View style={{ height: 300, borderRadius: 26, overflow: 'hidden', backgroundColor: c.sunken }}>
          <PlacePicker value={spot} radiusM={RADIUS} onChange={setSpot} />
        </View>
        <Txt kind="small" muted>
          Drag the map until the dot is on the road you’ll take.{away != null && away > RADIUS ? ` It’s ${formatDistance(away)} from you.` : ''}
        </Txt>
        {away != null && away <= RADIUS && <Txt kind="small" color={c.alarmText}>You’re here now, so it switches on once you’ve driven away.</Txt>}
      </View>
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder={guess ?? 'Toll plaza'} />
      <View style={{ gap: 8 }}>
        <Txt kind="small">Tell them</Txt>
        <Choice label="How often" value={often} onChange={setOften} options={[{ value: 'once', label: 'Just this once' }, { value: 'always', label: 'Every time I pass' }]} />
        {often === 'always' && <Txt kind="small" muted>On a fast road, start a trip as well. Your phone then reports more often, so nothing is missed.</Txt>}
      </View>
      {hidden && <Txt kind="small" color={c.alarmText}>{circle.name} can’t see your exact location right now, so this won’t work until you turn that back on.</Txt>}
      <Button label={busy === 'save' ? 'Adding' : 'Add checkpoint'} icon="flag" onPress={() => void save()} disabled={!!busy} />
      <Txt kind="small" muted>Driving? Ask a passenger to do this, or set it before you leave.</Txt>
    </Page>
  );
}
