import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { NoCircle } from '@/components/NoCircle';
import { Button, Page, Panel, Row, Txt } from '@/components/ui';
import { useCircle } from '@/lib/store';
import { useColors } from '@/lib/theme';

export default function PlacesScreen() {
  const c = useColors();
  const circle = useCircle();
  if (!circle) return <NoCircle />;

  const alerts = (arrive: boolean, leave: boolean) =>
    arrive && leave ? 'Alerts on arriving and leaving' : arrive ? 'Alerts on arriving' : leave ? 'Alerts on leaving' : 'No alerts';

  return (
    <Page title="Places">
      <Txt muted>Save the spots that matter to {circle.name}. People there show up as “At School”, and everyone can get an alert when someone arrives or leaves.</Txt>
      {circle.places.length > 0 && (
        <Panel>
          {circle.places.map((p, i) => {
            const here = circle.members.filter((m) => m.placeId === p.id).map((m) => m.name);
            return (
              <Row
                key={p.id}
                left={<Icon name={p.icon} color={c.text} />}
                title={p.name}
                subtitle={here.length ? `${here.join(', ')} ${here.length === 1 && here[0] !== 'You' ? 'is' : 'are'} here now` : alerts(p.notifyArrive, p.notifyLeave)}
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
