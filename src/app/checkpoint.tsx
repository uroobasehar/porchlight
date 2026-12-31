import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SpotPicker, useSpotName } from '@/components/SpotPicker';
import { Button, Choice, Field, goBack, Page, Txt } from '@/components/ui';
import { isPaused } from '@/lib/describe';
import { distanceM, offset } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

const RADIUS = 200;

/** Adds a point that tells the circle when you pass it. A long press on the map opens it there. */
export default function NewCheckpoint() {
  const c = useColors();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const demo = useStore((s) => s.demo);
  const { run } = useStore.getState();
  const here = me?.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const [spot, setSpot] = useState(() =>
    params.lat && params.lng ? { lat: Number(params.lat), lng: Number(params.lng) }
      : here ? offset(here, demo ? 320 : 600, demo ? 0 : 600) : { lat: circle?.places[0]?.lat ?? 51.5072, lng: circle?.places[0]?.lng ?? -0.1276 });
  const [name, setName] = useState('');
  const [often, setOften] = useState<'once' | 'always'>('once');
  const [busy, setBusy] = useState(false);
  const guess = useSpotName(spot);
  if (!circle || !me) return null;

  const label = name.trim() || guess || 'Checkpoint';
  const hidden = isPaused(me, now) || me.approximate;

  async function save() {
    setBusy(true);
    const res = await run((b) => b.addCheckpoint(circle!.id, { name: label.slice(0, 60), ...spot, everyTime: often === 'always' }), `${circle!.name} will hear when you pass ${label}`);
    setBusy(false);
    if (res.ok) goBack();
  }

  return (
    <Page
      title="Add a checkpoint" close="close" lead={`Drop a point on your way. When you go past it, everyone in ${circle.name} gets a notification.`}
      footer={<Button label={busy ? 'Adding' : 'Add checkpoint'} icon="flag" onPress={() => void save()} disabled={busy} />}>
      <SpotPicker spot={spot} here={here} radiusM={RADIUS} placeholder="Toll plaza, bridge, town" onChange={(p, n) => { setSpot(p); if (n) setName(n); }}>
        Drag the map until the dot is on the road you’ll take.
      </SpotPicker>
      {here && distanceM(here, spot) <= RADIUS && <Txt kind="small" color={c.alarmText}>You’re here now, so it switches on once you’ve driven away.</Txt>}
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder={guess ?? 'Toll plaza'} />
      <View style={{ gap: 10 }}>
        <Txt kind="heading">Tell them</Txt>
        <Choice label="How often" value={often} onChange={setOften} options={[{ value: 'once', label: 'Just this once' }, { value: 'always', label: 'Every time I pass' }]} />
        {often === 'always' && <Txt kind="small" muted>On a fast road, set off with a destination as well. Your phone then reports more often, so nothing is missed.</Txt>}
      </View>
      {hidden && <Txt kind="small" color={c.alarmText}>{circle.name} can’t see your exact location right now, so this won’t work until you turn that back on.</Txt>}
      <Txt kind="small" muted>Driving? Ask a passenger to do this, or set it before you leave.</Txt>
    </Page>
  );
}
