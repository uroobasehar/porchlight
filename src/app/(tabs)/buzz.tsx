import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Door } from '@/components/Door';
import { Icon } from '@/components/Icon';
import { NoCircle } from '@/components/NoCircle';
import { Chip, Txt } from '@/components/ui';
import { QUICK_BUZZES } from '@/lib/buzzes';
import { clock } from '@/lib/describe';
import { useCircle, useMe, useStore } from '@/lib/store';
import { BLOCK, BLOCK_INK, doorColor, font, useColors } from '@/lib/theme';
import type { CircleEvent } from '@/lib/types';

const SHOWN = ['buzz', 'sos', 'ask', 'check_in'];

export default function BuzzScreen() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ to?: string; at?: string }>();
  const circle = useCircle();
  const me = useMe();
  const focused = useIsFocused();
  const events = useStore((s) => s.data.events);
  const myBuzzes = useStore((s) => s.myBuzzes);
  const { run, ask, setMyBuzzes, markBuzzSeen } = useStore.getState();
  const [picked, setPicked] = useState<{ from: string | undefined; to: string | null }>({ from: undefined, to: null });
  const [text, setText] = useState('');
  const circleId = circle?.id;

  // Opened from someone's buzz button: start with them picked.
  if (params.at !== picked.from) setPicked({ from: params.at, to: params.to ?? null });
  const to = circle?.members.some((m) => m.userId === picked.to && m.userId !== me?.userId) ? picked.to : null;
  const setTo = (id: string | null) => setPicked((p) => ({ ...p, to: id }));

  const feed = useMemo(() => events.filter((e) => e.circleId === circleId && SHOWN.includes(e.kind)), [events, circleId]);
  const newest = feed[0]?.id;
  useEffect(() => { if (focused && circleId) markBuzzSeen(circleId); }, [focused, circleId, newest, markBuzzSeen]);

  if (!circle || !me) return <NoCircle />;
  const others = circle.members.filter((m) => m.userId !== me.userId);
  const target = others.find((m) => m.userId === to);
  const who = target?.name ?? circle.name;

  async function send(message: string) {
    if (!circle || !message.trim()) return;
    const res = await run((b) => b.sendBuzz(circle.id, message.trim(), to));
    if (res.ok) setText('');
  }
  async function forget(message: string) {
    const yes = await ask({ title: 'Remove this quick buzz?', body: message, action: 'Remove', danger: true });
    if (yes) setMyBuzzes(myBuzzes.filter((x) => x !== message));
  }

  const bubble = (e: CircleEvent) => {
    const mine = e.actorId === me.userId;
    const from = circle.members.find((m) => m.userId === e.actorId);
    const toName = circle.members.find((m) => m.userId === e.targetId)?.name;
    const body = e.kind === 'sos' ? '🚨 Sent an SOS' : e.kind === 'ask' ? '✋ Can you check in?' : e.kind === 'check_in' ? `✅ ${e.note}` : (e.note ?? '');
    const big = e.kind === 'buzz' && [...body].length <= 3;
    const fill = e.kind === 'sos' ? c.alarm : mine ? c.action : doorColor(from?.color ?? 'spruce');
    return (
      <View style={[styles.line, { justifyContent: mine ? 'flex-end' : 'flex-start' }]}>
        {!mine && <Door name={e.actorName} color={from?.color ?? 'spruce'} sign={from?.sign} size={28} />}
        <View style={{ maxWidth: '76%', alignItems: mine ? 'flex-end' : 'flex-start', gap: 3 }}>
          <Txt kind="small" muted>
            {mine ? 'You' : e.actorName}{e.targetId ? ` to ${e.targetId === me.userId ? 'you' : (toName ?? 'someone')}` : ''}, {clock(e.createdAt)}
          </Txt>
          <View style={big ? null : [styles.bubble, { backgroundColor: fill }, mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }]}>
            <Txt color={big ? c.text : mine && e.kind !== 'sos' ? c.onAction : '#FFFFFF'} style={big ? { fontSize: 44, lineHeight: 54 } : { fontFamily: font.semibold, fontSize: 17 }}>{body}</Txt>
          </View>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.head, { paddingTop: inset.top + 14, backgroundColor: BLOCK.buzz }]}>
        <Txt kind="title" color={BLOCK_INK} style={{ paddingHorizontal: 20 }}>Buzz {who}</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pick}>
          <Pressable accessibilityRole="radio" accessibilityLabel={`Everyone in ${circle.name}`} accessibilityState={{ checked: !to }} onPress={() => setTo(null)} style={[styles.person, !to && styles.personOn]}>
            <Txt style={{ fontSize: 34, lineHeight: 50 }}>{circle.emoji}</Txt>
            <Txt kind="small" color={BLOCK_INK} style={{ fontFamily: font.bold }}>Everyone</Txt>
          </Pressable>
          {others.map((m) => (
            <Pressable key={m.userId} accessibilityRole="radio" accessibilityLabel={m.name} accessibilityState={{ checked: to === m.userId }} onPress={() => setTo(m.userId)} style={[styles.person, to === m.userId && styles.personOn]}>
              <Door name={m.name} color={m.color} sign={m.sign} size={34} />
              <Txt kind="small" color={BLOCK_INK} numberOfLines={1} style={{ fontFamily: font.bold }}>{m.name}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        inverted data={feed} keyExtractor={(e) => e.id} renderItem={({ item }) => bubble(item)}
        contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled"
        ListFooterComponent={feed.length < 3 ? <Txt muted style={{ textAlign: 'center', padding: 20 }}>Tap a message below and their phones will buzz.</Txt> : undefined}
      />

      <View style={{ backgroundColor: c.surface, paddingTop: 12, paddingBottom: 12, gap: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {myBuzzes.map((m) => <Chip key={m} label={m} block="invite" onPress={() => void send(m)} onLongPress={() => void forget(m)} hint="Yours. Press and hold to remove." />)}
          {QUICK_BUZZES.map((m) => <Chip key={m} label={m} block="buzz" onPress={() => void send(m)} />)}
        </ScrollView>
        <View style={styles.compose}>
          <TextInput
            accessibilityLabel="Your own message" value={text} onChangeText={setText} maxLength={140} placeholder={`Say something to ${who}`} placeholderTextColor={c.muted}
            onSubmitEditing={() => void send(text)} returnKeyType="send"
            style={[styles.input, { backgroundColor: c.sunken, color: c.text }]}
          />
          {!!text.trim() && !myBuzzes.includes(text.trim()) && (
            <Pressable accessibilityRole="button" accessibilityLabel="Save as a quick buzz" onPress={() => { setMyBuzzes([text.trim(), ...myBuzzes].slice(0, 12)); setText(''); }} style={[styles.round, { backgroundColor: BLOCK.invite }]}>
              <Icon name="plus" color={BLOCK_INK} />
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Send buzz" disabled={!text.trim()} onPress={() => void send(text)} style={[styles.round, { backgroundColor: c.action, opacity: text.trim() ? 1 : 0.4 }]}>
            <Icon name="send" color={c.onAction} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  pick: { paddingHorizontal: 14, paddingBottom: 14, gap: 4 },
  person: { alignItems: 'center', width: 78, paddingVertical: 8, borderRadius: 18, gap: 3 },
  personOn: { backgroundColor: 'rgba(255,255,255,0.62)' },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  bubble: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10 },
  compose: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, alignItems: 'center' },
  input: { flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, fontFamily: font.regular, fontSize: 16 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
