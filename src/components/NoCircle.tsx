import { router } from 'expo-router';
import { useNow, useStore } from '@/lib/store';
import { myZone, wall } from '@/lib/time';
import { Arcade } from './Sky';
import { Button, Page } from './ui';

export function NoCircle() {
  const me = useStore((s) => s.data.me);
  const now = useNow();
  return (
    <Page
      title="Start with a circle" lead="A circle is a small group who can see each other, like your family or the people you travel with. Nobody is added without agreeing."
      hero={<Arcade width={96} onAdd={() => router.push('/circle/new')} panes={me ? [{ id: me.id, title: me.name, hour: wall(now, myZone()).hour, light: 'on', mark: me.sign }] : []} />}>
      <Button label="Create a circle" icon="plus" onPress={() => router.push('/circle/new')} />
      <Button label="I have an invite code" icon="ticket" kind="quiet" onPress={() => router.push('/circle/join')} style={{ marginTop: -14 }} />
    </Page>
  );
}
