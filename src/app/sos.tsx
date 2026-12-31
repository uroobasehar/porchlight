import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Badge, Button, Page, Panel, Row, Txt } from '@/components/ui';
import { helpIn } from '@/lib/emergency';
import { ago } from '@/lib/describe';
import { call, openDialer } from '@/lib/links';
import { whereAmI } from '@/lib/location-task';
import { useNow, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';
import { cityAt } from '@/lib/where';

const HOLD_MS = 1500;

/** The numbers to call in the country this phone is in, worked out without a connection. */
function LocalNumbers() {
  const say = useStore((s) => s.say);
  const spot = useStore((s) => s.data.circles.flatMap((x) => x.members).find((m) => m.userId === s.data.me?.id && m.lat != null));
  const city = spot ? cityAt({ lat: spot.lat!, lng: spot.lng! }) : null;
  const numbers = helpIn(city?.cc);
  const fail = () => say('This device can’t make calls.', true);
  if (!city || !numbers) {
    return (
      <Panel title="Emergency services" note="112 works from mobile phones in many countries, and 911 in most of the Americas.">
        <Button label="Open phone to call for help" icon="phone" kind="quiet" onPress={() => { openDialer().catch(fail); }} style={{ marginTop: 6 }} />
      </Panel>
    );
  }
  return (
    <Panel title={`Emergency numbers, ${city.country}`} note="Porchlight doesn’t call them for you. Numbers can change, so check them when you arrive somewhere new.">
      {numbers.map((n, i) => <Row key={n.label} left={<Badge icon="phone" alarm />} title={n.number} subtitle={n.label} onPress={() => { call(n.number).catch(fail); }} last={i === numbers.length - 1} />)}
    </Panel>
  );
}

export default function Sos() {
  const c = useColors();
  const now = useNow();
  const data = useStore((s) => s.data);
  const current = useStore((s) => s.circleId);
  const { run, ask, say } = useStore.getState();
  const [picked, setPicked] = useState<string[]>(current ? [current] : []);
  const [sending, setSending] = useState(false);
  const [fill] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const active = data.circles.filter((x) => x.members.some((m) => m.userId === data.me?.id && m.sosSince));
  const names = (ids: string[]) => data.circles.filter((x) => ids.includes(x.id)).map((x) => x.name).join(' and ');

  async function send() {
    setSending(true);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    // The alert goes out first. The exact position follows as soon as the phone has it.
    const sent = await Promise.all(picked.map((id) => run((b) => b.startSos(id, null))));
    setSending(false);
    fill.setValue(0);
    if (sent.some((r) => r.ok)) say(`Alert sent to ${names(picked)}`);
    const at = await whereAmI();
    if (at) await Promise.all(picked.map((id) => run((b) => b.startSos(id, at))));
  }

  function press() {
    if (!picked.length || sending) return;
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
    timer.current = setTimeout(() => void send(), HOLD_MS);
  }
  function release() {
    clearTimeout(timer.current);
    if (!sending) Animated.timing(fill, { toValue: 0, duration: 160, useNativeDriver: false }).start();
  }

  async function end() {
    const yes = await ask({ title: 'End your SOS?', body: `${names(active.map((x) => x.id))} will be told that it’s over, and your sharing goes back to how it was.`, action: 'End SOS' });
    if (yes) for (const x of active) await run((b) => b.endSos(x.id), 'SOS ended');
  }

  if (active.length > 0) {
    const mine = active[0]?.members.find((m) => m.userId === data.me?.id);
    const since = mine?.sosSince;
    const located = mine?.lat != null;
    return (
      <Page title="Your SOS is on" close="close">
        <Txt>{names(active.map((x) => x.id))} got an alert {since ? ago(since, now) : ''}{located ? ' and can see exactly where you are' : ''}.</Txt>
        {!located && <Txt kind="strong">Your phone hasn’t found your location yet, so tell them where you are.</Txt>}
        <LocalNumbers />
        <Button label="End SOS" kind="quiet" onPress={end} />
      </Page>
    );
  }

  return (
    <Page title="Send an SOS" close="close">
      <Txt>Your circle gets an alert and sees exactly where you are until you end it, even if you’ve paused sharing.</Txt>
      {data.circles.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.circles.map((x) => {
            const on = picked.includes(x.id);
            return (
              <Pressable
                key={x.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                onPress={() => setPicked((p) => (on ? p.filter((i) => i !== x.id) : [...p, x.id]))}
                style={[styles.chip, { backgroundColor: on ? c.soft : 'transparent', borderColor: on ? c.action : c.line }]}>
                <Txt kind="small" color={on ? c.action : c.text} style={{ fontFamily: font.medium }}>{x.name}</Txt>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Send SOS" accessibilityHint="Double tap to send. Without a screen reader, press and hold."
          accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => void send()}
          disabled={!picked.length} onPressIn={press} onPressOut={release}
          style={[styles.big, { backgroundColor: c.alarm, opacity: picked.length ? 1 : 0.4 }]}>
          <Animated.View style={[styles.fill, { height: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
          <Txt style={styles.bigText} color={c.onAlarm}>{sending ? 'Sending' : 'SOS'}</Txt>
          <Txt color={c.onAlarm} style={{ fontFamily: font.medium }}>{picked.length ? 'Press and hold' : 'Pick a circle'}</Txt>
        </Pressable>
      </View>
      <LocalNumbers />
      <Panel>
        <Row left={<Badge icon="heart" />} title="Emergency card" subtitle={data.cards.some((x) => x.userId === data.me?.id) ? 'Your circle can read it while your SOS is on' : 'Add your blood type, allergies and who to call'} onPress={() => router.push('/safety')} last />
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: 40, borderRadius: 20, borderWidth: 1, paddingHorizontal: 15, justifyContent: 'center' },
  big: { width: 220, height: 220, borderRadius: 110, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  bigText: { fontFamily: font.medium, fontSize: 50, lineHeight: 58, letterSpacing: 1 },
});
