import { router } from 'expo-router';
import { Icon } from '@/components/Icon';
import { Badge, Button, goBack, Page, Panel, Row, Txt } from '@/components/ui';
import { isPaused } from '@/lib/describe';
import { distanceM, formatDistance } from '@/lib/geo';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';
import { PLACE_COLOR, useColors } from '@/lib/theme';

export default function Heading() {
  const c = useColors();
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const run = useStore((s) => s.run);
  if (!circle || !me) return null;
  const going = circle.places.find((p) => p.id === me.headingPlaceId);
  const here = me.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : null;
  const hidden = isPaused(me, now) || me.approximate;

  async function go(id: string | null, done: string) {
    if ((await run((b) => b.setHeading(circle!.id, id), done)).ok) goBack();
  }

  return (
    <Page title="Where are you off to?" close="close">
      <Txt muted>{circle.name} gets a note that you’ve set off, sees how far you have to go, and hears when you arrive.</Txt>
      {hidden && <Txt kind="strong">You’re not sharing your exact location with {circle.name}, so they’ll only get the note.</Txt>}
      {circle.places.length > 0 ? (
        <Panel>
          {circle.places.map((p, i) => (
            <Row
              key={p.id} left={<Badge icon={p.icon} color={PLACE_COLOR[p.icon]} />} title={p.name}
              subtitle={p.id === me.placeId ? 'You’re here' : here ? `${formatDistance(distanceM(here, p))} away` : undefined}
              right={going?.id === p.id ? <Icon name="check" color={c.action} /> : undefined}
              onPress={() => void go(p.id, `${circle.name} knows you’re off to ${p.name}`)} last={i === circle.places.length - 1}
            />
          ))}
        </Panel>
      ) : <Txt>{circle.name} has no saved places yet. Add one, like Home, and it will show up here.</Txt>}
      <Button label="Add a place" icon="plus" kind={circle.places.length ? 'quiet' : 'primary'} onPress={() => router.replace('/place/edit')} />
      {going && <Button label={`Not going to ${going.name} any more`} kind="danger" onPress={() => void go(null, 'Cleared')} />}
    </Page>
  );
}
