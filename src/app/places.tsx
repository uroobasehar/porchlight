import { router } from 'expo-router';
import { View } from 'react-native';
import { Arch } from '@/components/Arch';
import { NoCircle } from '@/components/NoCircle';
import { Badge, Button, Page, Panel, Row } from '@/components/ui';
import { useCircle } from '@/lib/store';

export default function PlacesScreen() {
  const circle = useCircle();
  if (!circle) return <NoCircle />;

  const alerts = (arrive: boolean, leave: boolean) =>
    arrive && leave ? 'Alerts on arriving and leaving' : arrive ? 'Alerts on arriving' : leave ? 'Alerts on leaving' : 'No alerts';

  return (
    <Page title="Places" close="back" lead={`Save the spots that matter to ${circle.name}. People there show up as “At School”, and everyone can get an alert when someone arrives or leaves.`}>
      {circle.places.length > 0 && (
        <Panel>
          {circle.places.map((p, i) => {
            const people = circle.members.filter((m) => m.placeId === p.id);
            const here = people.map((m) => m.name);
            return (
              <Row
                key={p.id}
                left={<Badge icon={p.icon} />}
                title={p.name}
                subtitle={here.length ? `${here.join(', ')} ${here.length === 1 && here[0] !== 'You' ? 'is' : 'are'} here now` : alerts(p.notifyArrive, p.notifyLeave)}
                right={people.length ? <View style={{ flexDirection: 'row' }}>{people.slice(0, 3).map((m) => <Arch key={m.userId} name={m.name} color={m.color} sign={m.sign} light="on" size={22} />)}</View> : undefined}
                onPress={() => router.push({ pathname: '/place/edit', params: { id: p.id } })}
                last={i === circle.places.length - 1}
              />
            );
          })}
        </Panel>
      )}
      <Button label="Add a place" icon="plus" onPress={() => router.push('/place/edit')} />
    </Page>
  );
}
