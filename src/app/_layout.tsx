import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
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
import { useColors, useLook } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const c = useColors();
  const phase = useStore((s) => s.phase);
  const demo = useStore((s) => s.demo);
  const pendingCode = useStore((s) => s.pendingCode);
  const [fontsReady, fontError] = useFonts({ InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold });
  const lookReady = useLook((s) => s.ready);
  const offline = useStore((s) => !!s.offlineSince);
  const loaded = (fontsReady || !!fontError) && lookReady && phase !== 'loading';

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
      else if (kind === 'planned') router.push('/trips');
      else if (kind === 'meet' || kind === 'meet_there') router.push('/');
      else router.push({ pathname: '/member/[id]', params: { id: userId } });
    });
    return () => { sub.remove(); stopTaps(); };
  }, [phase, demo]);

  // Out of signal: keep trying quietly, so the app catches up by itself.
  useEffect(() => {
    if (!offline) return;
    const t = setInterval(() => { if (AppState.currentState === 'active') void useStore.getState().refresh(); }, 20_000);
    return () => clearInterval(t);
  }, [offline]);

  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={phase === 'ready'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="member/[id]" />
          <Stack.Screen name="activity" />
          <Stack.Screen name="places" />
          <Stack.Screen name="sharing" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="look" />
          <Stack.Screen name="safety" />
          <Stack.Screen name="stay-live" />
          <Stack.Screen name="plan/[id]" />
          <Stack.Screen name="plan/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plan/item" options={{ presentation: 'modal' }} />
          <Stack.Screen name="meet/[id]" />
          <Stack.Screen name="meet/new" options={{ presentation: 'modal' }} />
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
