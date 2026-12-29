import { useState } from 'react';
import { Button, Choice, Field, goBack, Page, Txt } from '@/components/ui';
import { ago, openAsk } from '@/lib/describe';
import { useCircle, useMe, useNow, useStore } from '@/lib/store';

const QUICK = ['I’m safe', 'On my way', 'Got here', 'Running late', 'Need a lift', 'Can’t talk now'];

export default function CheckIn() {
  const circle = useCircle();
  const me = useMe();
  const now = useNow();
  const events = useStore((s) => s.data.events);
  const run = useStore((s) => s.run);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  if (!circle || !me) return null;
  const ask = openAsk(events, circle.id, me.userId, now);

  async function send() {
    setBusy(true);
    const res = await run((b) => b.checkIn(circle!.id, status.trim()), `${circle!.name} can see your check-in`);
    setBusy(false);
    if (res.ok) goBack();
  }

  return (
    <Page title={`Check in with ${circle.name}`} close="close">
      {ask && <Txt>{ask.actorName} asked {ago(ask.createdAt, now)}.</Txt>}
      <Choice label="Quick check-ins" options={QUICK.map((v) => ({ value: v, label: v }))} value={status} onChange={setStatus} />
      <Field label="Or write your own" value={status} onChangeText={setStatus} maxLength={80} placeholder="Home by 7, save me some dinner" />
      <Button label={busy ? 'Sending' : 'Send check-in'} icon="checkIn" onPress={send} disabled={busy || !status.trim()} />
      {me.status && me.statusAt && (
        <>
          <Txt muted>Showing now: “{me.status}”, from {ago(me.statusAt, now)}.</Txt>
          <Button label="Clear it" kind="quiet" onPress={() => void run((b) => b.clearStatus(circle.id), 'Cleared')} />
        </>
      )}
    </Page>
  );
}
