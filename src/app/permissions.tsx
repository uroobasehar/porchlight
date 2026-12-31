import { useState } from 'react';
import { Platform } from 'react-native';
import { Button, Page, Panel, Row, Txt } from '@/components/ui';
import { requestAccess } from '@/lib/location-task';
import { askForNotifications } from '@/lib/push';
import { useStore } from '@/lib/store';

/**
 * Google Play and the App Store both require this explanation before the phone's own question,
 * including the words "even when the app is closed". Keep it if you reword the page.
 */
export default function Permissions() {
  const finishSetup = useStore((s) => s.finishSetup);
  const [busy, setBusy] = useState(false);

  async function turnOn() {
    setBusy(true);
    await requestAccess().catch(() => {});
    await askForNotifications().catch(() => {});
    setBusy(false);
    await finishSetup();
  }

  return (
    <Page title="Let your circle see you">
      <Txt>
        Porchlight collects your location to show it to the circles you join, even when the app is closed or not in use. Only people in those circles see it.
      </Txt>
      <Panel>
        <Row title="You choose for each circle" subtitle="Share your exact spot, a rough area, or nothing." />
        <Row title="Only where you are now" subtitle="We keep your latest position, and a short summary of each drive. Never your route." />
        <Row title="Nobody is tracked in secret" subtitle="Everyone in a circle can see who else is in it." last />
      </Panel>
      <Txt muted>
        {Platform.OS === 'android'
          ? 'Your phone will ask twice. Choose “While using the app”, then “Allow all the time”.'
          : 'Your phone will ask twice. Choose “Allow While Using App”, then “Change to Always Allow”.'}
      </Txt>
      <Button label={busy ? 'Waiting for your phone' : 'Turn on location'} onPress={turnOn} disabled={busy} />
      <Button label="Not now" kind="quiet" onPress={() => useStore.setState({ phase: 'ready', access: 'denied' })} />
    </Page>
  );
}
