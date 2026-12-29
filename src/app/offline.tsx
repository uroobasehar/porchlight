import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Street } from '@/components/Street';
import { Button, Page, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Offline() {
  const inset = useSafeAreaInsets();
  const { retry, signOut } = useStore.getState();
  const [busy, setBusy] = useState(false);
  return (
    <Page
      title="The street’s gone dark"
      hero={<Street height={280 + inset.top} people={['spruce', 'cranberry', 'delft', 'plum'].map((color) => ({ id: color, name: ' ', color, sign: '💤', light: 'off' }))} />}>
      <Txt>The app can’t reach the server. Check your internet connection, then try again. You’re still signed in.</Txt>
      <Button label={busy ? 'Trying' : 'Try again'} disabled={busy} onPress={async () => { setBusy(true); await retry(); setBusy(false); }} />
      <Button label="Sign out" kind="quiet" onPress={() => void signOut()} />
    </Page>
  );
}
