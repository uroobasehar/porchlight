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
      style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.soft : 'transparent', borderWidth: 1, borderColor: on ? c.action : c.line }}>
      <Txt color={on ? c.action : c.text} style={{ fontSize: 22, lineHeight: 29 }}>{content}</Txt>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <Txt kind="small" muted>{label}</Txt>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {none && item('none', 'Aa', value === null, none, () => onChange(null))}
        {options.map((o) => item(o, o, value === o, o, () => onChange(o)))}
      </View>
    </View>
  );
}
