import { FamiljenGrotesk_400Regular } from '@expo-google-fonts/familjen-grotesk/400Regular';
import { FamiljenGrotesk_500Medium } from '@expo-google-fonts/familjen-grotesk/500Medium';
import { FamiljenGrotesk_600SemiBold } from '@expo-google-fonts/familjen-grotesk/600SemiBold';
import { FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Overlays } from '@/components/Overlays';
import { startSharing } from '@/lib/location-task';
import { onNotificationTap } from '@/lib/push';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const c = useColors();
  const phase = useStore((s) => s.phase);
  const demo = useStore((s) => s.demo);
  const pendingCode = useStore((s) => s.pendingCode);
  const [fontsReady, fontError] = useFonts({
    FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold,
  });
  const loaded = (fontsReady || !!fontError) && phase !== 'loading';

  useEffect(() => { useStore.getState().boot(); }, []);
  useEffect(() => { if (loaded) void SplashScreen.hideAsync(); }, [loaded]);

  useEffect(() => {
    if (phase !== 'ready' || !loaded) return;
    if (pendingCode) router.push({ pathname: '/circle/join', params: { code: pendingCode } });
  }, [phase, loaded, pendingCode]);

  useEffect(() => {
    if (phase !== 'ready' || demo) return;
    // Someone may have changed the location permission in the phone's settings.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') startSharing().then((access) => useStore.setState({ access })).catch(() => {});
    });
    const stopTaps = onNotificationTap((circleId, userId) => {
      useStore.getState().selectCircle(circleId);
      router.push({ pathname: '/member/[id]', params: { id: userId } });
    });
    return () => { sub.remove(); stopTaps(); };
  }, [phase, demo]);

  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={phase === 'ready'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="member/[id]" />
          <Stack.Screen name="sharing" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="circle/switch" options={{ presentation: 'modal' }} />
          <Stack.Screen name="circle/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="circle/join" options={{ presentation: 'modal' }} />
          <Stack.Screen name="circle/person" options={{ presentation: 'modal' }} />
          <Stack.Screen name="circle/invite" options={{ presentation: 'modal' }} />
          <Stack.Screen name="place/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
          <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal' }} />
        </Stack.Protected>
        <Stack.Protected guard={phase === 'signedOut'}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={phase === 'needsProfile'}>
          <Stack.Screen name="setup" />
        </Stack.Protected>
        <Stack.Protected guard={phase === 'needsLocation'}>
          <Stack.Screen name="permissions" />
        </Stack.Protected>
        <Stack.Screen name="join/[code]" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <Overlays />
    </SafeAreaProvider>
  );
}
