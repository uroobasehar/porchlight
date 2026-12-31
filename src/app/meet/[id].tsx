import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Icon } from '@/components/Icon';
import { LiveMap } from '@/components/LiveMap';
import { Button, goBack, Page, Panel, Row, Txt } from '@/components/ui';
import { clock, describe, until } from '@/lib/describe';
import { distanceM, formatDistance } from '@/lib/geo';
import { directions } from '@/lib/links';
import { useMe, useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { dayLabel, today, wall } from '@/lib/time';
import { zoneAt } from '@/lib/where';

export default function MeetScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const now = useNow();
  const me = useMe();
  const circle = useStore((s) => s.data.circles.find((x) => x.meetups.some((m) => m.id === id)));
  const meet = circle?.meetups.find((m) => m.id === id);
  const { run, ask, say } = useStore.getState();
  if (!circle || !meet || !me) return <Page title="This is over" close="back"><Txt muted>The meeting point was cancelled, or its time has passed.</Txt></Page>;

  const tz = zoneAt(meet);
  const day = wall(meet.meetAt, tz).date;
  const mine = meet.people.find((p) => p.userId === me.userId);
  const mayCancel = me.role !== 'member' || meet.createdBy === me.userId;
  const rank = (going?: boolean, arrived?: string | null) => (arrived ? 0 : going ? 1 : going === undefined ? 2 : 3);
  const people = circle.members
    .map((m) => ({ m, said: meet.people.find((p) => p.userId === m.userId), ...describe(m, circle, now) }))
    .sort((a, b) => rank(a.said?.going, a.said?.arrivedAt) - rank(b.said?.going, b.said?.arrivedAt));
  const coming = people.filter((p) => p.said?.going && p.m.lat != null && p.m.lng != null && !(p.m.approximate && !p.m.sosSince));

  async function cancel() {
    const yes = await ask({ title: `Cancel ${meet!.name}?`, body: 'It disappears for everyone. They aren’t told, so send a buzz if they’re on the way.', action: 'Cancel it', danger: true });
    if (yes && (await run((b) => b.cancelMeetup(meet!.id), 'Cancelled')).ok) goBack();
  }

  return (
    <Page title={meet.name} close="back" lead={`${day === today(now) ? '' : `${dayLabel(day)}, `}${clock(meet.meetAt, tz)}, ${until(meet.meetAt, now)}`}>
      <View style={{ height: 250, borderRadius: 20, overflow: 'hidden', backgroundColor: c.sunken }}>
        <LiveMap
          spots={[meet]} places={[]} pad={{ top: 0, bottom: 0 }}
          people={coming.map(({ m, light, line }) => ({ id: m.userId, name: m.name, color: m.color, sign: m.sign, light, line, lat: m.lat!, lng: m.lng!, approximate: false }))}
        />
      </View>

      {!mine?.arrivedAt && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label={mine?.going ? 'You’re coming' : 'I’m coming'} icon={mine?.going ? 'check' : undefined} kind={mine?.going ? 'quiet' : 'primary'} style={{ flex: 1 }} onPress={() => void run((b) => b.answerMeetup(meet.id, true), 'They’ll see you’re coming')} />
          <Button label="I can’t" kind="quiet" style={{ flex: 1, opacity: mine?.going === false ? 0.5 : 1 }} onPress={() => void run((b) => b.answerMeetup(meet.id, false), 'They’ll see you can’t make it')} />
        </View>
      )}

      <Panel>
        {people.map(({ m, said, light }, i) => {
          const shown = m.lat != null && m.lng != null && !(m.approximate && !m.sosSince);
          const far = shown ? distanceM({ lat: m.lat!, lng: m.lng! }, meet) : null;
          return (
            <Row
              key={m.userId} left={<Arch name={m.name} color={m.color} sign={m.sign} light={light} size={30} />} title={m.userId === me.userId ? 'You' : m.name} last={i === people.length - 1}
              subtitle={said?.arrivedAt ? `There since ${clock(said.arrivedAt)}` : said?.going ? (far == null ? 'Coming' : `Coming, ${formatDistance(far)} away`) : said ? 'Can’t make it' : 'Hasn’t said yet'}
              right={said?.arrivedAt ? <Icon name="check" size={20} color={c.action} /> : <View />}
            />
          );
        })}
      </Panel>

      <View>
        <Button label="Directions" icon="directions" kind="quiet" onPress={() => { directions(meet).catch(() => say('Your phone has no app that can open this.', true)); }} />
        {mayCancel && <Button label="Cancel this" kind="danger" onPress={() => void cancel()} />}
      </View>
    </Page>
  );
}
