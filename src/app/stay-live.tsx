import * as Linking from 'expo-linking';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Badge, Button, Page, Panel, Row, Txt } from '@/components/ui';
import { checkHealth, requestAccess, startSharing, type Health } from '@/lib/location-task';
import { askForNotifications } from '@/lib/push';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

/** Everything in the phone's settings that can quietly stop someone's light, with a way to fix each. */
export default function StayLive() {
  const c = useColors();
  const demo = useStore((s) => s.demo);
  const [health, setHealth] = useState<Health | null>(null);
  const check = useCallback(() => { checkHealth().then(setHealth).catch(() => {}); }, []);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => sub.remove();
  }, [check]);

  const settings = () => void Linking.openSettings();
  async function fixLocation() {
    const access = await requestAccess().catch(() => null);
    if (access) useStore.setState({ access });
    if (access !== 'always') settings();
    else void startSharing().catch(() => {});
    check();
  }
  async function fixAlerts() {
    if (!(await askForNotifications().catch(() => false))) settings();
    check();
  }
  const fixBattery = () => { Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS').catch(settings); };

  const lines: { key: string; ok: boolean; title: string; good: string; bad: string; fix: () => void }[] = health ? [
    { key: 'location', ok: health.location === 'always', title: 'Location, all the time', good: 'Your circle sees you even when the app is closed.', bad: health.location === 'open' ? 'You’re only seen while the app is open. Choose “Allow all the time”.' : 'Location is off, so nobody can see you.', fix: () => void fixLocation() },
    { key: 'alerts', ok: health.alerts, title: 'Notifications', good: 'You’ll hear buzzes, arrivals and SOS alerts.', bad: 'You won’t hear anything while the app is closed.', fix: () => void fixAlerts() },
    ...(Platform.OS === 'android' ? [{ key: 'battery', ok: health.battery, title: 'No battery limits', good: 'Your phone lets Porchlight keep running.', bad: 'Your phone may put Porchlight to sleep. Find it in the list and choose “Don’t optimise”.', fix: fixBattery }] : []),
  ] : [];
  const all = lines.length > 0 && lines.every((l) => l.ok);

  return (
    <Page title="Stay live" close="back" lead={all ? 'Everything’s set. Your circle can see you at any time.' : 'Phones like to put apps to sleep. These settings keep you visible to your circle, wherever you are.'}>
      {demo || Platform.OS === 'web' ? (
        <Txt muted>In the demo there’s nothing to set up. In the app, this page checks your phone’s location, notification and battery settings, and takes you to the right place to fix them.</Txt>
      ) : (
        <Panel>
          {lines.map((l, i) => (
            <Row
              key={l.key} left={<Badge icon={l.ok ? 'check' : 'warning'} alarm={!l.ok} />} title={l.title} subtitle={l.ok ? l.good : l.bad} last={i === lines.length - 1}
              right={l.ok ? <View /> : <Icon name="next" size={18} color={c.muted} />} onPress={l.ok ? undefined : l.fix}
            />
          ))}
        </Panel>
      )}
      {Platform.OS === 'android' && !demo && (
        <Txt kind="small" muted>On Xiaomi, Oppo, Vivo, Huawei and some Samsung phones there’s one more switch: open the phone’s settings for Porchlight, and turn on “Autostart” or set battery to “Unrestricted”.</Txt>
      )}
      {!demo && Platform.OS !== 'web' && <Button label="Open Porchlight in phone settings" kind="quiet" onPress={settings} />}
    </Page>
  );
}
