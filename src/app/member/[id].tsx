import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BatteryLevel } from '@/components/BatteryLevel';
import { Door } from '@/components/Door';
import { LiveMap } from '@/components/LiveMap';
import { TripLine } from '@/components/TripLine';
import { Button, goBack, IconButton, Page, Panel, QuickAction, Row, Toggle, Txt } from '@/components/ui';
import { ago, clock, describe, eventText } from '@/lib/describe';
import { formatDistance, formatSpeed } from '@/lib/geo';
import { call, directions, text, whatsapp } from '@/lib/links';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import type { WatchKind } from '@/lib/types';

export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const inset = useSafeAreaInsets();
  const now = useNow();
  const circle = useCircle();
  const me = useMe();
  const { events, watches, drives, checkpoints, journeys } = useStore((s) => s.data);
  const { run, say } = useStore.getState();
  const m = circle?.members.find((x) => x.userId === id);

  if (!circle || !me || !m) {
    return <Page title="Not in this circle" close="back"><Txt muted>They may have left, or you may be looking at a different circle.</Txt></Page>;
  }

  const { light, line } = describe(m, circle, now);
  const nameOf = (uid: string | null) => circle.members.find((x) => x.userId === uid)?.name ?? 'someone';
  const spot = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : null;
  const trip = journeys.find((j) => j.circleId === circle.id && j.userId === m.userId);
  const points = checkpoints.filter((p) => p.circleId === circle.id && p.userId === m.userId);
  const week = drives.filter((d) => d.circleId === circle.id && d.userId === m.userId && now - Date.parse(d.startedAt) < 7 * 86_400_000);
  const recent = events
    .filter((e) => e.circleId === circle.id && (e.actorId === m.userId || (e.targetId === m.userId && e.actorId === me.userId)))
    .slice(0, 6);
  const watching = (kind: WatchKind) =>
    watches.some((w) => w.circleId === circle.id && w.watcherId === me.userId && w.targetId === m.userId && w.kind === kind);
  const open = (go: Promise<unknown>) => { go.catch(() => say('Your phone has no app that can open this.', true)); };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ height: 290 + inset.top }}>
        {spot ? (
          <LiveMap
            flags={points.map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, done: !!p.passedAt && !p.armed, color: m.color }))}
            focusId={m.userId} places={circle.places} pad={{ top: inset.top, bottom: 20 }}
            people={[{ id: m.userId, name: m.name, color: m.color, sign: m.sign, light, line, ...spot, approximate: m.approximate && !m.sosSince }]}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 44, backgroundColor: c.sunken }}>
            <Door name={m.name} color={m.color} sign={m.sign} light={light} size={100} />
          </View>
        )}
        <View style={{ position: 'absolute', top: inset.top + 10, left: 14 }}>
          <IconButton filled icon="back" label="Back" onPress={goBack} />
        </View>
      </View>

      <ScrollView
        style={[styles.card, { backgroundColor: c.bg }]}
        contentContainerStyle={{ padding: 20, paddingBottom: inset.bottom + 28, gap: 20 }}>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt kind="title" style={{ flex: 1 }}>{m.name}</Txt>
            <BatteryLevel level={m.battery} charging={m.charging} />
          </View>
          <Txt color={light === 'sos' ? c.alarmText : undefined}>{line}</Txt>
          {m.status && m.statusAt && <Txt muted>“{m.status}”, {ago(m.statusAt, now)}</Txt>}
        </View>

        <View style={{ gap: 10 }}>
          <Button label={`Buzz ${m.name}`} icon="buzz" onPress={() => router.push({ pathname: '/buzz', params: { to: m.userId, at: String(Date.now()) } })} />
          <View style={styles.actions}>
            <QuickAction icon="phone" label="Call" disabled={!m.phone} onPress={() => m.phone && open(call(m.phone))} />
            <QuickAction icon="text" label="Text" disabled={!m.phone} onPress={() => m.phone && open(text(m.phone))} />
            <QuickAction icon="message" label="WhatsApp" disabled={!m.phone} onPress={() => m.phone && open(whatsapp(m.phone))} />
          </View>
          <View style={styles.actions}>
            <QuickAction icon="directions" label="Directions" disabled={!spot} onPress={() => spot && open(directions(spot))} />
            <QuickAction
              icon="ask" label="Ask to check in"
              onPress={() => void run((b) => b.askCheckIn(circle.id, m.userId), `Asked ${m.name} to check in`)}
            />
          </View>
          {!m.phone && <Txt kind="small" muted>{m.name} hasn’t added a phone number.</Txt>}
        </View>

        {(trip || points.length > 0) && (
          <Panel title={trip ? 'On a trip' : 'Checkpoints'} note={trip ? `Set off at ${clock(trip.startedAt)}.${trip.watch ? ' You’ll be told about a long stop, or if their phone goes quiet.' : ''}` : undefined}>
            <TripLine points={points} journey={trip} place={circle.places.find((p) => p.id === trip?.placeId)} here={spot} />
          </Panel>
        )}

        <Panel title="Tell me once when" note={`${m.name} can see that you asked, and can cancel it.`}>
          <Toggle title="They arrive somewhere" subtitle="Any place saved in this circle" value={watching('arrive')} onChange={(on) => void run((b) => b.setWatch(circle.id, m.userId, 'arrive', on))} />
          <Toggle title="They leave where they are" value={watching('leave')} onChange={(on) => void run((b) => b.setWatch(circle.id, m.userId, 'leave', on))} last />
        </Panel>

        {week.length > 0 && (
          <Panel title="Driving this week" note="Routes aren’t saved.">
            <View style={{ flexDirection: 'row', paddingVertical: 14 }}>
              {[
                [String(week.length), week.length === 1 ? 'drive' : 'drives'],
                [formatDistance(week.reduce((n, d) => n + d.distanceM, 0)), 'in total'],
                [formatSpeed(Math.max(...week.map((d) => d.topSpeed))), 'top speed'],
              ].map(([big, small]) => (
                <View key={small} style={{ flex: 1 }}>
                  <Txt kind="heading" accessibilityRole="text">{big}</Txt>
                  <Txt kind="small" muted>{small}</Txt>
                </View>
              ))}
            </View>
          </Panel>
        )}

        {recent.length > 0 && (
          <Panel title="Lately">
            {recent.map((e, i) => (
              <Row key={e.id} title={eventText(e, me.userId, nameOf)} subtitle={ago(e.createdAt, now)} last={i === recent.length - 1} />
            ))}
          </Panel>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, marginTop: -28, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  actions: { flexDirection: 'row', gap: 10 },
});
