import { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Page, Panel, Toggle, Txt } from '@/components/ui';
import { TimeField } from '@/components/When';
import { useCircle, useMe, useStore } from '@/lib/store';
import { clock, momentOf, myZone, today } from '@/lib/time';
import type { EmergencyCard } from '@/lib/types';

const EMPTY = { blood: '', conditions: '', medicines: '', contactName: '', contactPhone: '', insurance: '' };

export default function SafetyScreen() {
  const circle = useCircle();
  const me = useMe();
  const saved = useStore((s) => s.data.cards.find((x) => x.userId === s.data.me?.id));
  const { run, ask } = useStore.getState();
  const check = circle?.dailyChecks.find((d) => d.userId === me?.userId);
  const [time, setTime] = useState<string | null>(check?.byTime ?? '21:00');
  const [card, setCard] = useState<Omit<EmergencyCard, 'userId'>>(saved ?? EMPTY);
  if (!circle || !me) return null;
  const patch = (p: Partial<typeof card>) => setCard((x) => ({ ...x, ...p }));
  const say = (t: string) => clock(momentOf(today(), t, myZone()));
  const filled = Object.values({ ...card, userId: '' }).some(Boolean);

  async function clear() {
    const yes = await ask({ title: 'Delete your emergency card?', body: 'It’s erased from the server.', action: 'Delete card', danger: true });
    if (yes && (await run((b) => b.saveCard(null), 'Card deleted')).ok) setCard(EMPTY);
  }

  return (
    <Page title="Safety" close="back">
      <Panel title="Daily check-in" note={check ? `If you haven’t checked in with ${circle.name} by ${say(check.byTime)}, they’re told. It follows the clock wherever you are. We remind you half an hour before.` : `For when you’re travelling alone. If you haven’t checked in by the time you pick, ${circle.name} is told, even if your phone is off.`}>
        <Toggle title="Expect to hear from me every day" value={!!check} onChange={(on) => void run((b) => b.setDailyCheck(circle.id, on ? { byTime: time ?? '21:00', tz: myZone() } : null), on ? `${circle.name} will be told if you miss a day` : 'Switched off')} last />
        <View style={{ gap: 10, paddingTop: 4 }}>
          <TimeField label="Check in by" value={time} onChange={setTime} />
          {check && time && time !== check.byTime && <Button label={`Change to ${say(time)}`} kind="quiet" onPress={() => void run((b) => b.setDailyCheck(circle.id, { byTime: time, tz: myZone() }), `Now by ${say(time)}`)} />}
        </View>
      </Panel>

      <Panel title="Emergency card" note="Your circles can read this only while your SOS is on, and never at any other time. Fill in only what you’re happy to share.">
        <View style={{ gap: 16, paddingTop: 8 }}>
          <Field label="Blood type" value={card.blood} onChangeText={(blood) => patch({ blood })} maxLength={10} placeholder="O+" autoCapitalize="characters" autoCorrect={false} />
          <Field label="Allergies and conditions" value={card.conditions} onChangeText={(conditions) => patch({ conditions })} maxLength={300} placeholder="Allergic to penicillin" multiline />
          <Field label="Medicines you take" value={card.medicines} onChangeText={(medicines) => patch({ medicines })} maxLength={300} multiline />
          <Field label="Who to call, outside your circles" value={card.contactName} onChangeText={(contactName) => patch({ contactName })} maxLength={60} placeholder="Name" />
          <Field label="Their number" value={card.contactPhone} onChangeText={(contactPhone) => patch({ contactPhone })} maxLength={24} keyboardType="phone-pad" placeholder="+92 300 1234567" />
          <Field label="Travel insurance" value={card.insurance} onChangeText={(insurance) => patch({ insurance })} maxLength={120} placeholder="Company and emergency number" />
          <Button label="Save card" onPress={() => void run((b) => b.saveCard(card), 'Card saved')} disabled={!filled} />
          {saved && <Button label="Delete card" kind="danger" onPress={() => void clear()} />}
        </View>
      </Panel>
      <Txt kind="small" muted>Porchlight never contacts the emergency services for you.</Txt>
    </Page>
  );
}
