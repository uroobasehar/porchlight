import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { PlacePicker } from '@/components/LiveMap';
import { Button, Choice, Field, goBack, Page, Panel, Toggle, Txt } from '@/components/ui';
import { whereAmI } from '@/lib/location-task';
import { useCircle, useMe, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import type { PlaceDraft, PlaceIcon } from '@/lib/types';

const ICONS: { icon: PlaceIcon; label: string }[] = [
  { icon: 'home', label: 'Home' }, { icon: 'school', label: 'School' }, { icon: 'work', label: 'Work' },
  { icon: 'gym', label: 'Gym' }, { icon: 'shop', label: 'Shop' }, { icon: 'park', label: 'Park' }, { icon: 'pin', label: 'Other' },
];
const SIZES = [{ value: '100', label: '100 m' }, { value: '150', label: '150 m' }, { value: '300', label: '300 m' }, { value: '600', label: '600 m' }];

export default function EditPlace() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const circle = useCircle();
  const me = useMe();
  const demo = useStore((s) => s.demo);
  const { run, ask, say } = useStore.getState();
  const existing = circle?.places.find((p) => p.id === id);
  const [draft, setDraft] = useState<PlaceDraft>(() => existing ?? {
    name: '', icon: 'home', radiusM: 150, notifyArrive: true, notifyLeave: true,
    lat: me?.lat ?? circle?.places[0]?.lat ?? 51.5072, lng: me?.lng ?? circle?.places[0]?.lng ?? -0.1276,
  });
  const [busy, setBusy] = useState(false);
  const patch = (p: Partial<PlaceDraft>) => setDraft((d) => ({ ...d, ...p }));
  if (!circle || !me) return null;
  const mayEdit = !existing || me.role !== 'member' || existing.createdBy === me.userId;

  async function useMySpot() {
    const spot = demo && me?.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : await whereAmI();
    if (spot) patch(spot);
    else say('Your phone couldn’t find where you are. Drag the map instead.', true);
  }

  async function save() {
    setBusy(true);
    const name = draft.name.trim();
    const res = await run((b) => b.savePlace(circle!.id, { ...draft, name }), existing ? `Saved ${name}` : `Added ${name}`);
    setBusy(false);
    if (res.ok) goBack();
  }

  async function remove() {
    if (!existing) return;
    const yes = await ask({ title: `Delete ${existing.name}?`, body: 'It goes away for everyone in the circle, along with its alerts.', action: 'Delete place', danger: true });
    if (yes && (await run((b) => b.deletePlace(existing.id), `Deleted ${existing.name}`)).ok) goBack();
  }

  return (
    <Page title={existing ? existing.name : 'Add a place'} close="close">
      <View style={{ height: 280, borderRadius: 20, overflow: 'hidden', backgroundColor: c.sunken }}>
        <PlacePicker value={{ lat: draft.lat, lng: draft.lng }} radiusM={draft.radiusM} onChange={mayEdit ? patch : () => {}} />
      </View>
      {!mayEdit && <Txt muted>Only the person who added this place or a circle admin can change it.</Txt>}
      {mayEdit && (
        <>
          <View style={{ gap: 8 }}>
            <Txt kind="small" muted>Drag the map until the dot is on the right spot.</Txt>
            <Button label="Use where I am now" icon="locate" kind="quiet" onPress={useMySpot} />
          </View>
          <Field label="Name" value={draft.name} onChangeText={(name) => patch({ name })} placeholder="Home, School, Grandma’s" maxLength={40} />
          <View accessibilityRole="radiogroup" accessibilityLabel="Icon" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {ICONS.map((o) => (
              <Pressable
                key={o.icon} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: o.icon === draft.icon }}
                onPress={() => patch({ icon: o.icon })}
                style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: o.icon === draft.icon ? c.soft : 'transparent', borderWidth: 1, borderColor: o.icon === draft.icon ? c.action : c.line }}>
                <Icon name={o.icon} size={20} color={o.icon === draft.icon ? c.action : c.muted} />
              </Pressable>
            ))}
          </View>
          <View style={{ gap: 8 }}>
            <Txt kind="small" muted>How big is it, from the middle to the edge?</Txt>
            <Choice label="Size" options={SIZES} value={String(draft.radiusM)} onChange={(v) => patch({ radiusM: Number(v) })} />
          </View>
          <Panel title="Alert the circle when someone">
            <Toggle title="Arrives" value={draft.notifyArrive} onChange={(notifyArrive) => patch({ notifyArrive })} />
            <Toggle title="Leaves" value={draft.notifyLeave} onChange={(notifyLeave) => patch({ notifyLeave })} last />
          </Panel>
          <Button label={busy ? 'Saving' : 'Save place'} onPress={save} disabled={busy || !draft.name.trim()} />
          {existing && <Button label="Delete place" kind="danger" icon="trash" onPress={remove} />}
        </>
      )}
    </Page>
  );
}
