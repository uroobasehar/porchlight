import { useState } from 'react';
import { ProfileForm } from '@/components/ProfileForm';
import { Button, Field, goBack, Page, Panel, Txt } from '@/components/ui';
import { changePassword } from '@/lib/auth';
import { useStore } from '@/lib/store';

export default function ProfileScreen() {
  const demo = useStore((s) => s.demo);
  const { run, ask, signOut, say } = useStore.getState();
  const [password, setPassword] = useState('');

  async function savePassword() {
    const problem = await changePassword(password);
    say(problem ?? 'Password changed', !!problem);
    if (!problem) setPassword('');
  }

  async function remove() {
    const yes = await ask({
      title: 'Delete your account?', action: 'Delete my account', danger: true,
      body: 'Your profile, location, drives and activity are erased, and you leave every circle. This can’t be undone.',
    });
    if (yes && (await run((b) => b.deleteAccount())).ok) await signOut();
  }

  return (
    <Page title="Your door" close="back">
      <ProfileForm action="Save" onSaved={() => { say('Saved'); goBack(); }} />
      <Txt kind="small" muted>People in all of your circles see the same name, number and door.</Txt>
      {!demo && (
        <Panel title="Password" note="Signed in with Google? You can set one here to use your email as well.">
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="At least 8 characters" style={{ marginTop: 2 }} />
          <Button label="Change password" kind="quiet" onPress={() => void savePassword()} disabled={password.length < 8} style={{ marginVertical: 14 }} />
        </Panel>
      )}
      <Button label="Delete my account" kind="danger" onPress={remove} />
    </Page>
  );
}
