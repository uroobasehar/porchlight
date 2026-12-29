import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import { TripLine } from '@/components/TripLine';
import { Badge, Button, Choice, goBack, Page, Panel, Row, Toggle, Txt } from '@/components/ui';
import { clock, isPaused } from '@/lib/describe';
import { distanceM, formatDistance, miles } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { PLACE_COLOR, useColors } from '@/lib/theme';
import type { Checkpoint } from '@/lib/types';

const NEAR = miles ? [1609, 3219, 8047, 16_093] : [1000, 2000, 5000, 10_000];
const TIMES = [[30, '30 min'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours'], [360, '6 hours']] as const;

export default function Trip() {
  const c = useColors();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const access = useStore((s) => s.access);
  const { journeys, checkpoints } = useStore((s) => s.data);
  const { run } = useStore.getState();
  const trip = journeys.find((j) => j.circleId === circle?.id && j.userId === me?.userId);
  const [placeId, setPlaceId] = useState<string | null>(trip?.placeId ?? null);
  const [near, setNear] = useState<number | null>(trip ? trip.nearM : NEAR[1]!);
  const [due, setDue] = useState<string | null>(trip?.dueAt ?? null);
  const [dueChoice, setDueChoice] = useState<string>(trip?.dueAt ? 'set' : 'off');
  const [watch, setWatch] = useState(trip?.watch ?? true);
  const [busy, setBusy] = useState(false);
  if (!circle || !me) return null;

  const here = me.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const hidden = isPaused(me, now) || me.approximate;
  const mine = checkpoints.filter((p) => p.circleId === circle.id && p.userId === me.userId);
  const place = circle.places.find((p) => p.id === placeId);

  async function save(plan = { placeId, nearM: placeId ? near : null, dueAt: due, watch }, done = trip ? 'Trip updated' : `${circle!.name} knows you’ve set off`) {
    setBusy(true);
    const res = await run((b) => b.startJourney(circle!.id, plan), done);
    setBusy(false);
    return res.ok;
  }
  async function later() {
    const to = new Date(Math.max(Date.now(), Date.parse(trip!.dueAt!)) + 30 * 60_000).toISOString();
    if (await save({ placeId: trip!.placeId, nearM: trip!.nearM, dueAt: to, watch: trip!.watch }, `Now due by ${clock(to)}`)) { setDue(to); setDueChoice('set'); }
  }
  const remove = (p: Checkpoint) => void run((b) => b.removeCheckpoint(p.id), `Removed ${p.name}`);

  return (
    <Page title={trip ? 'Your trip' : 'Where are you off to?'} close="close">
      {hidden && (
        <Panel>
          <Row title={`${circle.name} can’t see exactly where you are`} subtitle="Trips and checkpoints need your exact location. Tap to change what this circle sees." onPress={() => router.replace('/sharing')} last />
        </Panel>
      )}

      <Panel title="Checkpoints" note={`${circle.name} is told as you pass each one. They’re on as soon as you add them.`}>
        {mine.length > 0 || trip?.placeId
          ? <TripLine points={mine} journey={trip} place={circle.places.find((p) => p.id === trip?.placeId)} here={here} onRemove={remove} />
          : <Txt muted style={{ paddingVertical: 14 }}>Pick points along your way, like a toll plaza, a bridge or a city.</Txt>}
        <Button label="Add a checkpoint" icon="flag" kind="quiet" onPress={() => router.push('/checkpoint')} style={{ marginBottom: 14 }} />
      </Panel>
      {access === 'open' && mine.length > 0 && (
        <Txt kind="small" color={c.alarmText}>This phone only shares your location while the app is open. Allow location “all the time” in your phone’s settings, or keep the app on screen.</Txt>
      )}

      <Panel title="Going to">
        {circle.places.map((p) => (
          <Row
            key={p.id} left={<Badge icon={p.icon} color={PLACE_COLOR[p.icon]} />} title={p.name}
            subtitle={p.id === me.placeId ? 'You’re here' : here ? `${formatDistance(distanceM(here, p))} away` : undefined}
            right={p.id === placeId ? <Icon name="check" color={c.action} /> : <View />}
            onPress={p.id === me.placeId ? undefined : () => setPlaceId((x) => (x === p.id ? null : p.id))}
          />
        ))}
        <Row title="Add a place" left={<Badge icon="plus" color={c.sunken} />} onPress={() => router.push('/place/edit')} last />
      </Panel>

      {place && (
        <View style={{ gap: 8 }}>
          <Txt kind="heading">Tell them when I’m nearly there</Txt>
          <Choice
            label="How close" value={near ? String(near) : 'off'} onChange={(v) => setNear(v === 'off' ? null : Number(v))}
            options={[{ value: 'off', label: 'Off' }, ...NEAR.map((m) => ({ value: String(m), label: formatDistance(m) }))]}
          />
        </View>
      )}

      <View style={{ gap: 8 }}>
        <Txt kind="heading">I should be there within</Txt>
        <Choice
          label="Time limit" value={dueChoice}
          onChange={(v) => {
            setDueChoice(v);
            if (v !== 'set') setDue(v === 'off' ? null : new Date(Date.now() + Number(v) * 60_000).toISOString());
          }}
          options={[
            { value: 'off', label: 'No limit' },
            ...(dueChoice === 'set' && due ? [{ value: 'set', label: `By ${clock(due)}` }] : []),
            ...TIMES.map(([m, label]) => ({ value: String(m), label })),
          ]}
        />
        {due && <Txt kind="small" muted>If you haven’t arrived{place ? ` at ${place.name}` : ' or ended the trip'} by {clock(due)}, everyone in {circle.name} is told. That works even if your phone is off.</Txt>}
      </View>

      <Panel>
        <Toggle title="Tell them if something looks wrong" subtitle="You stop for 15 minutes on the way, or your phone goes quiet for 20" value={watch} onChange={setWatch} last />
      </Panel>

      <Button label={busy ? 'One moment' : trip ? 'Save changes' : place ? `Set off for ${place.name}` : 'Start trip'} icon="directions" disabled={busy || hidden} onPress={async () => { if (await save()) goBack(); }} />
      {trip?.dueAt && <Button label="Give me 30 more minutes" kind="quiet" onPress={() => void later()} disabled={busy} />}
      {trip && <Button label="End trip" kind="danger" onPress={async () => { if ((await run((b) => b.endJourney(circle.id), 'Trip ended')).ok) goBack(); }} />}
      {place && <Txt kind="small" muted>The trip ends by itself when you arrive.</Txt>}
    </Page>
  );
}
