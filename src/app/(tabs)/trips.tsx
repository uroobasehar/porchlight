import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Arch } from '@/components/Arch';
import { NoCircle } from '@/components/NoCircle';
import { Sky } from '@/components/Sky';
import { Button, Highlight, Page, Panel, Row, Txt } from '@/components/ui';
import { clock } from '@/lib/describe';
import { countdown, destination, nextItem, stageOf } from '@/lib/plans';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';
import { dayLabel, rangeLabel, wall } from '@/lib/time';
import type { Circle, Plan } from '@/lib/types';

/** One trip, with the sky over where it goes. */
function Ticket({ plan, circle, now }: { plan: Plan; circle: Circle; now: number }) {
  const c = useColors();
  const to = destination(plan);
  const next = nextItem(plan, now);
  const people = circle.members.filter((m) => plan.people.includes(m.userId));
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${plan.title}, ${countdown(plan, now)}`}
      onPress={() => router.push({ pathname: '/plan/[id]', params: { id: plan.id } })}
      style={({ pressed }) => [styles.ticket, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Sky hour={wall(now, to?.tz ?? 'UTC').hour} width={78} />
        {to && <Txt kind="tiny" muted>{clock(now, to.tz)}</Txt>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt kind="small" color={c.action} style={{ fontFamily: font.semibold }}>{countdown(plan, now)}</Txt>
        <Txt kind="title" accessibilityRole="text" numberOfLines={2} style={{ fontSize: 26, lineHeight: 31 }}>{plan.title}</Txt>
        <Txt kind="small" muted>{rangeLabel(plan.startsOn, plan.endsOn)}</Txt>
        {next && <Txt kind="small" style={{ marginTop: 5 }}>Next: {next.title}, {dayLabel(wall(next.startsAt, next.startsTz).date)}, {clock(next.startsAt, next.startsTz)}</Txt>}
        <View accessible accessibilityLabel={`Going: ${people.map((p) => p.name).join(', ') || 'nobody yet'}`} style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
          {people.slice(0, 8).map((m) => <Arch key={m.userId} name={m.name} color={m.color} sign={m.sign} size={20} />)}
        </View>
      </View>
    </Pressable>
  );
}

export default function TripsScreen() {
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const journeys = useStore((s) => s.data.journeys);
  if (!circle || !me) return <NoCircle />;
  const stage = (s: string) => circle.plans.filter((p) => stageOf(p, now) === s);
  const live = [...stage('now'), ...stage('soon')];
  const past = stage('past').reverse();
  const driving = journeys.find((j) => j.circleId === circle.id && j.userId === me.userId);

  return (
    <Page title="Trips" lead={live.length ? undefined : `Plan a trip and ${circle.name} can follow along: your flights, where you’re staying, and what time it is there.`}>
      {driving && <Highlight icon="directions" title="You’re on the road" text="See your checkpoints and destination" onPress={() => router.push('/trip')} />}
      {live.length > 0 && <View style={{ gap: 26 }}>{live.map((p) => <Ticket key={p.id} plan={p} circle={circle} now={now} />)}</View>}
      <View style={{ gap: 10 }}>
        <Button label="Plan a trip" icon="plus" onPress={() => router.push('/plan/edit')} />
        {!driving && <Button label="Set off now" icon="directions" kind="quiet" onPress={() => router.push('/trip')} />}
      </View>
      {past.length > 0 && (
        <Panel title="Past trips">
          {past.map((p, i) => <Row key={p.id} title={p.title} subtitle={rangeLabel(p.startsOn, p.endsOn)} onPress={() => router.push({ pathname: '/plan/[id]', params: { id: p.id } })} last={i === past.length - 1} />)}
        </Panel>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', gap: 18, alignItems: 'flex-start' },
});
