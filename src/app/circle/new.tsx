import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, Field, goBack, Page, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';

const IDEAS = ['Family', 'Housemates', 'Road trip', 'Close friends'];

/** Makes a circle, or renames one when opened with `rename`. */
export default function NewCircle() {
  const { rename } = useLocalSearchParams<{ rename?: string }>();
  const old = useStore((s) => s.data.circles.find((x) => x.id === rename)?.name);
  const { run, selectCircle } = useStore.getState();
  const [name, setName] = useState(old ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const wanted = name.trim();
    if (rename) {
      const res = await run((b) => b.renameCircle(rename, wanted), `Renamed to ${wanted}`);
      setBusy(false);
      if (res.ok) goBack();
      return;
    }
    const res = await run((b) => b.createCircle(wanted), `Created ${wanted}`);
    setBusy(false);
    if (res.ok) {
      selectCircle(res.value);
      router.replace('/circle/invite');
    }
  }

  return (
    <Page title={rename ? 'Rename circle' : 'Create a circle'} close="close">
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} placeholder="Family" autoFocus onSubmitEditing={() => name.trim() && void save()} />
      {!rename && (
        <View style={{ gap: 8 }}>
          <Txt kind="small" muted>Or start with one of these</Txt>
          <Choice label="Name ideas" options={IDEAS.map((v) => ({ value: v, label: v }))} value={name} onChange={setName} />
        </View>
      )}
      {!rename && <Txt muted>You’ll be the owner. You can share differently with each circle, for example your exact spot with family and a rough area with friends.</Txt>}
      <Button label={rename ? 'Save name' : 'Create circle'} onPress={save} disabled={busy || !name.trim()} />
    </Page>
  );
}
