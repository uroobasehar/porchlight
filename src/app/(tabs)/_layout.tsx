import { Tabs } from 'expo-router';
import { useMemo } from 'react';
import { Icon, type IconName } from '@/components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { BLOCK, BLOCK_INK, font, useColors } from '@/lib/theme';

export default function TabLayout() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { events, me } = useStore((s) => s.data);
  const circleId = useStore((s) => s.circleId);
  const seen = useStore((s) => (s.circleId ? s.buzzSeen[s.circleId] : undefined));
  const unread = useMemo(
    () => events.filter((e) => e.circleId === circleId && (e.kind === 'buzz' || e.kind === 'ask') && e.actorId !== me?.id && Date.parse(e.createdAt) > Date.parse(seen ?? '2020-01-01')).length,
    [events, circleId, seen, me?.id],
  );
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={String(color)} size={23} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.action,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16 },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 60 + inset.bottom, paddingTop: 5 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index" options={tab('Map', 'map')} />
      <Tabs.Screen
        name="buzz"
        options={{ ...tab('Buzz', 'buzz'), tabBarBadge: unread ? Math.min(unread, 99) : undefined, tabBarBadgeStyle: { backgroundColor: BLOCK.buzz, color: BLOCK_INK, fontFamily: font.bold } }}
      />
      <Tabs.Screen name="activity" options={tab('Activity', 'activity')} />
      <Tabs.Screen name="places" options={tab('Places', 'pin')} />
      <Tabs.Screen name="circle" options={tab('Circle', 'people')} />
    </Tabs>
  );
}
