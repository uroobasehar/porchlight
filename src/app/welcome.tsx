import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { Arcade } from '@/components/Sky';
import { Button, Choice, Field, Page, Txt } from '@/components/ui';
import { createAccount, signIn, signInWithGoogle } from '@/lib/auth';
import { clock } from '@/lib/describe';
import { hasServer } from '@/lib/env';
import { useNow, useStore } from '@/lib/store';
import { wall } from '@/lib/time';

const CITIES = [['Karachi', 'Asia/Karachi'], ['Istanbul', 'Europe/Istanbul'], ['London', 'Europe/London'], ['New York', 'America/New_York']] as const;

export default function Welcome() {
  const now = useNow();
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

  // The lights come on one at a time.
  useEffect(() => {
    if (lit >= CITIES.length) return;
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
      title="Stay close from anywhere" lead="See where your people are, what time it is there, and that they’re all right."
      hero={<Arcade width={78} panes={CITIES.map(([city, tz], i) => ({ id: city, title: city, under: clock(now, tz), hour: wall(now, tz).hour, light: i < lit ? 'on' : undefined }))} />}>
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
