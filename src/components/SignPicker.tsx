import { Pressable, View } from 'react-native';
import { useColors } from '@/lib/theme';
import { Txt } from './ui';

/** Pick an emoji. With `none`, the first choice clears it. */
export function SignPicker({ label, options, value, onChange, none }: {
  label: string; options: string[]; value: string | null; onChange: (v: string | null) => void; none?: string;
}) {
  const c = useColors();
  const item = (key: string, content: string, on: boolean, name: string, pick: () => void) => (
    <Pressable
      key={key} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ checked: on }} onPress={pick}
      style={{ width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.action : c.sunken }}>
      <Txt color={on ? c.onAction : c.text} style={{ fontSize: 24, lineHeight: 32 }}>{content}</Txt>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <Txt kind="small">{label}</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {none && item('none', 'Aa', value === null, none, () => onChange(null))}
        {options.map((o) => item(o, o, value === o, o, () => onChange(o)))}
      </View>
    </View>
  );
}
