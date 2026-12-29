import { ProfileForm } from '@/components/ProfileForm';
import { Button, goBack, Page, Txt } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function ProfileScreen() {
  const { run, ask, signOut, say } = useStore.getState();

  async function remove() {
    const yes = await ask({
      title: 'Delete your account?', action: 'Delete my account', danger: true,
      body: 'Your profile, location and activity are erased, and you leave every circle. This can’t be undone.',
    });
    if (yes && (await run((b) => b.deleteAccount())).ok) await signOut();
  }

  return (
    <Page title="Your door" close="back">
      <ProfileForm action="Save" onSaved={() => { say('Saved'); goBack(); }} />
      <Txt kind="small" muted>People in all of your circles see the same name, number and door.</Txt>
      <Button label="Delete my account" kind="danger" onPress={remove} />
    </Page>
  );
}
