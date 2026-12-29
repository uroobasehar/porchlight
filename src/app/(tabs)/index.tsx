import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BatteryLevel } from '@/components/BatteryLevel';
import { Door } from '@/components/Door';
import { Icon } from '@/components/Icon';
import { LiveMap } from '@/components/LiveMap';
import { NoCircle } from '@/components/NoCircle';
import { Sheet } from '@/components/Sheet';
import { IconButton, Notice, QuickAction, Row, Txt } from '@/components/ui';
import { ago, describe, isPaused, openAsk } from '@/lib/describe';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';

export default function MapScreen() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const events = useStore((s) => s.data.events);
  const access = useStore((s) => s.access);
  const [height, setHeight] = useState(700);
  const [recentre, setRecentre] = useState(0);
  const low = Math.min(332, Math.round(height * 0.48));

  const members = useMemo(() => {
    if (!circle) return [];
    const rank = { sos: 0, on: 1, dim: 2, off: 3 };
    return circle.members
      .map((m) => ({ ...m, ...describe(m, circle, now) }))
      .sort((a, b) => Number(b.userId === me?.userId) - Number(a.userId === me?.userId) || rank[a.light] - rank[b.light] || a.name.localeCompare(b.name));
  }, [circle, me?.userId, now]);

  if (!circle || !me) return <NoCircle />;

  const people = members.flatMap((m) =>
    m.lat != null && m.lng != null ? [{ id: m.userId, name: m.name, color: m.color, light: m.light, line: m.line, lat: m.lat, lng: m.lng, approximate: m.approximate && !m.sosSince }] : [],
  );
  const inTrouble = members.filter((m) => m.sosSince && m.userId !== me.userId);
  const ask = openAsk(events, circle.id, me.userId, now);
  const sharing = isPaused(me, now) ? 'Paused' : me.approximate ? 'Rough area' : 'Sharing';
  const banners = inTrouble.length || Number(!!ask || access === 'open' || access === 'denied');
  const openMember = (id: string) => router.push({ pathname: '/member/[id]', params: { id } });

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <LiveMap people={people} places={circle.places} recentre={recentre} pad={{ top: inset.top + 66 + banners * 58, bottom: low }} onPressPerson={openMember} />

      <View pointerEvents="box-none" style={[styles.top, { paddingTop: inset.top + 10 }]}>
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${circle.name}. Switch circle`} onPress={() => router.push('/circle/switch')}
            style={({ pressed }) => [styles.pill, styles.lift, { backgroundColor: c.surface, borderColor: c.line, opacity: pressed ? 0.8 : 1 }]}>
            <Txt kind="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{circle.name}</Txt>
            <Icon name="down" size={20} color={c.muted} />
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={me.sosSince ? 'Your SOS is on. Open it' : 'SOS. Opens the alert page'} onPress={() => router.push('/sos')}
            style={({ pressed }) => [styles.pill, styles.lift, { backgroundColor: c.alarm, borderColor: c.alarm, opacity: pressed ? 0.8 : 1 }]}>
            <Txt kind="heading" color={c.onAlarm} accessibilityRole="text">{me.sosSince ? 'SOS is on' : 'SOS'}</Txt>
          </Pressable>
        </View>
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

      <View style={[styles.locate, { bottom: low + 12 }]}>
        <IconButton filled icon="locate" label="Show everyone on the map" onPress={() => setRecentre((n) => n + 1)} />
      </View>

      <Sheet
        low={low} high={Math.max(low, height - inset.top - 74)}
        header={
          <View style={styles.quickRow}>
            <QuickAction icon="checkIn" label="Check in" onPress={() => router.push('/check-in')} />
            <QuickAction icon={sharing === 'Paused' ? 'pause' : 'eye'} label={sharing} on={sharing === 'Paused'} onPress={() => router.push('/sharing')} />
            <QuickAction icon="invite" label="Invite" onPress={() => router.push('/circle/invite')} />
          </View>
        }>
        {members.map((m, i) => (
          <Row
            key={m.userId}
            left={<Door name={m.name} color={m.color} light={m.light} size={34} />}
            title={m.userId === me.userId && m.name !== 'You' ? `${m.name} (you)` : m.name}
            subtitle={m.status && m.statusAt && now - Date.parse(m.statusAt) < 6 * 3600_000 ? `${m.line}\n“${m.status}”` : m.line}
            right={<BatteryLevel level={m.battery} charging={m.charging} />}
            onPress={() => (m.userId === me.userId ? router.push('/sharing') : openMember(m.userId))}
            last={i === members.length - 1}
          />
        ))}
        {members.length === 1 && (
          <Txt muted style={{ paddingVertical: 14, fontFamily: font.regular }}>It’s just you so far. Send an invite to light up the street.</Txt>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  pill: { minHeight: 46, borderRadius: 23, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  lift: { borderWidth: StyleSheet.hairlineWidth, boxShadow: '0 2px 10px rgba(16, 23, 46, 0.16)' },
  locate: { position: 'absolute', right: 14 },
  quickRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingBottom: 8 },
});
