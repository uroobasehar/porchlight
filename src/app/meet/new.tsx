import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SpotPicker, useSpotName } from '@/components/SpotPicker';
import { Button, Choice, Field, Page, Txt } from '@/components/ui';
import { DayField, TimeField } from '@/components/When';
import { offset, type LatLng } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { clock, momentOf, today, wall } from '@/lib/time';
import { zoneAt } from '@/lib/where';

const SOON = [[15, '15 min'], [30, '30 min'], [60, '1 hour'], [120, '2 hours']] as const;

const inMinutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

/** "Let's meet here at five." Everyone gets a notification and can say if they're coming. */
export default function NewMeetup() {
  const c = useColors();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const demo = useStore((s) => s.demo);
  const run = useStore((s) => s.run);
  const here = me?.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const [spot, setSpot] = useState<LatLng>(() => (here ? offset(here, demo ? 320 : 0, 0) : { lat: circle?.places[0]?.lat ?? 51.5072, lng: circle?.places[0]?.lng ?? -0.1276 }));
  const [name, setName] = useState('');
  const [when, setWhen] = useState<string>('30');
  const [day, setDay] = useState(today());
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const guess = useSpotName(spot);
  if (!circle || !me) return null;

  const tz = zoneAt(spot);
  const label = name.trim() || guess || '';
  const meetAt = when !== 'pick' ? null : time ? momentOf(day, time, tz) : null;
  const past = !!meetAt && Date.parse(meetAt) < now - 60_000;

  async function save() {
    setBusy(true);
    const at = meetAt ?? inMinutes(Number(when));
    const res = await run((b) => b.createMeetup(circle!.id, { name: label.slice(0, 60), ...spot, meetAt: at }), `${circle!.name} has been asked`);
    setBusy(false);
    if (res.ok) router.replace({ pathname: '/meet/[id]', params: { id: res.value } });
  }

  return (
    <Page
      title="Meet up" close="close" lead={`Pick a spot and a time. Everyone in ${circle.name} is asked, and you’ll see who’s coming and how far they have to go.`}
      footer={<Button label={busy ? 'Asking' : 'Ask everyone'} icon="people" onPress={() => void save()} disabled={busy || !label || (when === 'pick' && (!meetAt || past))} />}>
      <SpotPicker spot={spot} here={here} radiusM={150} placeholder="Café, station, square" onChange={(p, n) => { setSpot(p); if (n) setName(n); }} />
      <Field label="Name" value={name} onChangeText={setName} maxLength={60} placeholder={guess ?? 'Under the clock'} />
      <View style={{ gap: 14 }}>
        <Txt kind="heading">When</Txt>
        <Choice label="When" value={when} onChange={setWhen} options={[...SOON.map(([m, l]) => ({ value: String(m), label: `In ${l}` })), { value: 'pick', label: 'Pick a time' }]} />
        {when === 'pick' && (
          <>
            <DayField label="Day" value={day} min={wall(now, tz).date} onChange={setDay} />
            <TimeField label="Time" value={time} onChange={setTime} />
            {past && <Txt kind="small" color={c.alarmText}>That time has passed. It’s {clock(now, tz)} there now.</Txt>}
          </>
        )}
      </View>
    </Page>
  );
}
