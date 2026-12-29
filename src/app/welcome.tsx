import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Street, useSky, type Neighbour } from '@/components/Street';
import { Button, Choice, Field, Page, Txt } from '@/components/ui';
import { createAccount, signIn, signInWithGoogle } from '@/lib/auth';
import type { Light } from '@/lib/describe';
import { hasServer } from '@/lib/env';
import { useStore } from '@/lib/store';

const HOUSES: Omit<Neighbour, 'light'>[] = [
  { id: 'nadia', name: 'Nadia', color: 'cranberry', sign: '🌷', atHome: true },
  { id: 'omar', name: 'Omar', color: 'spruce' },
  { id: 'zoe', name: 'Zoe', color: 'plum', sign: '🎸', atHome: true },
  { id: 'grandad', name: 'Grandad', color: 'delft' },
];

export default function Welcome() {
  const inset = useSafeAreaInsets();
  const sky = useSky();
  const { startDemo, say } = useStore.getState();
  const invited = useStore((s) => !!s.pendingCode);
  const [mode, setMode] = useState<'new' | 'back'>('new');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  const [lit, setLit] = useState(0);
  const live = useRef(true);
  const passwordBox = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => () => { live.current = false; }, []);

  // The lights come on along the street, one house at a time.
  useEffect(() => {
    if (lit >= HOUSES.length) return;
    const t = setTimeout(() => setLit((n) => n + 1), 420);
    return () => clearTimeout(t);
  }, [lit]);

  async function go(kind: 'email' | 'google', work: () => Promise<string | null>) {
    Keyboard.dismiss();
    setBusy(kind);
    const problem = await work();
    if (problem) say(problem, true);
    if (live.current) setBusy(null);
  }

  const ready = /^\S+@\S+\.\S+$/.test(email.trim()) && password.length >= (mode === 'new' ? 8 : 1);
  const submit = () => ready && void go('email', () => (mode === 'new' ? createAccount(email, password) : signIn(email, password)));

  return (
    <Page
      title="See who’s home, and who’s on their way"
      hero={
        <Street height={330 + inset.top} top={inset.top + 14} people={HOUSES.map((h, i) => ({ ...h, light: (i < lit ? 'on' : 'off') satisfies Light }))}>
          <Txt kind="heading" color={sky.ink} style={{ paddingHorizontal: 20 }}>Porchlight</Txt>
        </Street>
      }>
      {invited && <Txt kind="strong">You have an invite. Sign in and it will be waiting.</Txt>}

      {hasServer && (
        <>
          <Button label={busy === 'google' ? 'Opening Google' : 'Continue with Google'} kind="quiet" disabled={!!busy} onPress={() => void go('google', signInWithGoogle)} />
          <View style={{ gap: 14 }}>
            <Choice
              label="New or returning" value={mode} onChange={setMode}
              options={[{ value: 'new', label: 'Create account' }, { value: 'back', label: 'Sign in' }]}
            />
            <Field
              label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address"
              autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress"
              returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordBox.current?.focus()}
            />
            <Field
              ref={passwordBox} label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
              autoComplete={mode === 'new' ? 'new-password' : 'current-password'} textContentType={mode === 'new' ? 'newPassword' : 'password'}
              hint={mode === 'new' ? 'At least 8 characters. Keep it somewhere safe.' : undefined} returnKeyType="go" onSubmitEditing={submit}
            />
            <Button
              label={busy === 'email' ? 'One moment' : mode === 'new' ? 'Create my account' : 'Sign in with email'}
              icon="mail" onPress={submit} disabled={!!busy || !ready}
            />
          </View>
        </>
      )}

      <Button label="Look around with a demo family" kind={hasServer ? 'quiet' : 'primary'} onPress={() => void startDemo()} />
      {!hasServer && <Txt kind="small" muted>This copy of the app isn’t connected to a server, so it only shows the demo.</Txt>}
    </Page>
  );
}
