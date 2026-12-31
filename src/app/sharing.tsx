import { View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Button, Choice, Page, Panel, Row, Txt } from '@/components/ui';
import { clock, describe, isPaused } from '@/lib/describe';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';

export default function Sharing() {
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const watches = useStore((s) => s.data.watches);
  const run = useStore((s) => s.run);
  if (!circle || !me) return null;

  const paused = isPaused(me, now);
  const onMe = watches.filter((w) => w.circleId === circle.id && w.targetId === me.userId);
  const nameOf = (id: string) => circle.members.find((m) => m.userId === id)?.name ?? 'Someone';
  const set = (approximate: boolean, pause: boolean, until: Date | null, done: string) =>
    void run((b) => b.setSharing(circle.id, { approximate, paused: pause, until: until?.toISOString() ?? null }), done);
  const inHours = (h: number) => new Date(Date.now() + h * 3600_000);
  const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(7, 0, 0, 0); return d; };

  return (
    <Page title={`What ${circle.name} sees`} close="back">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Arch name={me.name} color={me.color} sign={me.sign} light={describe(me, circle, now).light} size={54} />
        <Txt kind="heading" style={{ flex: 1 }}>
          {paused ? (me.pausedUntil ? `Paused until ${clock(me.pausedUntil)}` : 'Paused until you turn it back on') : me.approximate ? 'An area about 2 km wide' : 'Exactly where you are'}
        </Txt>
      </View>

      {paused ? (
        <Button label="Start sharing again" onPress={() => set(me.approximate, false, null, 'They can see you again')} />
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Txt kind="heading">How precise</Txt>
            <Choice
              label="How precise" value={me.approximate ? 'rough' : 'exact'}
              options={[{ value: 'exact', label: 'Exact location' }, { value: 'rough', label: 'Rough area' }]}
              onChange={(v) => set(v === 'rough', false, null, v === 'rough' ? 'Sharing a rough area' : 'Sharing your exact location')}
            />
            <Txt kind="small" muted>With a rough area, {circle.name} gets no speed, drives, places or arrival alerts from you.</Txt>
          </View>
          <View style={{ gap: 8 }}>
            <Txt kind="heading">Pause sharing</Txt>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="1 hour" kind="quiet" style={{ flex: 1 }} onPress={() => set(me.approximate, true, inHours(1), 'Paused for 1 hour')} />
              <Button label="Until 7 am" kind="quiet" style={{ flex: 1 }} onPress={() => set(me.approximate, true, tomorrow(), 'Paused until 7 am')} />
            </View>
            <Button label="Until I turn it back on" kind="quiet" onPress={() => set(me.approximate, true, null, 'Paused')} />
            <Txt kind="small" muted>{circle.name} will see that you paused, but not why. Your other circles don’t change. An SOS still works.</Txt>
          </View>
        </>
      )}

      {onMe.length > 0 && (
        <Panel title="Waiting for news of you">
          {onMe.map((w, i) => (
            <Row
              key={w.id} title={nameOf(w.watcherId)} last={i === onMe.length - 1}
              subtitle={w.kind === 'arrive' ? 'Will be told when you next arrive somewhere' : 'Will be told when you leave where you are'}
              right={<Button label="Cancel" kind="quiet" style={{ minHeight: 40 }} onPress={() => void run((b) => b.cancelWatch(w.id), 'Cancelled')} />}
            />
          ))}
        </Panel>
      )}

      <Panel title="Who can see you here">
        {circle.members.filter((m) => m.userId !== me.userId).map((m, i, all) => (
          <Row key={m.userId} left={<Arch name={m.name} color={m.color} sign={m.sign} size={26} />} title={m.name} last={i === all.length - 1} />
        ))}
        {circle.members.length === 1 && <Row title="Nobody yet" last />}
      </Panel>
    </Page>
  );
}
