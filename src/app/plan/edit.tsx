import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Icon } from '@/components/Icon';
import { Button, Field, goBack, Page, Txt } from '@/components/ui';
import { DayField } from '@/components/When';
import { useCircle, useMe, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { addDays, today } from '@/lib/time';

/** Plans a trip, or changes one when opened with `id`. */
export default function EditPlan() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const current = useCircle();
  const me = useMe();
  const owner = useStore((s) => s.data.circles.find((x) => x.plans.some((p) => p.id === id)));
  const { run } = useStore.getState();
  const circle = owner ?? current;
  const old = circle?.plans.find((p) => p.id === id);
  const [title, setTitle] = useState(old?.title ?? '');
  const [from, setFrom] = useState(old?.startsOn ?? addDays(today(), 7));
  const [to, setTo] = useState(old?.endsOn ?? addDays(today(), 10));
  const [people, setPeople] = useState<string[]>(old?.people ?? (me ? [me.userId] : []));
  const [busy, setBusy] = useState(false);
  if (!circle || !me) return null;

  async function save() {
    setBusy(true);
    const name = title.trim();
    const res = await run((b) => b.savePlan(circle!.id, { id: old?.id, title: name, startsOn: from, endsOn: to, people }), old ? 'Saved' : `${circle!.name} can see your trip`);
    setBusy(false);
    if (!res.ok) return;
    if (old) goBack();
    else router.replace({ pathname: '/plan/[id]', params: { id: res.value } });
  }

  return (
    <Page title={old ? 'Change the trip' : 'Where to next?'} close="close">
      <Field label="Destination, or a name for the trip" value={title} onChangeText={setTitle} maxLength={60} placeholder="Istanbul" hint="If it’s a city, you’ll see its time and weather." autoFocus={!old} />
      <DayField label="First day" value={from} onChange={(d) => { setFrom(d); if (to < d) setTo(d); }} />
      <DayField label="Last day" value={to} min={from} onChange={setTo} />
      <View style={{ gap: 10 }}>
        <Txt kind="small" muted>Who’s going</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {circle.members.map((m) => {
            const on = people.includes(m.userId);
            return (
              <Pressable
                key={m.userId} accessibilityRole="checkbox" accessibilityLabel={m.name} accessibilityState={{ checked: on }}
                onPress={() => setPeople((p) => (on ? p.filter((x) => x !== m.userId) : [...p, m.userId]))}
                style={{ alignItems: 'center', gap: 5, width: 74, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: on ? c.action : c.line, backgroundColor: on ? c.soft : 'transparent' }}>
                <Arch name={m.name} color={m.color} sign={m.sign} size={32} />
                <Txt kind="tiny" numberOfLines={1}>{m.name}</Txt>
                {on && <View style={{ position: 'absolute', top: 6, right: 6 }}><Icon name="check" size={14} color={c.action} /></View>}
              </Pressable>
            );
          })}
        </View>
        <Txt kind="small" muted>Everyone in {circle.name} can see the trip. People on it can change it.</Txt>
      </View>
      <Button label={busy ? 'Saving' : old ? 'Save' : 'Plan this trip'} onPress={() => void save()} disabled={busy || !title.trim()} />
    </Page>
  );
}
