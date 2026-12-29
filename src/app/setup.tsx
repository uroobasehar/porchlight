import { ProfileForm } from '@/components/ProfileForm';
import { Button, Page } from '@/components/ui';
import { useStore } from '@/lib/store';

export default function Setup() {
  const { finishSetup, signOut } = useStore.getState();
  return (
    <Page title="Which door is yours?">
      <ProfileForm action="Continue" onSaved={() => void finishSetup()} />
      <Button label="Sign out" kind="quiet" onPress={() => void signOut()} />
    </Page>
  );
}
