import { Pressable, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { archPath } from '@/components/Arch';
import { Choice, Page, Panel, Txt } from '@/components/ui';
import { fullPalette } from '@/lib/palettes';
import { font, setLook, THEMES, useColors, useLook, type Mode, type ThemeName } from '@/lib/theme';

/** A small window onto the theme: its page, a list on it, and its own colour. */
function Swatch({ name, dark, on }: { name: ThemeName; dark: boolean; on: boolean }) {
  const c = useColors();
  const p = fullPalette(name, dark);
  return (
    <Svg width={92} height={131} viewBox="-9 -9 118 167.6" accessible={false}>
      <Defs><ClipPath id={`t${name}`}><Path d={archPath(0, 0, 100, 149, 14)} /></ClipPath></Defs>
      <G clipPath={`url(#t${name})`}>
        <Rect width={100} height={150} fill={p.mapLand} />
        <Path d="M-4 66Q34 44 52 60T106 44" stroke={p.mapWater} strokeWidth={15} fill="none" />
        <Path d="M20 -4L46 100M-4 38L104 74" stroke={p.mapRoad} strokeWidth={6} fill="none" />
        <Path d={archPath(42, 28, 18, 22, 3)} fill={p.action} stroke={p.surface} strokeWidth={3.5} />
        <Rect y={84} width={100} height={70} fill={p.bg} />
        <Circle cx={20} cy={101} r={6.5} fill={p.soft} /><Circle cx={20} cy={121} r={6.5} fill={p.soft} />
        <Rect x={33} y={97} width={38} height={4.6} rx={2.3} fill={p.text} /><Rect x={33} y={105} width={52} height={3.4} rx={1.7} fill={p.muted} opacity={0.6} />
        <Rect x={33} y={117} width={30} height={4.6} rx={2.3} fill={p.text} /><Rect x={33} y={125} width={46} height={3.4} rx={1.7} fill={p.muted} opacity={0.6} />
        <Rect y={138} width={100} height={12} fill={p.action} />
      </G>
      <Path d={archPath(on ? -6 : 0, on ? -6 : 0, on ? 112 : 100, on ? 161 : 149, on ? 19 : 14)} fill="none" stroke={on ? c.action : c.line} strokeWidth={on ? 3.5 : 1.5} />
    </Svg>
  );
}

export default function LookScreen() {
  const c = useColors();
  const { theme, mode, units } = useLook();
  return (
    <Page title="Look" close="back" lead="Each theme has a light and a dark side, and colours the map to match.">
      <Choice
        label="Light or dark" value={mode} onChange={(v) => setLook({ mode: v as Mode })}
        options={[{ value: 'auto', label: 'Same as phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 }}>
        {(Object.keys(THEMES) as ThemeName[]).map((name) => {
          const on = name === theme;
          return (
            <Pressable key={name} accessibilityRole="radio" accessibilityLabel={THEMES[name].label} accessibilityState={{ checked: on }} onPress={() => setLook({ theme: name })} style={{ alignItems: 'center', gap: 6, width: '32%' }}>
              <Swatch name={name} dark={c.dark} on={on} />
              <Txt kind="small" color={on ? c.action : c.text} style={{ fontFamily: on ? font.semibold : font.regular }}>{THEMES[name].label}</Txt>
            </Pressable>
          );
        })}
      </View>
      <Panel title="Distances and speed">
        <View style={{ paddingTop: 6 }}>
          <Choice label="Units" value={units} onChange={(v) => setLook({ units: v })} options={[{ value: 'auto', label: 'Usual here' }, { value: 'km', label: 'Kilometres' }, { value: 'mi', label: 'Miles' }]} />
        </View>
      </Panel>
      <Txt kind="small" muted>Two colours stay the same everywhere: yellow means someone is live now, and red means something is wrong.</Txt>
    </Page>
  );
}
