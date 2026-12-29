import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Button, goBack, Page, Panel, Row } from '@/components/ui';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

export default function SwitchCircle() {
  const c = useColors();
  const circles = useStore((s) => s.data.circles);
  const current = useStore((s) => s.circleId);
  const select = useStore((s) => s.selectCircle);
  return (
    <Page title="Your circles" close="close">
      {circles.length > 0 && (
        <Panel>
          {circles.map((x, i) => (
            <Row
              key={x.id} title={x.name} subtitle={x.members.map((m) => m.name).join(', ')}
              right={x.id === current ? <Icon name="check" color={c.text} /> : <View />}
              onPress={() => { select(x.id); goBack(); }} last={i === circles.length - 1}
            />
          ))}
        </Panel>
      )}
      <Button label="Create a circle" icon="plus" onPress={() => router.replace('/circle/new')} />
      <Button label="Join with a code" icon="ticket" kind="quiet" onPress={() => router.replace('/circle/join')} />
    </Page>
  );
}
