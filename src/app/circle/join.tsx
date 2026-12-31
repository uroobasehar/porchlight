import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Button, Field, goBack, Page, Txt } from '@/components/ui';
import { cleanCode, prettyCode } from '@/lib/links';
import { useStore } from '@/lib/store';
import { font } from '@/lib/theme';
import type { InvitePreview } from '@/lib/types';

export default function JoinCircle() {
  const params = useLocalSearchParams<{ code?: string }>();
  const { run, selectCircle, setPendingCode } = useStore.getState();
  const [code, setCode] = useState(cleanCode(params.code ?? ''));
  const [found, setFound] = useState<InvitePreview | 'none' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setPendingCode(null); }, [setPendingCode]);
  useEffect(() => {
    if (code.length !== 8) return;
    let stale = false;
    void run((b) => b.previewInvite(code)).then((res) => { if (!stale && res.ok) setFound(res.value ?? 'none'); });
    return () => { stale = true; };
  }, [code, run]);

  async function join() {
    setBusy(true);
    const res = await run((b) => b.joinCircle(code), 'You’re in');
    setBusy(false);
    if (!res.ok) return;
    selectCircle(res.value);
    router.dismissTo('/');
  }

  const invite = found && found !== 'none' ? found : null;
  return (
    <Page title="Join a circle" close="close">
      <Field
        label="Invite code" value={code.length > 4 ? prettyCode(code) : code} onChangeText={(t) => { setCode(cleanCode(t)); setFound(null); }}
        placeholder="ABCD 2345" autoCapitalize="characters" autoCorrect={false} autoFocus={!params.code}
        style={{ fontFamily: font.medium, fontSize: 25, letterSpacing: 4, minHeight: 60 }}
      />
      {found === 'none' && <Txt>That code doesn’t work. It may have expired or been used up. Ask for a new one.</Txt>}
      {invite && (
        <>
          <View style={{ gap: 10 }}>
            <Txt kind="heading">{invite.circleEmoji} {invite.circleName}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
              {invite.members.map((m, i) => (
                <View key={i} style={{ alignItems: 'center', gap: 4, minWidth: 70 }}>
                  <Arch name={m.name} color={m.color} sign={m.sign} size={40} />
                  <Txt kind="small">{m.name}</Txt>
                </View>
              ))}
            </View>
          </View>
          {invite.alreadyIn ? (
            <Button label="You’re already in. Open it" onPress={() => { selectCircle(invite.circleId); goBack(); }} />
          ) : (
            <>
              <Txt>
                {invite.invitedBy ? `${invite.invitedBy} invited you. ` : ''}If you join, everyone above will see your exact location, drives, battery level and phone number, and you’ll see theirs. You can switch to a rough area, pause, or leave at any time.
              </Txt>
              <Button label={busy ? 'Joining' : `Join ${invite.circleName}`} onPress={join} disabled={busy} />
              <Button label="Not now" kind="quiet" onPress={goBack} />
            </>
          )}
        </>
      )}
    </Page>
  );
}
