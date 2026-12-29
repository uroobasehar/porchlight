import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStore } from '@/lib/store';
import { DOORS, SIGNS, useColors, type DoorName } from '@/lib/theme';
import { Door } from './Door';
import { SignPicker } from './SignPicker';
import { Button, Field, Txt } from './ui';

export function ProfileForm({ action, onSaved }: { action: string; onSaved: () => void }) {
  const c = useColors();
  const me = useStore((s) => s.data.me);
  const run = useStore((s) => s.run);
  const [name, setName] = useState(me?.name ?? '');
  const [phone, setPhone] = useState(me?.phone ?? '');
  const [color, setColor] = useState(me?.color ?? 'spruce');
  const [sign, setSign] = useState<string | null>(me?.sign ?? null);
  const [busy, setBusy] = useState(false);
  const digits = phone.replace(/\D/g, '');
  const phoneOk = digits.length === 0 || (digits.length >= 7 && phone.trim().startsWith('+'));

  async function save() {
    setBusy(true);
    const res = await run((b) => b.saveProfile({ name: name.trim(), phone: digits ? phone.trim() : null, color, sign }));
    setBusy(false);
    if (res.ok) onSaved();
  }

  return (
    <>
      <View style={{ alignItems: 'center' }}><Door name={name || '?'} color={color} sign={sign} light="on" size={96} /></View>
      <Field label="Name" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" placeholder="What your family calls you" />
      <Field
        label="Phone number, if you like" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={24}
        placeholder="+44 7700 900123"
        hint={phoneOk ? 'People in your circles can see it, so they can call or text you.' : 'Start with + and your country code, so calls and WhatsApp work.'}
      />
      <View style={{ gap: 8 }}>
        <Txt kind="small">Your door</Txt>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {(Object.keys(DOORS) as DoorName[]).map((d) => (
            <Pressable
              key={d} accessibilityRole="radio" accessibilityLabel={d} accessibilityState={{ checked: d === color }} onPress={() => setColor(d)}
              style={{ padding: 3, borderWidth: 2, borderColor: d === color ? c.text : 'transparent', borderRadius: 8 }}>
              <View style={{ width: 32, height: 42, backgroundColor: DOORS[d], borderRadius: 4 }} />
            </Pressable>
          ))}
        </View>
      </View>
      <SignPicker label="Hang something on it" none="Your initials" options={SIGNS} value={sign} onChange={setSign} />
      <Button label={busy ? 'Saving' : action} onPress={save} disabled={busy || !name.trim() || !phoneOk} />
    </>
  );
}
