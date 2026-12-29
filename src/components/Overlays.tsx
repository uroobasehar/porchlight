import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Keyboard, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alertText } from '@/lib/alerts';
import { REPLIES } from '@/lib/buzzes';
import { useStore } from '@/lib/store';
import { BLOCK, BLOCK_INK, font, useColors } from '@/lib/theme';
import type { CircleEvent } from '@/lib/types';
import { Door } from './Door';
import { Button, IconButton, Txt } from './ui';

/** A buzz, SOS or check-in request that arrived while the app is open. */
function Incoming({ e }: { e: CircleEvent }) {
  const c = useColors();
  const circle = useStore((s) => s.data.circles.find((x) => x.id === e.circleId));
  const { run, selectCircle } = useStore.getState();
  const [slide] = useState(() => new Animated.Value(-160));
  const close = () => useStore.setState((s) => (s.incoming?.id === e.id ? { incoming: null } : {}));

  useEffect(() => {
    Animated.spring(slide, { toValue: 0, useNativeDriver: false, bounciness: 9, speed: 14 }).start();
    if (e.kind === 'sos' || worry) return; // These stay until someone deals with it.
    const t = setTimeout(close, 9000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once for each event
  }, []);

  const from = circle?.members.find((m) => m.userId === e.actorId);
  const sos = e.kind === 'sos';
  const ink = sos ? '#FFFFFF' : BLOCK_INK;
  const worry = ['late', 'stopped', 'quiet'].includes(e.kind);
  const fill = sos ? c.alarm : worry ? BLOCK.invite : e.kind === 'buzz' || e.kind === 'ask' ? BLOCK.buzz : BLOCK.heading;
  const { title, body } = e.kind === 'ask' ? { title: `${e.actorName} asks`, body: 'Can you check in?' } : alertText(e, circle?.name ?? 'your circle');
  const open = () => {
    close();
    selectCircle(e.circleId);
    if (e.kind !== 'buzz' && e.kind !== 'ask' && e.actorId) router.push({ pathname: '/member/[id]', params: { id: e.actorId } });
    else router.push(e.kind === 'ask' ? '/check-in' : '/buzz');
  };
  const reply = (text: string) => { close(); void run((b) => b.sendBuzz(e.circleId, text, e.targetId ? e.actorId : null), 'Sent'); };

  return (
    <Animated.View accessibilityLiveRegion="assertive" style={[styles.incoming, { backgroundColor: fill, transform: [{ translateY: slide }] }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${body}. Open`} onPress={open} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Door name={e.actorName} color={from?.color ?? 'spruce'} sign={from?.sign} light={sos ? 'sos' : undefined} size={36} pop />
          <View style={{ flex: 1 }}>
            <Txt kind="small" color={ink} style={{ fontFamily: font.semibold }}>{title}</Txt>
            <Txt kind="heading" color={ink} accessibilityRole="text" numberOfLines={2}>{body}</Txt>
          </View>
        </Pressable>
        <View style={styles.x}><IconButton icon="close" label="Dismiss" color={BLOCK_INK} onPress={close} /></View>
      </View>
      {e.kind === 'buzz' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          {REPLIES.map((r) => (
            <Pressable key={r} accessibilityRole="button" accessibilityLabel={`Reply ${r}`} onPress={() => reply(r)} style={({ pressed }) => [styles.reply, { opacity: pressed ? 0.6 : 1 }]}>
              <Txt kind="small" color={BLOCK_INK} style={{ fontFamily: font.bold }}>{r}</Txt>
            </Pressable>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

/** Things that sit on top of every page: incoming buzzes, short messages, and "are you sure?". */
export function Overlays() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const toast = useStore((s) => s.toast);
  const question = useStore((s) => s.question);
  const incoming = useStore((s) => (s.phase === 'ready' ? s.incoming : null));

  // Messages sit above the keyboard, not behind it.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height)),
      Keyboard.addListener('keyboardDidHide', () => setKeyboard(0)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), toast.bad ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {incoming && <View pointerEvents="box-none" style={[styles.top, { top: inset.top + 8 }]}><Incoming key={incoming.id} e={incoming} /></View>}
      {toast && (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: inset.bottom + (keyboard ? keyboard + 70 : 78) }]}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { backgroundColor: toast.bad ? c.alarm : c.text }]}>
            <Txt kind="small" color={toast.bad ? c.onAlarm : c.surface} style={{ fontFamily: font.semibold }}>{toast.text}</Txt>
          </View>
        </View>
      )}
      <Modal visible={!!question} transparent animationType="fade" onRequestClose={() => question?.answer(false)}>
        <View style={[styles.scrim, { backgroundColor: c.scrim, paddingBottom: inset.bottom + 16 }]}>
          <Pressable accessibilityLabel="Cancel" style={StyleSheet.absoluteFill} onPress={() => question?.answer(false)} />
          {question && (
            <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: c.surface }]}>
              <Txt kind="heading">{question.title}</Txt>
              <Txt muted>{question.body}</Txt>
              <View style={{ gap: 8, marginTop: 10 }}>
                <Button label={question.action} kind={question.danger ? 'alarm' : 'primary'} onPress={() => question.answer(true)} />
                <Button label="Cancel" kind="quiet" onPress={() => question.answer(false)} />
              </View>
            </View>
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 10, right: 10, zIndex: 20, alignItems: 'center' },
  incoming: { width: '100%', maxWidth: 480, borderRadius: 26, padding: 12, gap: 10, boxShadow: '0 8px 28px rgba(16, 20, 60, 0.35)' },
  x: { backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 22 },
  reply: { backgroundColor: '#FFFFFF', borderRadius: 18, minHeight: 36, paddingHorizontal: 13, justifyContent: 'center' },
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 10 },
  toast: { borderRadius: 24, paddingHorizontal: 20, paddingVertical: 12, maxWidth: 440 },
  scrim: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12 },
  dialog: { borderRadius: 28, padding: 22, gap: 6, width: '100%', maxWidth: 480, alignSelf: 'center' },
});
