import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, useColors } from '@/lib/theme';

export default function TabLayout() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={String(color)} size={23} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 60 + inset.bottom, paddingTop: 5 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index" options={tab('Map', 'map')} />
      <Tabs.Screen name="activity" options={tab('Activity', 'activity')} />
      <Tabs.Screen name="places" options={tab('Places', 'pin')} />
      <Tabs.Screen name="circle" options={tab('Circle', 'people')} />
    </Tabs>
  );
}
