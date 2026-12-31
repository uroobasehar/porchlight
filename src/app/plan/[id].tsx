import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Icon } from '@/components/Icon';
import { Sky } from '@/components/Sky';
import { Button, goBack, IconButton, Page, Panel, Txt } from '@/components/ui';
import { clock } from '@/lib/describe';
import { countdown, destination, endsLine, planText } from '@/lib/plans';
import { useMe, useNow, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';
import { dayLabel, fromMe, rangeLabel, wall } from '@/lib/time';
import type { PlanItem } from '@/lib/types';
import { useWeather } from '@/lib/weather';

function Item({ item, onPress, last }: { item: PlanItem; onPress?: () => void; last: boolean }) {
  const c = useColors();
  const route = item.from && item.to ? `${item.from} to ${item.to}` : (item.to ?? item.from);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={styles.time}><Txt kind="small" style={{ fontFamily: font.medium }}>{clock(item.startsAt, item.startsTz)}</Txt></View>
      <View style={{ alignItems: 'center', width: 34 }}>
        <View style={[styles.mark, { backgroundColor: c.soft }]}><Icon name={item.kind} size={17} color={c.action} /></View>
        {!last && <View style={{ flex: 1, width: 1.5, backgroundColor: c.line, marginVertical: 4 }} />}
      </View>
      <View style={{ flex: 1, paddingBottom: 20 }}>
        <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityHint={onPress ? 'Opens it to change' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1, paddingTop: 5 })}>
          <Txt kind="strong">{item.title}</Txt>
          {!!route && <Txt kind="small">{route}</Txt>}
          {endsLine(item) && <Txt kind="small" muted>{endsLine(item)}</Txt>}
          {!!item.note && <Txt kind="small" muted>{item.note}</Txt>}
        </Pressable>
        {item.kind === 'flight' && (
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(`https://www.google.com/search?q=${encodeURIComponent(`flight ${item.title}`)}`)} style={{ paddingTop: 6, alignSelf: 'flex-start' }}>
            <Txt kind="small" color={c.action} style={{ fontFamily: font.medium }}>Look up this flight</Txt>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const now = useNow();
  const me = useMe();
  const circle = useStore((s) => s.data.circles.find((x) => x.plans.some((p) => p.id === id)));
  const plan = circle?.plans.find((p) => p.id === id);
  const { run, ask, say } = useStore.getState();
  const to = plan ? destination(plan) : null;
  const weather = useWeather(to);
  if (!circle || !plan || !me) return <Page title="This trip is gone" close="back"><Txt muted>Someone may have deleted it.</Txt></Page>;

  const mayEdit = me.role !== 'member' || plan.createdBy === me.userId || plan.people.includes(me.userId);
  const people = circle.members.filter((m) => plan.people.includes(m.userId));
  const days = [...new Set(plan.items.map((i) => wall(i.startsAt, i.startsTz).date))];
  const gap = to && fromMe(to.tz, now);

  async function share() {
    const message = planText(plan!, people.map((p) => p.name));
    if (Platform.OS === 'web') { await Clipboard.setStringAsync(message); say('Plan copied'); } else await Share.share({ message });
  }
  async function remove() {
    const yes = await ask({ title: `Delete ${plan!.title}?`, body: 'The trip and everything on its plan go away for the whole circle.', action: 'Delete trip', danger: true });
    if (yes && (await run((b) => b.deletePlan(plan!.id), `Deleted ${plan!.title}`)).ok) goBack();
  }

  return (
    <Page
      title={plan.title} close="back" lead={`${countdown(plan, now)}. ${rangeLabel(plan.startsOn, plan.endsOn)}`}
      action={<IconButton icon="share" label="Send the plan to someone" onPress={() => void share()} />}
      footer={mayEdit ? <Button label="Add to the plan" icon="plus" onPress={() => router.push({ pathname: '/plan/item', params: { plan: plan.id } })} /> : undefined}>
      {to && (
        <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
          <Sky hour={wall(now, to.tz).hour} width={84} />
          <View style={{ flex: 1 }}>
            <Txt kind="title" accessibilityRole="text">{clock(now, to.tz)}</Txt>
            <Txt muted>{gap ? `${to.name} is ${gap}` : `Same time as ${to.name}`}</Txt>
            {weather && <Txt muted>{weather.temperature} and {weather.words}</Txt>}
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {people.map((m) => (
          <View key={m.userId} style={{ alignItems: 'center', gap: 4 }}>
            <Arch name={m.name} color={m.color} sign={m.sign} size={34} />
            <Txt kind="tiny">{m.name}</Txt>
          </View>
        ))}
        {people.length === 0 && <Txt muted>Nobody’s on this trip yet.</Txt>}
      </View>

      {days.map((day) => {
        const items = plan.items.filter((i) => wall(i.startsAt, i.startsTz).date === day);
        return (
          <View key={day} style={{ gap: 12 }}>
            <Txt kind="heading">{dayLabel(day, 'long')}</Txt>
            <View>
              {items.map((i, n) => (
                <Item key={i.id} item={i} last={n === items.length - 1} onPress={mayEdit ? () => router.push({ pathname: '/plan/item', params: { plan: plan.id, id: i.id } }) : undefined} />
              ))}
            </View>
          </View>
        );
      })}
      {plan.items.length === 0 && <Txt muted>Nothing planned yet. Add a flight and {circle.name} will see when you’re in the air, instead of wondering why your phone went quiet.</Txt>}
      {plan.items.length > 0 && <Txt kind="small" muted>Every time here is the local time of that place.{weather ? ' Weather from Open-Meteo.' : ''}</Txt>}

      {mayEdit && (
        <Panel>
          <Button label="Change the name, dates or people" kind="quiet" onPress={() => router.push({ pathname: '/plan/edit', params: { id: plan.id } })} />
          <Button label="Delete trip" kind="danger" onPress={() => void remove()} />
        </Panel>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  time: { width: 66, paddingTop: 7, alignItems: 'flex-end' },
  mark: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
