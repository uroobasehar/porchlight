import { router } from 'expo-router';
import { View } from 'react-native';
import { NoCircle } from '@/components/NoCircle';
import { Arcade } from '@/components/Sky';
import { Badge, Button, IconButton, Page, Panel, Row, Txt } from '@/components/ui';
import { clock, describe, isPaused } from '@/lib/describe';
import { formatSpeed } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { THEMES, useLook } from '@/lib/theme';
import { momentOf, myZone, today, wall } from '@/lib/time';
import { cityAt, zoneAt } from '@/lib/where';

export default function CircleScreen() {
  const now = useNow();
  const circle = useCircle();
  const me = useMe();
  const demo = useStore((s) => s.demo);
  const count = useStore((s) => s.data.circles.length);
  const { theme, mode } = useLook();
  const { run, ask, signOut } = useStore.getState();
  if (!circle || !me) return <NoCircle />;
  const admin = me.role !== 'member';
  const shares = (m: typeof me) => (isPaused(m, now) ? 'Paused' : m.approximate ? 'Shares a rough area' : 'Shares exact location');
  const roleName = { owner: 'Owner. ', admin: 'Admin. ', member: '' };
  const check = circle.dailyChecks.find((d) => d.userId === me.userId);
  const mine = wall(now, myZone()).time;
  // People whose clocks say something else come first, and you come last.
  const panes = circle.members.map((m) => {
    const spot = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : null;
    const tz = spot ? zoneAt(spot) : myZone();
    return { id: m.userId, far: wall(now, tz).time !== mine, title: m.userId === me.userId ? 'You' : m.name, hour: wall(now, tz).hour, light: describe(m, circle, now).light, mark: m.sign, under: spot ? `${cityAt(spot)?.name ?? 'Away'}\n${clock(now, tz)}` : 'Not sharing' };
  }).sort((a, b) => Number(a.id === me.userId) - Number(b.id === me.userId) || Number(b.far) - Number(a.far));

  async function leave() {
    const alone = circle!.members.length === 1;
    const yes = await ask({
      title: `Leave ${circle!.name}?`,
      body: alone
        ? 'You’re the only one here, so the circle will be deleted.'
        : `They’ll stop seeing you and you’ll stop seeing them. They’ll be told you left.${me!.role === 'owner' ? ' Someone else becomes the owner.' : ''}`,
      action: 'Leave circle', danger: true,
    });
    if (yes) await run((b) => b.leaveCircle(circle!.id), `You left ${circle!.name}`);
  }

  return (
    <Page title={circle.name} action={admin ? <IconButton icon="edit" label="Circle settings" onPress={() => router.push({ pathname: '/circle/new', params: { edit: circle.id } })} /> : undefined}>
      <Panel note="Each window shows the sky where they are.">
        <View style={{ marginHorizontal: -20 }}><Arcade panes={panes} width={92} onAdd={() => router.push('/circle/invite')} onPress={(id) => (id === me.userId ? router.push('/sharing') : router.push({ pathname: '/member/[id]', params: { id } }))} /></View>
      </Panel>

      <Panel title="This circle">
        <Row left={<Badge icon="invite" />} title="Invite someone" onPress={() => router.push('/circle/invite')} />
        <Row left={<Badge icon="pin" />} title="Places" subtitle={circle.places.length ? circle.places.map((p) => p.name).join(', ') : 'Home, work, a favourite café'} onPress={() => router.push('/places')} />
        <Row left={<Badge icon="live" />} title="What they see of you" subtitle={shares(me)} onPress={() => router.push('/sharing')} />
        <Row
          left={<Badge icon="gauge" />} title="Speed alerts" subtitle={circle.speedAlertKmh ? `When someone goes over ${formatSpeed(circle.speedAlertKmh / 3.6)}` : 'Off'}
          onPress={admin ? () => router.push({ pathname: '/circle/new', params: { edit: circle.id } }) : undefined}
        />
        <Row left={<Badge icon="people" />} title="Your circles" subtitle={count === 1 ? 'Create or join another' : `You’re in ${count}. Switch, create or join`} onPress={() => router.push('/circle/switch')} last />
      </Panel>

      <Panel title="You">
        <Row left={<Badge icon="person" />} title="Name, number and colour" onPress={() => router.push('/profile')} />
        <Row left={<Badge icon="look" />} title="Look" subtitle={`${THEMES[theme].label}, ${{ auto: 'same as phone', light: 'light', dark: 'dark' }[mode]}`} onPress={() => router.push('/look')} />
        <Row left={<Badge icon="safety" />} title="Safety" subtitle={check ? `You check in daily by ${clock(momentOf(today(now), check.byTime, myZone()))}` : 'Daily check-in and emergency card'} onPress={() => router.push('/safety')} />
        <Row left={<Badge icon="battery" />} title="Stay live" subtitle="Make sure your phone keeps sharing" onPress={() => router.push('/stay-live')} last />
      </Panel>

      <Panel title="People" note={admin ? 'Tap someone to change what they can do or remove them.' : undefined}>
        {circle.members.map((m, i) => (
          <Row
            key={m.userId} title={m.userId === me.userId && m.name !== 'You' ? `${m.name} (you)` : m.name} subtitle={`${roleName[m.role]}${shares(m)}`} last={i === circle.members.length - 1}
            onPress={admin && m.userId !== me.userId && m.role !== 'owner' ? () => router.push({ pathname: '/circle/person', params: { id: m.userId } }) : undefined}
          />
        ))}
      </Panel>

      <Panel>
        <Row title={demo ? 'Close the demo' : 'Sign out'} onPress={() => void signOut()} />
        <Row title={`Leave ${circle.name}`} danger onPress={leave} last />
      </Panel>
      {demo && <Button label="Make my own account" onPress={() => void signOut()} />}
      {demo && <Txt kind="small" muted>This is a demo. The people are invented and nothing is saved.</Txt>}
    </Page>
  );
}
