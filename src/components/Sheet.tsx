import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useColors } from '@/lib/theme';

function createSheet(y: Animated.Value, onSettle: (open: boolean) => void) {
  let open = false;
  let travel = 0;

  async function settle(next: boolean) {
    open = next;
    onSettle(next);
    const toValue = next ? 0 : travel;
    if (await AccessibilityInfo.isReduceMotionEnabled()) y.setValue(toValue);
    else Animated.spring(y, { toValue, useNativeDriver: false, bounciness: 2, speed: 16 }).start();
  }

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_, g) => y.setValue(Math.min(travel, Math.max(0, (open ? 0 : travel) + g.dy))),
    onPanResponderRelease: (_, g) => {
      const flick = Math.abs(g.vy) > 0.3;
      const up = flick ? g.vy < 0 : g.dy < -travel * 0.3;
      const down = flick ? g.vy > 0 : g.dy > travel * 0.3;
      void settle(open ? !down : up);
    },
    onPanResponderTerminate: () => void settle(open),
  });

  return {
    handlers: pan.panHandlers,
    toggle: () => void settle(!open),
    setTravel(next: number) {
      travel = next;
      if (!open) y.setValue(next);
    },
  };
}

/** A panel over the map with two heights. Drag the handle or tap it. */
export function Sheet({ low, high, header, children }: { low: number; high: number; header: ReactNode; children: ReactNode }) {
  const c = useColors();
  const travel = Math.max(0, high - low);
  const [open, setOpen] = useState(false);
  const [y] = useState(() => new Animated.Value(travel));
  const [sheet] = useState(() => createSheet(y, setOpen));
  useEffect(() => sheet.setTravel(travel), [sheet, travel]);

  return (
    <Animated.View style={[styles.sheet, { height: high, backgroundColor: c.surface, transform: [{ translateY: y }] }]}>
      <View {...sheet.handlers}>
        <Pressable
          accessibilityRole="button" accessibilityLabel={open ? 'Show more of the map' : 'Show the whole list'}
          onPress={sheet.toggle} style={styles.handleArea}>
          <View style={[styles.handle, { backgroundColor: c.line }]} />
        </Pressable>
        {header}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: open ? 24 : travel + 24 }}>{children}</ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, boxShadow: '0 -4px 18px rgba(16, 23, 46, 0.14)' },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 12 },
  handle: { width: 40, height: 5, borderRadius: 3 },
});
