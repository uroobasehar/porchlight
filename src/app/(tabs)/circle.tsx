import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NoCircle } from '@/components/NoCircle';
import { Street } from '@/components/Street';
import { Button, IconButton, Page, Panel, Row, Txt } from '@/components/ui';
import { describe, isPaused } from '@/lib/describe';
import { formatSpeed } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';

export default function CircleScreen() {
  const now = useNow();
  const inset = useSafeAreaInsets();
  const circle = useCircle();
  const me = useMe();
  const demo = useStore((s) => s.demo);
  const count = useStore((s) => s.data.circles.length);
  const { run, ask, signOut } = useStore.getState();
  if (!circle || !me) return <NoCircle />;
  const admin = me.role !== 'member';
  const shares = (m: typeof me) => (isPaused(m, now) ? 'Paused' : m.approximate ? 'Shares a rough area' : 'Shares exact location');
  const roleName = { owner: 'Owner. ', admin: 'Admin. ', member: '' };
  const home = circle.places.filter((p) => p.icon === 'home').map((p) => p.id);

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
    <Page
      title={`${circle.emoji} ${circle.name}`}
      hero={
        <Street
          height={268 + inset.top} onAdd={() => router.push('/circle/invite')}
          onPress={(id) => (id === me.userId ? router.push('/sharing') : router.push({ pathname: '/member/[id]', params: { id } }))}
          people={circle.members.map((m) => ({ id: m.userId, name: m.name, color: m.color, sign: m.sign, light: describe(m, circle, now).light, atHome: !!m.placeId && home.includes(m.placeId) }))}
        />
      }
      action={admin ? <IconButton icon="edit" label="Circle settings" onPress={() => router.push({ pathname: '/circle/new', params: { edit: circle.id } })} /> : undefined}>
      <Button label="Invite someone" icon="invite" onPress={() => router.push('/circle/invite')} />

      <Panel title="People" note={admin ? 'Tap someone to change what they can do or remove them.' : undefined}>
        {circle.members.map((m, i) => (
          <Row
            key={m.userId}
            title={m.userId === me.userId && m.name !== 'You' ? `${m.name} (you)` : m.name}
            subtitle={`${roleName[m.role]}${shares(m)}`}
            onPress={admin && m.userId !== me.userId && m.role !== 'owner'
              ? () => router.push({ pathname: '/circle/person', params: { id: m.userId } })
              : undefined}
            last={i === circle.members.length - 1}
          />
        ))}
      </Panel>

      <Panel title="Circles and settings">
        <Row title="Your circles" subtitle={count === 1 ? 'You’re in 1. Create or join another' : `You’re in ${count}. Switch, create or join`} onPress={() => router.push('/circle/switch')} />
        <Row title="What this circle sees" subtitle={shares(me)} onPress={() => router.push('/sharing')} />
        <Row
          title="Speed alerts" subtitle={circle.speedAlertKmh ? `Tells everyone when someone goes over ${formatSpeed(circle.speedAlertKmh / 3.6)}` : 'Off'}
          onPress={admin ? () => router.push({ pathname: '/circle/new', params: { edit: circle.id } }) : undefined}
        />
        <Row title="Your name, number and door" onPress={() => router.push('/profile')} last />
      </Panel>

      <Panel>
        <Row title={`Leave ${circle.name}`} danger onPress={leave} />
        <Row title={demo ? 'Close the demo' : 'Sign out'} onPress={() => void signOut()} last />
      </Panel>
      {demo && <Txt kind="small" muted>This is a demo. The people are invented and nothing is saved.</Txt>}
    </Page>
  );
}
