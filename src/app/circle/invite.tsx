import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Button, Page, Txt } from '@/components/ui';
import { inviteLink, prettyCode, shareInvite } from '@/lib/links';
import { useCircle, useMe, useStore } from '@/lib/store';
import { font, useColors } from '@/lib/theme';
import type { Invite } from '@/lib/types';

export default function InviteScreen() {
  const c = useColors();
  const circle = useCircle();
  const me = useMe();
  const { run, say, ask } = useStore.getState();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const circleId = circle?.id;
  const admin = me != null && me.role !== 'member';

  async function make() {
    if (!circleId) return;
    setFailed(false);
    const res = await run((b) => b.createInvite(circleId));
    if (res.ok) setInvite(res.value);
    else setFailed(true);
  }
  useEffect(() => {
    if (!admin || started.current) return;
    started.current = true;
    void make();
  });

  if (!circle) return null;
  if (!admin) {
    const admins = circle.members.filter((m) => m.role !== 'member').map((m) => m.name).join(' or ');
    return (
      <Page title={`Invite to ${circle.name}`} close="close">
        <Txt muted>Only admins can invite people, so everyone here knows who gets in. Ask {admins} to send the invite.</Txt>
      </Page>
    );
  }

  async function replace() {
    if (!invite) return;
    const yes = await ask({ title: 'Cancel this code?', body: 'Anyone who hasn’t used it yet won’t be able to join. You’ll get a new one.', action: 'Cancel and make a new code', danger: true });
    if (yes && (await run((b) => b.revokeInvite(invite.id))).ok) await make();
  }

  return (
    <Page title={`Invite to ${circle.name}`} close="close">
      {invite ? (
        <>
          <View style={{ alignItems: 'center', gap: 16, backgroundColor: c.surface, borderRadius: 28, padding: 22 }}>
            <View accessible accessibilityLabel="Invite QR code" style={{ backgroundColor: '#FFFFFF', padding: 10, borderRadius: 8 }}>
              <QRCode value={inviteLink(invite.code)} size={176} color="#14183A" backgroundColor="#FFFFFF" />
            </View>
            <Txt accessibilityLabel={invite.code.split('').join(' ')} selectable style={{ fontFamily: font.black, fontSize: 36, lineHeight: 40, letterSpacing: 3 }}>
              {prettyCode(invite.code)}
            </Txt>
            <Txt kind="small" muted style={{ textAlign: 'center' }}>Works for {invite.maxUses} people over the next 3 days.</Txt>
          </View>
          <Button label="Send invite" icon="share" onPress={async () => { if ((await shareInvite(circle.name, invite.code)) === 'copied') say('Invite copied. Paste it into a message.'); }} />
          <Button label="Copy code" icon="copy" kind="quiet" onPress={async () => { await Clipboard.setStringAsync(invite.code); say('Code copied'); }} />
          <Button label="Cancel this code" kind="quiet" onPress={replace} />
          <Txt kind="small" muted>They’ll see who is in {circle.name} before they agree to join. If someone won’t have a choice about it, talk to them first.</Txt>
        </>
      ) : failed ? <Button label="Try again" onPress={make} /> : <Txt muted>Making a code.</Txt>}
    </Page>
  );
}
