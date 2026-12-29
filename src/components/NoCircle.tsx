import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { Street } from './Street';
import { Button, Page, Txt } from './ui';

export function NoCircle() {
  const me = useStore((s) => s.data.me);
  const inset = useSafeAreaInsets();
  return (
    <Page
      title="Start with a circle"
      hero={<Street height={290 + inset.top} onAdd={() => router.push('/circle/new')} people={me ? [{ id: me.id, name: me.name, color: me.color, sign: me.sign, light: 'on', atHome: true }] : []} />}>
      <Txt muted>A circle is a small group who can see each other, like your family or the friends you travel with. Nobody is added without agreeing.</Txt>
      <Button label="Create a circle" icon="plus" onPress={() => router.push('/circle/new')} />
      <Button label="I have an invite code" icon="ticket" kind="quiet" onPress={() => router.push('/circle/join')} />
    </Page>
  );
}
