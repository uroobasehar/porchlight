import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { Button, Txt } from './ui';

/** The short message after an action, and the "are you sure?" question. */
export function Overlays() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const toast = useStore((s) => s.toast);
  const question = useStore((s) => s.question);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), toast.bad ? 5000 : 2800);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {toast && (
        <View pointerEvents="none" style={[styles.toastWrap, { bottom: inset.bottom + 76 }]}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { backgroundColor: toast.bad ? c.alarm : c.action }]}>
            <Txt kind="small" color={toast.bad ? c.onAlarm : c.onAction}>{toast.text}</Txt>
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
  toastWrap: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 10 },
  toast: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 11, maxWidth: 440 },
  scrim: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 12 },
  dialog: { borderRadius: 20, padding: 20, gap: 6, width: '100%', maxWidth: 480, alignSelf: 'center' },
});
