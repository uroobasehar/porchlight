import { useLocalSearchParams } from 'expo-router';
import { Button, goBack, Page, Panel, Toggle } from '@/components/ui';
import { useCircle, useMe, useStore } from '@/lib/store';

export default function ManagePerson() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const circle = useCircle();
  const me = useMe();
  const { run, ask } = useStore.getState();
  const m = circle?.members.find((x) => x.userId === id);
  if (!circle || !me || !m) return <Page title="Not in this circle" close="close">{null}</Page>;
  const owner = me.role === 'owner';

  async function handOver() {
    const yes = await ask({ title: `Make ${m!.name} the owner?`, body: 'You’ll stay on as an admin. Only they can undo this.', action: 'Hand over the circle' });
    if (yes && (await run((b) => b.setRole(circle!.id, m!.userId, 'owner'), `${m!.name} is the owner now`)).ok) goBack();
  }
  async function remove() {
    const yes = await ask({ title: `Remove ${m!.name}?`, body: 'They’ll stop seeing this circle right away. They’ll need a new invite to come back.', action: 'Remove from circle', danger: true });
    if (yes && (await run((b) => b.removeMember(circle!.id, m!.userId), `Removed ${m!.name}`)).ok) goBack();
  }

  return (
    <Page title={m.name} close="close">
      {owner && (
        <Panel>
          <Toggle
            title="Admin" subtitle="Can invite people, remove members and edit any place" value={m.role === 'admin'} last
            onChange={(on) => void run((b) => b.setRole(circle.id, m.userId, on ? 'admin' : 'member'))}
          />
        </Panel>
      )}
      {owner && <Button label="Make them the owner" kind="quiet" onPress={handOver} />}
      {(owner || m.role === 'member') && <Button label="Remove from circle" kind="danger" onPress={remove} />}
    </Page>
  );
}
