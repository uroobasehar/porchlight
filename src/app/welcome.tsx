import { useState } from 'react';
import { View } from 'react-native';
import { Door } from '@/components/Door';
import { Button, Field, Page, Txt } from '@/components/ui';
import { hasServer } from '@/lib/env';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';

export default function Welcome() {
  const { startDemo, say } = useStore.getState();
  const invited = useStore((s) => !!s.pendingCode);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!supabase) return;
    setBusy(true);
    const to = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({ email: to });
    setBusy(false);
    if (error) say(error.message, true);
    else setSentTo(to);
  }

  async function verify() {
    if (!supabase || !sentTo) return;
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: sentTo, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) say('That code is wrong or has expired. Check it, or send a new one.', true);
  }

  return (
    <Page title="See who’s home, and who’s on their way.">
      <View accessible accessibilityLabel="Four front doors. Two have their porch light on." style={{ flexDirection: 'row', marginLeft: -6, marginTop: 4, marginBottom: 8 }}>
        <Door name="N" color="cranberry" light="on" size={60} />
        <Door name="O" color="spruce" light="on" size={60} />
        <Door name="Z" color="plum" light="dim" size={60} />
        <Door name="G" color="moss" light="off" size={60} />
      </View>
      <Txt muted>
        Everyone in your circle is a front door. When the light is on, their location is live. When it’s off, they’ve paused or their phone is out of reach.
      </Txt>
      {invited && <Txt kind="strong">You have an invite. Sign in and it will be waiting.</Txt>}

      {hasServer && !sentTo && (
        <View style={{ gap: 12 }}>
          <Field
            label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" textContentType="emailAddress" onSubmitEditing={sendCode}
          />
          <Button label={busy ? 'Sending' : 'Email me a code'} onPress={sendCode} disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())} />
        </View>
      )}
      {hasServer && sentTo && (
        <View style={{ gap: 12 }}>
          <Field
            label="Code from the email" hint={`Sent to ${sentTo}`} value={code} onChangeText={setCode} keyboardType="number-pad"
            autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10} onSubmitEditing={verify}
          />
          <Button label={busy ? 'Checking' : 'Sign in'} onPress={verify} disabled={busy || code.trim().length < 6} />
          <Button label="Use a different email" kind="quiet" onPress={() => { setSentTo(null); setCode(''); }} />
        </View>
      )}

      <Button label="Look around with a demo family" kind={hasServer ? 'quiet' : 'primary'} onPress={() => void startDemo()} />
      {!hasServer && (
        <Txt kind="small" muted>To sign in with real accounts, connect a server first. The README has the steps.</Txt>
      )}
    </Page>
  );
}
