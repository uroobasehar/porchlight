import { Tabs } from 'expo-router';
import { useMemo } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/Icon';
import { useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';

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
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11.5, lineHeight: 15 },
        tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line, height: 58 + inset.bottom, paddingTop: 5, elevation: 0 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index" options={tab('Map', 'map')} />
      <Tabs.Screen name="trips" options={tab('Trips', 'trips')} />
      <Tabs.Screen
        name="buzz"
        options={{ ...tab('Buzz', 'buzz'), tabBarBadge: unread ? Math.min(unread, 99) : undefined, tabBarBadgeStyle: { backgroundColor: c.action, color: c.onAction, fontFamily: font.semibold, fontSize: 11 } }}
      />
      <Tabs.Screen name="circle" options={tab('Circle', 'people')} />
    </Tabs>
  );
}
