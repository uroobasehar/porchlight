import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SignPicker } from '@/components/SignPicker';
import { Button, Choice, Field, goBack, Page, Txt } from '@/components/ui';
import { formatSpeed, miles } from '@/lib/geo';
import { useStore } from '@/lib/store';
import { CIRCLE_SIGNS } from '@/lib/theme';

const IDEAS = [['Family', '🏡'], ['Close friends', '❤️'], ['Travel crew', '✈️'], ['Road trip', '🚗']] as const;
/** In km/h. Round numbers where people use miles, too. */
const LIMITS = miles ? [80, 97, 113, 129] : [80, 100, 110, 120, 130];

/** Makes a circle, or changes one when opened with `edit`. */
export default function NewCircle() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const old = useStore((s) => s.data.circles.find((x) => x.id === edit));
  const { run, selectCircle } = useStore.getState();
  const [name, setName] = useState(old?.name ?? '');
  const [emoji, setEmoji] = useState(old?.emoji ?? '🏡');
  const [limit, setLimit] = useState<number | null>(old?.speedAlertKmh ?? null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const wanted = name.trim();
    if (old) {
      const res = await run((b) => b.updateCircle(old.id, { name: wanted, emoji, speedAlertKmh: limit }), 'Saved');
      setBusy(false);
      if (res.ok) goBack();
      return;
    }
    const res = await run((b) => b.createCircle(wanted, emoji), `Created ${wanted}`);
    setBusy(false);
    if (res.ok) {
      selectCircle(res.value);
      router.replace('/circle/invite');
    }
  }

  return (
    <Page title={old ? 'Circle settings' : 'New circle'} close="close">
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} placeholder="Family" onSubmitEditing={() => name.trim() && void save()} />
      {!old && (
        <View style={{ gap: 8 }}>
          <Txt kind="small" muted>Or start with one of these</Txt>
          <Choice
            label="Name ideas" options={IDEAS.map(([v]) => ({ value: v, label: v }))} value={IDEAS.find(([v]) => v === name)?.[0] ?? null}
            onChange={(v) => { setName(v); setEmoji(IDEAS.find(([x]) => x === v)![1]); }}
          />
        </View>
      )}
      <SignPicker label="Picture" options={CIRCLE_SIGNS} value={emoji} onChange={(v) => v && setEmoji(v)} />
      {old && (
        <View style={{ gap: 8 }}>
          <Txt kind="heading">Speed alerts</Txt>
          <Txt muted>Tell everyone when someone in this circle drives faster than this. Once for each drive.</Txt>
          <Choice
            label="Speed limit" value={limit ? String(limit) : 'off'} onChange={(v) => setLimit(v === 'off' ? null : Number(v))}
            options={[{ value: 'off', label: 'Off' }, ...LIMITS.map((v) => ({ value: String(v), label: formatSpeed(v / 3.6) }))]}
          />
        </View>
      )}
      {!old && <Txt muted>You can be in up to 20 circles, and share differently with each one. For example, your exact spot with family and a rough area with friends.</Txt>}
      <Button label={old ? 'Save' : 'Create circle'} onPress={save} disabled={busy || !name.trim()} />
    </Page>
  );
}
