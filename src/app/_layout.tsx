import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_900Black } from '@expo-google-fonts/gabarito/900Black';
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
    Gabarito_400Regular, Gabarito_500Medium, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_900Black,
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
      if (state !== 'active') return;
      startSharing().then((access) => useStore.setState({ access })).catch(() => {});
      void useStore.getState().refresh();
    });
    const stopTaps = onNotificationTap((circleId, userId, kind) => {
      useStore.getState().selectCircle(circleId);
      if (kind === 'buzz') router.push('/buzz');
      else if (kind === 'ask') router.push('/check-in');
      else router.push({ pathname: '/member/[id]', params: { id: userId } });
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
          <Stack.Screen name="trip" options={{ presentation: 'modal' }} />
          <Stack.Screen name="checkpoint" options={{ presentation: 'modal' }} />
          <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
          <Stack.Screen name="sos" options={{ presentation: 'fullScreenModal' }} />
        </Stack.Protected>
        <Stack.Protected guard={phase === 'offline'}>
          <Stack.Screen name="offline" />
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
