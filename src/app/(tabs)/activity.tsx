import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Door } from '@/components/Door';
import type { IconName } from '@/components/Icon';
import { NoCircle } from '@/components/NoCircle';
import { Badge, Button, Choice, Page, Panel, Row, Txt } from '@/components/ui';
import { clock, eventText, openAsk } from '@/lib/describe';
import { formatDistance, formatSpeed } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { BLOCK, doorColor, font, useColors } from '@/lib/theme';
import type { Circle, CircleEvent, Drive } from '@/lib/types';

function dayName(iso: string, now: number): string {
  const day = (t: number) => new Date(t).toDateString();
  const t = Date.parse(iso);
  if (day(t) === day(now)) return 'Today';
  if (day(t) === day(now - 86_400_000)) return 'Yesterday';
  return new Date(t).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}

function byDay<T>(items: T[], when: (x: T) => string, now: number): { name: string; items: T[] }[] {
  const days: { name: string; items: T[] }[] = [];
  for (const x of items) {
    const name = dayName(when(x), now);
    const last = days.at(-1);
    if (last?.name === name) last.items.push(x);
    else days.push({ name, items: [x] });
  }
  return days;
}

const MARK: Partial<Record<CircleEvent['kind'], { icon: IconName; color: string }>> = {
  arrive: { icon: 'pin', color: BLOCK.checkIn }, leave: { icon: 'leave', color: BLOCK.heading }, heading: { icon: 'directions', color: BLOCK.heading },
  check_in: { icon: 'checkIn', color: BLOCK.checkIn }, buzz: { icon: 'buzz', color: BLOCK.buzz }, ask: { icon: 'ask', color: BLOCK.buzz },
  passed: { icon: 'flag', color: BLOCK.heading }, nearly: { icon: 'pin', color: BLOCK.checkIn }, late: { icon: 'timer', color: '#FF8391' },
  stopped: { icon: 'pause', color: BLOCK.invite }, quiet: { icon: 'warning', color: BLOCK.invite },
  battery_low: { icon: 'battery', color: BLOCK.invite }, speeding: { icon: 'gauge', color: BLOCK.invite }, joined: { icon: 'invite', color: BLOCK.invite },
  sos: { icon: 'warning', color: '#FF8391' }, paused: { icon: 'pause', color: BLOCK.light }, resumed: { icon: 'light', color: BLOCK.light }, watch_hit: { icon: 'bell', color: BLOCK.light },
};

function Mark({ kind }: { kind: CircleEvent['kind'] }) {
  const m = MARK[kind] ?? { icon: 'people' as const, color: BLOCK.drives };
  return (
    <Badge icon={m.icon} color={m.color} />
  );
}

function Drives({ circle, drives, now }: { circle: Circle; drives: Drive[]; now: number }) {
  const c = useColors();
  const week = drives.filter((d) => now - Date.parse(d.startedAt) < 7 * 86_400_000);
  const people = circle.members
    .map((m) => {
      const mine = week.filter((d) => d.userId === m.userId);
      return { m, count: mine.length, distance: mine.reduce((n, d) => n + d.distanceM, 0), top: Math.max(0, ...mine.map((d) => d.topSpeed)) };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.distance - a.distance);
  const most = people[0]?.distance ?? 1;
  const nameOf = (id: string) => circle.members.find((m) => m.userId === id);

  if (!drives.length) {
    return <Txt muted>Drives show up here after someone travels faster than about {formatSpeed(7)}. You’ll see how far, how long and the top speed, but not the route.</Txt>;
  }
  return (
    <>
      <Panel title="This week">
        {people.map(({ m, count, distance, top }, i) => (
          <View key={m.userId} style={{ paddingVertical: 13, gap: 8, borderBottomWidth: i === people.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Door name={m.name} color={m.color} sign={m.sign} size={28} />
              <View style={{ flex: 1 }}>
                <Txt kind="strong">{m.name}</Txt>
                <Txt kind="small" muted>{count === 1 ? '1 drive' : `${count} drives`}, top speed {formatSpeed(top)}</Txt>
              </View>
              <Txt style={{ fontFamily: font.black, fontSize: 22, lineHeight: 28 }}>{formatDistance(distance)}</Txt>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: c.sunken }}>
              <View style={{ height: 10, borderRadius: 5, width: `${Math.max(4, (distance / most) * 100)}%`, backgroundColor: doorColor(m.color) }} />
            </View>
          </View>
        ))}
        {people.length === 0 && <Row title="No drives this week" last />}
      </Panel>
      {byDay(drives, (d) => d.startedAt, now).map((day) => (
        <Panel key={day.name} title={day.name}>
          {day.items.map((d, i) => {
            const m = nameOf(d.userId);
            const min = Math.max(1, Math.round((Date.parse(d.endedAt) - Date.parse(d.startedAt)) / 60_000));
            const route = d.fromPlace && d.toPlace ? `${d.fromPlace} to ${d.toPlace}` : d.toPlace ? `To ${d.toPlace}` : d.fromPlace ? `From ${d.fromPlace}` : 'Drive';
            return (
              <Row
                key={d.id} left={<Door name={m?.name ?? '?'} color={m?.color ?? 'spruce'} sign={m?.sign} size={28} />}
                title={route} subtitle={`${m?.name ?? 'Someone'} at ${clock(d.startedAt)}. ${min} min, top speed ${formatSpeed(d.topSpeed)}`}
                right={<Txt kind="strong">{formatDistance(d.distanceM)}</Txt>} last={i === day.items.length - 1}
              />
            );
          })}
        </Panel>
      ))}
      <Txt kind="small" muted>Distances are estimates. Routes aren’t saved, and drives are deleted after 30 days.</Txt>
    </>
  );
}

export default function ActivityScreen() {
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const data = useStore((s) => s.data);
  const [tab, setTab] = useState<'news' | 'drives'>('news');
  if (!circle || !me) return <NoCircle />;

  const events = data.events.filter((e) => e.circleId === circle.id);
  const nameOf = (uid: string | null) => circle.members.find((x) => x.userId === uid)?.name ?? 'someone';

  return (
    <Page title="Activity">
      <Choice label="Show" value={tab} onChange={setTab} options={[{ value: 'news', label: 'Updates' }, { value: 'drives', label: 'Drives' }]} />
      {tab === 'drives' && <Drives circle={circle} drives={data.drives.filter((d) => d.circleId === circle.id)} now={now} />}
      {tab === 'news' && (
        <>
          {openAsk(data.events, circle.id, me.userId, now) && (
            <Button label="Check in with your circle" icon="checkIn" onPress={() => router.push('/check-in')} />
          )}
          {events.length === 0 && <Txt muted>Buzzes, check-ins, arrivals and departures will show up here.</Txt>}
          {byDay(events, (e) => e.createdAt, now).map((d) => (
            <Panel key={d.name} title={d.name}>
              {d.items.map((e, i) => (
                <Row key={e.id} left={<Mark kind={e.kind} />} title={eventText(e, me.userId, nameOf)} subtitle={clock(e.createdAt)} last={i === d.items.length - 1} />
              ))}
            </Panel>
          ))}
          {events.length > 0 && <Txt kind="small" muted>Activity is deleted after 30 days.</Txt>}
        </>
      )}
    </Page>
  );
}
