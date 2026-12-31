import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Arch } from '@/components/Arch';
import { BatteryLevel } from '@/components/BatteryLevel';
import { Icon } from '@/components/Icon';
import { LiveMap } from '@/components/LiveMap';
import { NoCircle } from '@/components/NoCircle';
import { Sheet } from '@/components/Sheet';
import { inOrder } from '@/components/TripLine';
import { Act, Highlight, IconButton, Notice, Row, Txt } from '@/components/ui';
import { ago, clock, describe, isPaused, openAsk, theirTime } from '@/lib/describe';
import { distanceM, formatDistance } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';
import { cityAt, zoneAt } from '@/lib/where';

/** Further than this from me, someone gets a label at the top instead of shrinking the whole map. */
const AWAY_M = 80_000;
const RANK = { sos: 0, on: 1, air: 2, dim: 3, off: 4 };

export default function MapScreen() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const { circles, events, checkpoints, journeys } = useStore((s) => s.data);
  const access = useStore((s) => s.access);
  const offlineSince = useStore((s) => s.offlineSince);
  const newsSeen = useStore((s) => (s.circleId ? s.buzzSeen[`news:${s.circleId}`] : undefined));
  const [height, setHeight] = useState(700);
  const [view, setView] = useState({ wide: false, n: 0 });
  const low = Math.min(330, Math.round(height * 0.48));

  const members = useMemo(() => {
    if (!circle) return [];
    return circle.members
      .map((m) => ({ ...m, ...describe(m, circle, now) }))
      .sort((a, b) => Number(a.userId === me?.userId) - Number(b.userId === me?.userId) || RANK[a.light] - RANK[b.light] || a.name.localeCompare(b.name));
  }, [circle, me?.userId, now]);

  if (!circle || !me) return <NoCircle />;

  const here = me.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const people = members.flatMap((m) =>
    m.lat != null && m.lng != null
      ? [{ id: m.userId, name: m.name, color: m.color, sign: m.sign, light: m.light, line: m.line, lat: m.lat, lng: m.lng, approximate: m.approximate && !m.sosSince }]
      : [],
  );
  const centre = here ?? people[0];
  const away = people.filter((p) => centre && p.id !== me.userId && distanceM(centre, p) > AWAY_M);
  const near = people.filter((p) => !away.includes(p));
  const inTrouble = members.filter((m) => m.sosSince && m.userId !== me.userId);
  const ask = openAsk(events, circle.id, me.userId, now);
  const others = members.filter((m) => m.userId !== me.userId);
  const live = others.filter((m) => m.light === 'on' || m.light === 'sos').length;
  const news = events.some((e) => e.circleId === circle.id && e.actorId !== me.userId && e.kind !== 'buzz' && Date.parse(e.createdAt) > Date.parse(newsSeen ?? '2020-01-01'));
  const elsewhere = circles.some((x) => x.id !== circle.id && x.members.some((m) => m.sosSince && m.userId !== me.userId));

  const flags = checkpoints
    .filter((p) => p.circleId === circle.id && (p.armed || !p.passedAt || p.userId === me.userId))
    .map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, done: !!p.passedAt && !p.armed, color: circle.members.find((m) => m.userId === p.userId)?.color ?? 'spruce' }));
  const trip = journeys.find((j) => j.circleId === circle.id && j.userId === me.userId);
  const goal = circle.places.find((p) => p.id === trip?.placeId);
  const ahead = inOrder(checkpoints.filter((p) => p.circleId === circle.id && p.userId === me.userId && p.armed), here);
  const openMember = (id: string) => router.push({ pathname: '/member/[id]', params: { id } });

  const notice = inTrouble[0]
    ? <Notice alarm icon="warning" text={`${inTrouble[0].name} sent an SOS ${ago(inTrouble[0].sosSince!, now)}`} action="Open" onPress={() => openMember(inTrouble[0]!.userId)} />
    : offlineSince ? <Notice icon="globe" text={`No connection. This is from ${ago(offlineSince, now)}.`} action="Try again" onPress={() => void useStore.getState().refresh()} />
      : ask ? <Notice icon="ask" text={`${ask.actorName} asked you to check in`} action="Check in" onPress={() => router.push('/check-in')} />
        : access === 'open' ? <Notice text="Your circle only sees you while this app is open." action="Fix" onPress={() => router.push('/stay-live')} />
          : access === 'denied' ? <Notice text="Location is off, so your circle can’t see you." action="Turn on" onPress={() => void Linking.openSettings()} />
            : null;

  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <LiveMap
        flags={flags} spots={circle.meetups} fit={(view.wide ? people : near).map((p) => p.id)}
        onLongPress={(p) => router.push({ pathname: '/checkpoint', params: { lat: String(p.lat), lng: String(p.lng) } })}
        people={people} places={circle.places} recentre={view.n} pad={{ top: inset.top + 62 + (away.length ? 58 : 0) + (notice ? 58 : 0), bottom: low }} onPressPerson={openMember} />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: inset.top + 8 }]}>
        <View pointerEvents="box-none" style={styles.bar}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${circle.name}. Switch or add a circle${elsewhere ? '. Someone in another circle sent an SOS' : ''}`} onPress={() => router.push('/circle/switch')}
            style={({ pressed }) => [styles.pill, { backgroundColor: elsewhere ? c.alarm : c.surface, boxShadow: c.shadow, opacity: pressed ? 0.7 : 1 }]}>
            <Txt style={{ fontSize: 17 }}>{circle.emoji}</Txt>
            <Txt kind="strong" color={elsewhere ? c.onAlarm : c.text} numberOfLines={1} style={{ flexShrink: 1 }}>{circle.name}</Txt>
            <Icon name="down" size={17} color={elsewhere ? c.onAlarm : c.muted} />
          </Pressable>
          <View style={{ flex: 1 }} pointerEvents="none" />
          <IconButton filled icon="bell" label={news ? 'Activity, something new' : 'Activity'} dot={news} onPress={() => router.push('/activity')} />
          <Pressable
            accessibilityRole="button" accessibilityLabel={me.sosSince ? 'Your SOS is on. Open it' : 'SOS. Opens the alert page'} onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.sos, { backgroundColor: me.sosSince ? c.alarm : c.surface, boxShadow: c.shadow, opacity: pressed ? 0.7 : 1 }]}>
            <Txt kind="strong" color={me.sosSince ? c.onAlarm : c.alarmText}>{me.sosSince ? 'SOS on' : 'SOS'}</Txt>
          </Pressable>
        </View>
        {away.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.awayRow}>
            {away.map((p) => {
              const time = theirTime(members.find((m) => m.userId === p.id)!, now);
              const city = cityAt(p);
              return (
                <Pressable
                  key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.line}`} onPress={() => openMember(p.id)}
                  style={({ pressed }) => [styles.away, { backgroundColor: c.surface, boxShadow: c.shadow, opacity: pressed ? 0.7 : 1 }]}>
                  <Arch name={p.name} color={p.color} sign={p.sign} light={p.light} size={21} />
                  <View>
                    <Txt kind="tiny" style={{ fontFamily: font.semibold }}>{p.name}</Txt>
                    <Txt kind="tiny" muted>{p.light === 'air' ? 'Travelling' : [city?.name, time].filter(Boolean).join(', ') || formatDistance(distanceM(centre!, p))}</Txt>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        {notice && <View style={{ paddingHorizontal: 14 }}>{notice}</View>}
      </View>

      <View style={[styles.tools, { bottom: low + 14, backgroundColor: c.surface, boxShadow: c.shadow }]}>
        <IconButton icon="flag" label="Add a checkpoint" onPress={() => router.push('/checkpoint')} />
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginHorizontal: 9 }} />
        <IconButton
          icon={away.length && !view.wide ? 'globe' : 'locate'} label={away.length && !view.wide ? 'Show everyone on the map' : 'Show who’s near me on the map'}
          onPress={() => setView((v) => ({ wide: away.length > 0 && !v.wide, n: v.n + 1 }))}
        />
      </View>

      <Sheet
        low={low} high={Math.max(low, height - inset.top - 66)}
        header={
          <View style={{ gap: 14, paddingBottom: 8, paddingHorizontal: 20 }}>
            <Txt kind="heading">
              {others.length === 0 ? 'Just you so far' : live === others.length ? (live === 1 ? `${others[0]!.name} is live` : `All ${live} are live`) : `${live} of ${others.length} live now`}
            </Txt>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Act icon="checkIn" label="Check in" onPress={() => router.push('/check-in')} />
              <Act icon="directions" label={trip ? 'My drive' : 'Set off'} hint="Your destination and checkpoints" onPress={() => router.push('/trip')} />
              <Act icon="people" label="Meet up" hint="Pick a place and a time" onPress={() => router.push('/meet/new')} />
              <Act icon={isPaused(me, now) ? 'pause' : 'live'} label={isPaused(me, now) ? 'Paused' : me.approximate ? 'Rough area' : 'Sharing'} hint="Choose what this circle sees" onPress={() => router.push('/sharing')} />
            </View>
          </View>
        }>
        <View style={{ gap: 10, paddingTop: 6 }}>
          {(trip || ahead.length > 0) && (
            <Highlight
              icon="directions" onPress={() => router.push('/trip')}
              title={goal ? `To ${goal.name}${here ? `, ${formatDistance(distanceM(here, goal))} to go` : ''}` : trip ? 'You’re on the road' : 'Checkpoints on'}
              text={`${ahead[0] ? `Next: ${ahead[0].name}${here ? `, ${formatDistance(distanceM(here, ahead[0]))}` : ''}${ahead.length > 1 ? `, then ${ahead.length - 1} more` : ''}` : 'No checkpoints ahead'}${trip?.dueAt ? `. Due by ${clock(trip.dueAt)}` : ''}`}
            />
          )}
          {circle.meetups.map((m) => {
            const going = m.people.filter((p) => p.going);
            const there = going.filter((p) => p.arrivedAt).length;
            return (
              <Highlight
                key={m.id} icon="people" title={m.name} onPress={() => router.push({ pathname: '/meet/[id]', params: { id: m.id } })}
                text={`${clock(m.meetAt, zoneAt(m))}. ${going.length} coming${there ? `, ${there} there` : ''}`}
              />
            );
          })}
        </View>
        {members.map((m, i) => {
          const mine = m.userId === me.userId;
          const status = m.status && m.statusAt && now - Date.parse(m.statusAt) < 12 * 3600_000 ? m.status : null;
          const time = mine ? null : theirTime(m, now);
          return (
            <View key={m.userId} style={styles.person}>
              <Pressable
                accessibilityRole="button" onPress={() => (mine ? router.push('/sharing') : openMember(m.userId))}
                style={({ pressed }) => [styles.personMain, { opacity: pressed ? 0.55 : 1 }]}>
                <Arch name={m.name} color={m.color} sign={m.sign} light={m.light} size={34} />
                <View style={[styles.personText, { borderBottomColor: c.line, borderBottomWidth: i === members.length - 1 ? 0 : StyleSheet.hairlineWidth }]}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Txt kind="strong" numberOfLines={1}>{mine && m.name !== 'You' ? `${m.name} (you)` : m.name}</Txt>
                    <Txt kind="small" color={m.light === 'sos' ? c.alarmText : c.muted}>{m.line}</Txt>
                    {status && <Txt kind="small">“{status}”</Txt>}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 1 }}>
                    {time && <Txt kind="small" style={{ fontFamily: font.medium }}>{time}</Txt>}
                    <BatteryLevel level={m.battery} charging={m.charging} />
                  </View>
                </View>
              </Pressable>
              {!mine && (
                <IconButton icon="buzz" color={c.action} label={`Buzz ${m.name}`} onPress={() => router.push({ pathname: '/buzz', params: { to: m.userId, at: String(Date.now()) } })} />
              )}
            </View>
          );
        })}
        <Row title="Invite someone" left={<View style={{ width: 46, alignItems: 'center' }}><Icon name="invite" size={21} color={c.action} /></View>} onPress={() => router.push('/circle/invite')} last />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
  pill: { height: 44, borderRadius: 22, paddingLeft: 14, paddingRight: 11, flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: 220 },
  sos: { height: 44, minWidth: 58, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  awayRow: { gap: 8, paddingHorizontal: 14, paddingBottom: 6 },
  away: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, paddingLeft: 6, paddingRight: 13, paddingVertical: 6 },
  tools: { position: 'absolute', right: 14, borderRadius: 22 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: -8 },
  personMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  personText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, paddingVertical: 11 },
});
