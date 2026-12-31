import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, Field, goBack, Page, Panel, Row, Txt } from '@/components/ui';
import { DayField, TimeField } from '@/components/When';
import { KINDS } from '@/lib/plans';
import { useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { clock, fromMe, momentOf, myZone, today, wall } from '@/lib/time';
import type { ItemKind } from '@/lib/types';
import { findCities, zoneAt } from '@/lib/where';

type End = { name: string; tz: string };

/** A city by name. Picking a suggestion also sets the time zone for that end of the trip. */
function CityField({ label, value, onChange, fallback }: { label: string; value: End; onChange: (v: End) => void; fallback: string }) {
  const [open, setOpen] = useState(false);
  const hits = open ? findCities(value.name) : [];
  return (
    <View>
      <Field
        label={label} value={value.name} maxLength={60} placeholder="City" autoCorrect={false} autoCapitalize="words"
        onChangeText={(name) => {
          setOpen(true);
          const exact = findCities(name, 1)[0];
          onChange({ name, tz: exact && exact.name.toLowerCase() === name.trim().toLowerCase() ? zoneAt(exact) : fallback });
        }}
      />
      {hits.length > 0 && (
        <Panel>
          {hits.map((h, i) => (
            <Row key={`${h.lat},${h.lng}`} title={h.name} subtitle={h.country} right={<View />} last={i === hits.length - 1} onPress={() => { onChange({ name: h.name, tz: zoneAt(h) }); setOpen(false); }} />
          ))}
        </Panel>
      )}
    </View>
  );
}

/** Adds a flight, a hotel or anything else to a trip. */
export default function EditItem() {
  const c = useColors();
  const { plan: planId, id } = useLocalSearchParams<{ plan: string; id?: string }>();
  const me = useMe();
  const now = useNow();
  const plan = useStore((s) => s.data.circles.flatMap((x) => x.plans).find((p) => p.id === planId));
  const { run, ask } = useStore.getState();
  const old = plan?.items.find((i) => i.id === id);
  const here = myZone();
  // A new item starts where the last one ended.
  const last = plan?.items.at(-1);
  const begin = old ? wall(old.startsAt, old.startsTz) : null;
  const end = old?.endsAt ? wall(old.endsAt, old.endsTz ?? old.startsTz) : null;
  const after = last && last.kind !== 'stay' ? wall(last.endsAt ?? last.startsAt, last.endsTz ?? last.startsTz).date : plan?.startsOn;
  const firstDay = after && after > today() ? after : today();

  const [kind, setKind] = useState<ItemKind>(old?.kind ?? 'flight');
  const [title, setTitle] = useState(old?.title ?? '');
  const [from, setFrom] = useState<End>({ name: old?.from ?? last?.to ?? '', tz: old?.startsTz ?? last?.endsTz ?? here });
  const [to, setTo] = useState<End>({ name: old?.to ?? '', tz: old?.endsTz ?? old?.startsTz ?? last?.endsTz ?? here });
  const [day, setDay] = useState(begin?.date ?? firstDay);
  const [time, setTime] = useState<string | null>(begin?.time ?? null);
  const [endDay, setEndDay] = useState(end?.date ?? begin?.date ?? firstDay);
  const [endTime, setEndTime] = useState<string | null>(end?.time ?? null);
  const [note, setNote] = useState(old?.note ?? '');
  const [busy, setBusy] = useState(false);
  if (!plan || !me) return null;

  const k = KINDS[kind];
  const startTz = k.moves ? from.tz : to.tz;
  const startsAt = time ? momentOf(day, time, startTz) : null;
  const endsAt = endTime ? momentOf(endDay, endTime, to.tz) : null;
  const backwards = !!startsAt && !!endsAt && endsAt < startsAt;
  const zoneNote = (tz: string) => { const gap = fromMe(tz, now); return gap ? `Local time there, ${gap}. It’s ${clock(now, tz)} there now.` : null; };

  async function save() {
    if (!startsAt) return;
    setBusy(true);
    const name = title.trim() || k.label;
    const res = await run((b) => b.saveItem(plan!.id, {
      id: old?.id, kind, title: name, from: k.moves ? from.name.trim() || null : null, to: to.name.trim() || null,
      startsAt, startsTz: startTz, endsAt, endsTz: endsAt ? to.tz : null, note: note.trim() || null,
    }), old ? 'Saved' : `Added ${name}`);
    setBusy(false);
    if (res.ok) goBack();
  }
  async function remove() {
    const yes = await ask({ title: `Delete ${old!.title}?`, body: 'It comes off the plan for everyone.', action: 'Delete', danger: true });
    if (yes && (await run((b) => b.deleteItem(old!.id), 'Deleted')).ok) goBack();
  }

  return (
    <Page
      title={old ? 'Change the plan' : 'Add to the plan'} close="close"
      footer={<Button label={busy ? 'Saving' : 'Save'} onPress={() => void save()} disabled={busy || !startsAt || backwards} />}>
      <Choice label="Kind" value={kind} onChange={setKind} options={(Object.keys(KINDS) as ItemKind[]).map((v) => ({ value: v, label: KINDS[v].label, icon: v }))} />
      <Field label={k.title} value={title} onChangeText={setTitle} maxLength={80} placeholder={k.example} autoCapitalize={kind === 'flight' ? 'characters' : 'sentences'} />
      {k.moves && <CityField label="From" value={from} onChange={setFrom} fallback={here} />}
      <CityField label={k.moves ? 'To' : 'City'} value={to} onChange={setTo} fallback={k.moves ? from.tz : here} />

      <View style={{ gap: 14 }}>
        <Txt kind="heading">{k.starts}</Txt>
        <DayField label="Day" spoken={`${k.starts}, day`} value={day} onChange={(d) => { setDay(d); if (endDay < d) setEndDay(d); }} />
        <TimeField label="Time" spoken={`${k.starts} at`} value={time} onChange={setTime} />
        {zoneNote(startTz) && <Txt kind="small" muted>{zoneNote(startTz)}</Txt>}
      </View>

      <View style={{ gap: 14 }}>
        <Txt kind="heading">{k.ends}</Txt>
        <DayField label="Day" spoken={`${k.ends}, day`} value={endDay} min={day} onChange={setEndDay} />
        <TimeField label="Time, if you know it" spoken={`${k.ends} at`} value={endTime} onChange={setEndTime} />
        {zoneNote(to.tz) && <Txt kind="small" muted>{zoneNote(to.tz)}</Txt>}
        {backwards && <Txt kind="small" color={c.alarmText}>This is before it starts. Check the day and time.</Txt>}
        {kind === 'flight' && <Txt kind="small" muted>With a landing time, your circle sees “In the air” while your phone is off.</Txt>}
      </View>

      <Field label="Note" value={note} onChangeText={setNote} maxLength={500} placeholder="Seat, gate, booking name" multiline style={{ minHeight: 84 }} hint="Everyone in the circle can read this, so leave out booking codes." />
      {old && <Button label="Delete from the plan" kind="danger" onPress={() => void remove()} />}
    </Page>
  );
}
