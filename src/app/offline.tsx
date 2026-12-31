import { useState } from 'react';
import { Arcade } from '@/components/Sky';
import { Button, Page } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Offline() {
  const { retry, signOut } = useStore.getState();
  const [busy, setBusy] = useState(false);
  return (
    <Page
      title="No connection" lead="Porchlight can’t reach the server. Check your internet, then try again. You’re still signed in."
      hero={<Arcade width={78} panes={[0, 1, 2, 3].map((n) => ({ id: String(n), title: ' ', hour: 22 + n / 2, light: 'off' }))} />}>
      <Button label={busy ? 'Trying' : 'Try again'} disabled={busy} onPress={async () => { setBusy(true); await retry(); setBusy(false); }} />
      <Button label="Sign out" kind="danger" onPress={() => void signOut()} style={{ marginTop: -16 }} />
    </Page>
  );
}
