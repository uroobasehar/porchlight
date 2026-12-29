import { router } from 'expo-router';
import { View } from 'react-native';
import { useStore } from '@/lib/store';
import { Door } from './Door';
import { Button, Page, Txt } from './ui';

export function NoCircle() {
  const me = useStore((s) => s.data.me);
  return (
    <Page title="Start with a circle">
      <View style={{ flexDirection: 'row' }}>
        <Door name={me?.name ?? '?'} color={me?.color ?? 'delft'} light="on" size={60} />
        <Door name="?" color="delft" light="off" size={60} />
        <Door name="?" color="delft" light="off" size={60} />
      </View>
      <Txt muted>A circle is a small group who can see each other, like your family or the friends you travel with. Nobody is added without agreeing.</Txt>
      <Button label="Create a circle" icon="plus" onPress={() => router.push('/circle/new')} />
      <Button label="I have an invite code" icon="ticket" kind="quiet" onPress={() => router.push('/circle/join')} />
    </Page>
  );
}
