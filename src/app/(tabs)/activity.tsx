import { router } from 'expo-router';
import { Door } from '@/components/Door';
import { NoCircle } from '@/components/NoCircle';
import { Button, Page, Panel, Row, Txt } from '@/components/ui';
import { clock, eventText, openAsk } from '@/lib/describe';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import type { CircleEvent } from '@/lib/types';

function dayName(iso: string, now: number): string {
  const day = (t: number) => new Date(t).toDateString();
  const t = Date.parse(iso);
  if (day(t) === day(now)) return 'Today';
  if (day(t) === day(now - 86_400_000)) return 'Yesterday';
  return new Date(t).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function ActivityScreen() {
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const all = useStore((s) => s.data.events);
  if (!circle || !me) return <NoCircle />;

  const events = all.filter((e) => e.circleId === circle.id);
  const nameOf = (uid: string | null) => circle.members.find((x) => x.userId === uid)?.name ?? 'someone';
  const days: { name: string; items: CircleEvent[] }[] = [];
  for (const e of events) {
    const name = dayName(e.createdAt, now);
    const last = days.at(-1);
    if (last?.name === name) last.items.push(e);
    else days.push({ name, items: [e] });
  }

  return (
    <Page title="Activity">
      {openAsk(all, circle.id, me.userId, now) && (
        <Button label="Check in with your circle" icon="checkIn" onPress={() => router.push('/check-in')} />
      )}
      {days.length === 0 && <Txt muted>Check-ins, arrivals and departures will show up here.</Txt>}
      {days.map((d) => (
        <Panel key={d.name} title={d.name}>
          {d.items.map((e, i) => {
            const m = circle.members.find((x) => x.userId === e.actorId);
            return (
              <Row
                key={e.id}
                left={<Door name={e.actorName} color={m?.color ?? 'spruce'} size={27} />}
                title={eventText(e, me.userId, nameOf)}
                subtitle={clock(e.createdAt)}
                last={i === d.items.length - 1}
              />
            );
          })}
        </Panel>
      ))}
      {days.length > 0 && <Txt kind="small" muted>Activity is deleted after 30 days.</Txt>}
    </Page>
  );
}
