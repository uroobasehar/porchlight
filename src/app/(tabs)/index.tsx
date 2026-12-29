import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BatteryLevel } from '@/components/BatteryLevel';
import { Door } from '@/components/Door';
import { Icon } from '@/components/Icon';
import { LiveMap } from '@/components/LiveMap';
import { NoCircle } from '@/components/NoCircle';
import { Sheet } from '@/components/Sheet';
import { inOrder } from '@/components/TripLine';
import { Chip, IconButton, Notice, Tile, Txt } from '@/components/ui';
import { QUICK_BUZZES } from '@/lib/buzzes';
import { ago, clock, describe, isPaused, openAsk } from '@/lib/describe';
import { distanceM, formatDistance } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { BLOCK, BLOCK_INK, font, useColors } from '@/lib/theme';

export default function MapScreen() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const { circles, events, checkpoints, journeys } = useStore((s) => s.data);
  const access = useStore((s) => s.access);
  const myBuzzes = useStore((s) => s.myBuzzes);
  const { run, selectCircle } = useStore.getState();
  const [height, setHeight] = useState(700);
  const [recentre, setRecentre] = useState(0);
  const low = Math.min(356, Math.round(height * 0.5));

  const members = useMemo(() => {
    if (!circle) return [];
    const rank = { sos: 0, on: 1, dim: 2, off: 3 };
    return circle.members
      .map((m) => ({ ...m, ...describe(m, circle, now) }))
      .sort((a, b) => Number(b.userId === me?.userId) - Number(a.userId === me?.userId) || rank[a.light] - rank[b.light] || a.name.localeCompare(b.name));
  }, [circle, me?.userId, now]);

  if (!circle || !me) return <NoCircle />;

  const people = members.flatMap((m) =>
    m.lat != null && m.lng != null
      ? [{ id: m.userId, name: m.name, color: m.color, sign: m.sign, light: m.light, line: m.line, lat: m.lat, lng: m.lng, approximate: m.approximate && !m.sosSince }]
      : [],
  );
  const inTrouble = members.filter((m) => m.sosSince && m.userId !== me.userId);
  const ask = openAsk(events, circle.id, me.userId, now);
  const sharing = isPaused(me, now) ? 'Paused' : me.approximate ? 'Rough area' : 'My light';
  const banners = inTrouble.length || Number(!!ask || access === 'open' || access === 'denied');
  const here = me.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const flags = checkpoints
    .filter((p) => p.circleId === circle.id && (p.armed || !p.passedAt || p.userId === me.userId))
    .map((p) => ({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, done: !!p.passedAt && !p.armed, color: circle.members.find((m) => m.userId === p.userId)?.color ?? 'spruce' }));
  const trip = journeys.find((j) => j.circleId === circle.id && j.userId === me.userId);
  const goal = circle.places.find((p) => p.id === trip?.placeId);
  const ahead = inOrder(checkpoints.filter((p) => p.circleId === circle.id && p.userId === me.userId && p.armed), here);
  const openMember = (id: string) => router.push({ pathname: '/member/[id]', params: { id } });

  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <LiveMap
        flags={flags} onLongPress={(p) => router.push({ pathname: '/checkpoint', params: { lat: String(p.lat), lng: String(p.lng) } })}
        people={people} places={circle.places} recentre={recentre} pad={{ top: inset.top + 66 + banners * 58, bottom: low }} onPressPerson={openMember} />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: inset.top + 10 }]}>
        <View style={styles.topRow}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingLeft: 14, paddingRight: 8, paddingBottom: 8 }}>
            {circles.map((x) => {
              const on = x.id === circle.id;
              const sos = x.members.some((m) => m.sosSince && m.userId !== me.userId);
              return (
                <Pressable
                  key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${x.name} circle${sos ? ', someone sent an SOS' : ''}`}
                  onPress={() => selectCircle(x.id)}
                  style={({ pressed }) => [styles.pill, styles.lift, { backgroundColor: sos && !on ? c.alarm : on ? c.text : c.surface, opacity: pressed ? 0.85 : 1 }]}>
                  <Txt style={{ fontSize: 18 }}>{x.emoji}</Txt>
                  <Txt color={sos && !on ? c.onAlarm : on ? c.surface : c.text} numberOfLines={1} style={styles.pillText}>{x.name}</Txt>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Add a circle" onPress={() => router.push('/circle/switch')}
            style={({ pressed }) => [styles.pill, styles.lift, styles.add, { opacity: pressed ? 0.85 : 1 }]}>
            <Icon name="plus" size={22} color={BLOCK_INK} />
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={me.sosSince ? 'Your SOS is on. Open it' : 'SOS. Opens the alert page'} onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.sos, styles.lift, { backgroundColor: c.alarm, opacity: pressed ? 0.85 : 1 }]}>
            <Txt color={c.onAlarm} style={{ fontFamily: font.black, fontSize: 18 }}>{me.sosSince ? 'SOS on' : 'SOS'}</Txt>
          </Pressable>
        </View>
        <View pointerEvents="box-none" style={{ gap: 10, paddingHorizontal: 14 }}>
          {inTrouble.map((m) => (
            <Notice key={m.userId} alarm icon="warning" text={`${m.name} sent an SOS ${ago(m.sosSince!, now)}`} action="Open" onPress={() => openMember(m.userId)} />
          ))}
          {ask && inTrouble.length === 0 && (
            <Notice icon="ask" text={`${ask.actorName} asked you to check in`} action="Check in" onPress={() => router.push('/check-in')} />
          )}
          {access === 'open' && !ask && inTrouble.length === 0 && (
            <Notice text="Your circle only sees you while this app is open." action="Fix" onPress={() => void Linking.openSettings()} />
          )}
          {access === 'denied' && !ask && inTrouble.length === 0 && (
            <Notice text="Location is off, so your circle can’t see you." action="Turn on" onPress={() => void Linking.openSettings()} />
          )}
        </View>
      </View>

      <View style={[styles.locate, { bottom: low + 12 }]}>
        <IconButton filled icon="flag" label="Add a checkpoint" onPress={() => router.push('/checkpoint')} />
        <IconButton filled icon="locate" label="Show everyone on the map" onPress={() => setRecentre((n) => n + 1)} />
      </View>

      <Sheet
        low={low} high={Math.max(low, height - inset.top - 74)}
        header={
          <View style={{ gap: 12, paddingBottom: 10 }}>
            <View style={styles.tiles}>
              <Tile icon="checkIn" label="Check in" block="checkIn" onPress={() => router.push('/check-in')} />
              <Tile icon="directions" label={trip ? 'My trip' : 'Set off'} hint="Your destination and checkpoints" block="heading" onPress={() => router.push('/trip')} />
              <Tile icon={sharing === 'Paused' ? 'pause' : 'light'} label={sharing} hint="Choose what this circle sees" block="light" onPress={() => router.push('/sharing')} />
              <Tile icon="invite" label="Invite" block="invite" onPress={() => router.push('/circle/invite')} />
            </View>
            {circle.members.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                {[...myBuzzes, ...QUICK_BUZZES].slice(0, 9).map((text) => (
                  <Chip key={text} label={text} hint={`Buzzes everyone in ${circle.name}`} block="buzz" onPress={() => void run((b) => b.sendBuzz(circle.id, text, null), `Buzzed ${circle.name}`)} />
                ))}
              </ScrollView>
            )}
          </View>
        }>
        <View style={{ gap: 10, paddingTop: 2 }}>
          {(trip || ahead.length > 0) && (
            <Pressable accessibilityRole="button" onPress={() => router.push('/trip')} style={({ pressed }) => [styles.trip, { opacity: pressed ? 0.8 : 1 }]}>
              <Txt kind="heading" accessibilityRole="text" color={BLOCK_INK}>
                {goal ? `To ${goal.name}${here ? `, ${formatDistance(distanceM(here, goal))} to go` : ''}` : trip ? 'You’re on a trip' : 'Checkpoints on'}
              </Txt>
              <Txt kind="small" color={BLOCK_INK} style={{ fontFamily: font.medium }}>
                {ahead[0] ? `Next: ${ahead[0].name}${here ? `, ${formatDistance(distanceM(here, ahead[0]))}` : ''}${ahead.length > 1 ? `, then ${ahead.length - 1} more` : ''}` : 'No checkpoints ahead'}
                {trip?.dueAt ? `. Due by ${clock(trip.dueAt)}` : ''}
              </Txt>
            </Pressable>
          )}
          {members.map((m) => {
            const mine = m.userId === me.userId;
            const status = m.status && m.statusAt && now - Date.parse(m.statusAt) < 6 * 3600_000 ? m.status : null;
            return (
              <View key={m.userId} style={[styles.card, { backgroundColor: m.light === 'sos' ? c.alarmSoft : c.bg }]}>
                <Pressable accessibilityRole="button" onPress={() => (mine ? router.push('/sharing') : openMember(m.userId))} style={({ pressed }) => [styles.cardMain, pressed && { opacity: 0.6 }]}>
                  <Door name={m.name} color={m.color} sign={m.sign} light={m.light} size={40} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Txt style={styles.name} numberOfLines={1}>{mine && m.name !== 'You' ? `${m.name} (you)` : m.name}</Txt>
                      <BatteryLevel level={m.battery} charging={m.charging} />
                    </View>
                    <Txt kind="small" color={m.light === 'sos' ? c.alarmText : c.muted}>{m.line}</Txt>
                    {status && <Txt kind="small" style={{ fontFamily: font.medium }}>“{status}”</Txt>}
                  </View>
                </Pressable>
                {!mine && (
                  <Pressable
                    accessibilityRole="button" accessibilityLabel={`Buzz ${m.name}`} onPress={() => router.push({ pathname: '/buzz', params: { to: m.userId, at: String(Date.now()) } })}
                    style={({ pressed }) => [styles.buzz, { opacity: pressed ? 0.7 : 1 }]}>
                    <Icon name="buzz" size={21} color={BLOCK_INK} />
                  </Pressable>
                )}
              </View>
            );
          })}
          {members.length === 1 && <Txt muted style={{ paddingVertical: 8 }}>It’s just you so far. Send an invite to light up the street.</Txt>}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: 2 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', paddingRight: 14, gap: 8 },
  pill: { height: 46, borderRadius: 23, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: 210 },
  pillText: { fontFamily: font.bold, flexShrink: 1 },
  add: { backgroundColor: BLOCK.invite, width: 46, paddingHorizontal: 0, justifyContent: 'center', flexShrink: 0 },
  sos: { height: 46, minWidth: 64, borderRadius: 23, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  lift: { boxShadow: '0 3px 12px rgba(16, 20, 60, 0.22)' },
  locate: { position: 'absolute', right: 14, gap: 10 },
  trip: { borderRadius: 22, backgroundColor: BLOCK.heading, padding: 14, gap: 2 },
  tiles: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, paddingRight: 12 },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingLeft: 10 },
  name: { fontFamily: font.bold, fontSize: 18, lineHeight: 23, flexShrink: 1 },
  buzz: { width: 44, height: 44, borderRadius: 22, backgroundColor: BLOCK.buzz, alignItems: 'center', justifyContent: 'center' },
});
