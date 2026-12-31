import { router, useLocalSearchParams } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arch } from '@/components/Arch';
import { BatteryLevel } from '@/components/BatteryLevel';
import { LiveMap } from '@/components/LiveMap';
import { Sky } from '@/components/Sky';
import { TripLine } from '@/components/TripLine';
import { Act, Button, goBack, Highlight, IconButton, Page, Panel, Row, Toggle, Txt } from '@/components/ui';
import { ago, clock, describe, eventText } from '@/lib/describe';
import { TOWN_CENTRE } from '@/lib/demo-town';
import { distanceM, formatDistance, formatSpeed } from '@/lib/geo';
import { call, directions, text, whatsapp } from '@/lib/links';
import { countdown, stageOf } from '@/lib/plans';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { fromMe, momentOf, wall } from '@/lib/time';
import type { WatchKind } from '@/lib/types';
import { useWeather } from '@/lib/weather';
import { cityAt, zoneAt } from '@/lib/where';

const buzz = (to: string) => router.push({ pathname: '/buzz', params: { to, at: String(Date.now()) } });

export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const inset = useSafeAreaInsets();
  const now = useNow();
  const circle = useCircle();
  const me = useMe();
  const { events, watches, drives, checkpoints, journeys, cards } = useStore((s) => s.data);
  const { run, say } = useStore.getState();
  const m = circle?.members.find((x) => x.userId === id);
  const spot = m?.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : null;
  const city = spot && cityAt(spot);
  const weather = useWeather(city);

  if (!circle || !me || !m) {
    return <Page title="Not in this circle" close="back"><Txt muted>They may have left, or you may be looking at a different circle.</Txt></Page>;
  }

  const { light, line } = describe(m, circle, now);
  const nameOf = (uid: string | null) => circle.members.find((x) => x.userId === uid)?.name ?? 'someone';
  const tz = spot ? zoneAt(spot) : null;
  const gap = tz && fromMe(tz, now);
  const trip = journeys.find((j) => j.circleId === circle.id && j.userId === m.userId);
  const points = checkpoints.filter((p) => p.circleId === circle.id && p.userId === m.userId);
  const plans = circle.plans.filter((p) => p.people.includes(m.userId) && stageOf(p, now) !== 'past');
  const check = circle.dailyChecks.find((d) => d.userId === m.userId);
  const card = m.sosSince ? cards.find((x) => x.userId === m.userId) : undefined;
  const week = drives.filter((d) => d.circleId === circle.id && d.userId === m.userId && now - Date.parse(d.startedAt) < 7 * 86_400_000);
  const recent = events
    .filter((e) => e.circleId === circle.id && (e.actorId === m.userId || (e.targetId === m.userId && e.actorId === me.userId)))
    .slice(0, 5);
  const watching = (kind: WatchKind) =>
    watches.some((w) => w.circleId === circle.id && w.watcherId === me.userId && w.targetId === m.userId && w.kind === kind);
  const open = (go: Promise<unknown>) => { go.catch(() => say('Your phone has no app that can open this.', true)); };
  // The browser preview only has a drawing of the demo town.
  const mapped = spot && (Platform.OS !== 'web' || distanceM(spot, TOWN_CENTRE) < 4000);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ height: 270 + inset.top }}>
        {mapped ? (
          <LiveMap
            flags={points.map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, done: !!p.passedAt && !p.armed, color: m.color }))}
            focusId={m.userId} places={circle.places} pad={{ top: inset.top, bottom: 20 }}
            people={[{ id: m.userId, name: m.name, color: m.color, sign: m.sign, light, line, ...spot, approximate: m.approximate && !m.sosSince }]}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: inset.top, backgroundColor: c.sunken }}>
            <Arch name={m.name} color={m.color} sign={m.sign} light={light} size={104} />
          </View>
        )}
        <View style={{ position: 'absolute', top: inset.top + 8, left: 14 }}>
          <IconButton filled icon="back" label="Back" onPress={goBack} />
        </View>
      </View>

      <ScrollView style={[styles.card, { backgroundColor: c.bg }]} contentContainerStyle={{ padding: 20, paddingTop: 24, paddingBottom: inset.bottom + 32, gap: 28 }}>
        <View style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt kind="title" style={{ flex: 1 }}>{m.name}</Txt>
            <BatteryLevel level={m.battery} charging={m.charging} />
          </View>
          <Txt color={light === 'sos' ? c.alarmText : c.muted}>{line}</Txt>
          {m.status && m.statusAt && <Txt>“{m.status}”, {ago(m.statusAt, now)}</Txt>}
        </View>

        {card && (
          <Panel title="Emergency card" note={`${m.name} chose to share this while their SOS is on.`}>
            {([['Blood type', card.blood], ['Allergies and conditions', card.conditions], ['Medicines', card.medicines], ['Travel insurance', card.insurance]] as const)
              .filter(([, v]) => v).map(([label, value]) => <Row key={label} title={value} subtitle={label} />)}
            {!!card.contactPhone && <Row title={card.contactName || 'Call their contact'} subtitle={card.contactPhone} onPress={() => open(call(card.contactPhone))} last />}
          </Panel>
        )}

        <View style={{ gap: 18 }}>
          <Button label={`Buzz ${m.name}`} icon="buzz" onPress={() => buzz(m.userId)} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Act icon="phone" label="Call" disabled={!m.phone} onPress={() => m.phone && open(call(m.phone))} />
            <Act icon="message" label="WhatsApp" disabled={!m.phone} onPress={() => m.phone && open(whatsapp(m.phone))} />
            <Act icon="text" label="Text" disabled={!m.phone} onPress={() => m.phone && open(text(m.phone))} />
            <Act icon="directions" label="Directions" disabled={!spot} onPress={() => spot && open(directions(spot))} />
            <Act icon="ask" label="Ask" hint="Asks them to check in" onPress={() => void run((b) => b.askCheckIn(circle.id, m.userId), `Asked ${m.name} to check in`)} />
          </View>
          {!m.phone && <Txt kind="small" muted>{m.name} hasn’t added a phone number.</Txt>}
        </View>

        {tz && light !== 'air' && (
          <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
            <Sky hour={wall(now, tz).hour} width={74} />
            <View style={{ flex: 1 }}>
              <Txt kind="title" accessibilityRole="text" style={{ fontSize: 26, lineHeight: 31 }}>{clock(now, tz)}</Txt>
              <Txt muted>{city ? `${city.near ? 'Near ' : ''}${city.name}, ${city.country}` : 'Somewhere remote'}{gap ? `, ${gap}` : ''}</Txt>
              {weather && <Txt muted>{weather.temperature} and {weather.words}</Txt>}
            </View>
          </View>
        )}

        {plans.length > 0 && (
          <View style={{ gap: 10 }}>
            {plans.slice(0, 3).map((p) => <Highlight key={p.id} icon="trips" title={p.title} text={countdown(p, now)} onPress={() => router.push({ pathname: '/plan/[id]', params: { id: p.id } })} />)}
          </View>
        )}

        {(trip || points.length > 0) && (
          <Panel title={trip ? 'On the road' : 'Checkpoints'} note={trip ? `Set off at ${clock(trip.startedAt)}.${trip.watch ? ' You’ll be told about a long stop, or if their phone goes quiet.' : ''}` : undefined}>
            <TripLine points={points} journey={trip} place={circle.places.find((p) => p.id === trip?.placeId)} here={spot} />
          </Panel>
        )}

        <Panel title="Tell me once when" note={`${m.name} can see that you asked, and can cancel it.`}>
          <Toggle title="They arrive somewhere" subtitle="Any place saved in this circle" value={watching('arrive')} onChange={(on) => void run((b) => b.setWatch(circle.id, m.userId, 'arrive', on))} />
          <Toggle title="They leave where they are" value={watching('leave')} onChange={(on) => void run((b) => b.setWatch(circle.id, m.userId, 'leave', on))} last />
        </Panel>
        {check && <Txt kind="small" muted>{m.name} checks in every day by {clock(momentOf(wall(now, check.tz).date, check.byTime, check.tz), check.tz)}, their time. You’ll be told if they don’t.</Txt>}

        {week.length > 0 && (
          <Panel title="Driving this week" note="Routes aren’t saved.">
            <View style={{ flexDirection: 'row', paddingTop: 8 }}>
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
        {weather && <Txt kind="tiny" muted>Weather from Open-Meteo.</Txt>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, marginTop: -24, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
});
