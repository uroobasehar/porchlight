import { useId, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Light } from '@/lib/describe';
import { skyAt, useColors } from '@/lib/theme';
import { archPath } from './Arch';
import { Icon } from './Icon';
import { Txt } from './ui';

const STARS = [[24, 40, 1], [38, 24, 1.3], [61, 18, 0.9], [74, 38, 1.2], [50, 52, 0.9], [84, 62, 1], [17, 66, 1.1]] as const;

/** A window onto the sky at a certain hour: where the sun is, or the moon. */
export function Sky({ hour, light, width = 84, mark }: { hour: number; light?: Light; width?: number; mark?: string | null }) {
  const c = useColors();
  const id = useId().replace(/\W/g, '');
  const sky = skyAt(hour);
  const x = 16 + 68 * sky.across;
  const y = 94 - 64 * sky.up;
  const ring = light ? { on: c.lamp, dim: c.lampDim, off: c.off, sos: c.alarm, air: c.action }[light] : null;
  return (
    <Svg width={width} height={width * 1.42} viewBox="-9 -9 118 167.6" accessible={false}>
      <Defs>
        <LinearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={sky.top} /><Stop offset="0.85" stopColor={sky.bottom} /></LinearGradient>
        <ClipPath id={`c${id}`}><Path d={archPath(0, 0, 100, 149, 14)} /></ClipPath>
      </Defs>
      <G clipPath={`url(#c${id})`}>
        <Rect width={100} height={150} fill={`url(#s${id})`} />
        {sky.night && STARS.map(([sx, sy, r]) => <Circle key={sx} cx={sx} cy={sy} r={r} fill="#FFFFFF" opacity={0.8} />)}
        <Circle cx={x} cy={y} r={17} fill={sky.orb} opacity={0.22} />
        <Circle cx={x} cy={y} r={9.5} fill={sky.orb} />
        <Path d="M0 116Q26 104 56 113T100 108V150H0Z" fill={sky.ground} />
        {mark && <SvgText x={50} y={139} textAnchor="middle" fontSize={20} fill="#FFFFFF">{mark}</SvgText>}
        {light === 'off' && <Rect width={100} height={150} fill={c.bg} opacity={0.6} />}
      </G>
      {ring && <Path d={archPath(-6, -6, 112, 161, 19)} fill="none" stroke={ring} strokeWidth={light === 'off' ? 2 : 4} strokeDasharray={light === 'air' ? '10 8' : undefined} strokeLinecap="round" />}
    </Svg>
  );
}

export type Pane = { id: string; title: string; under?: string; hour: number; light?: Light; mark?: string | null };

/** A row of windows, one for each person or place, each showing its own sky. */
export function Arcade({ panes, onPress, onAdd, width = 84 }: { panes: Pane[]; onPress?: (id: string) => void; onAdd?: () => void; width?: number }) {
  const c = useColors();
  const box = (key: string, label: string, press: (() => void) | undefined, picture: ReactNode, title: string, under?: string) => (
    <Pressable
      key={key} accessibilityRole={press ? 'button' : 'image'} accessibilityLabel={label} disabled={!press} onPress={press}
      style={({ pressed }) => ({ width: width + 6, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      {picture}
      <Txt kind="small" numberOfLines={1} style={styles.name}>{title}</Txt>
      {!!under && <Txt kind="tiny" muted numberOfLines={2} style={{ textAlign: 'center' }}>{under}</Txt>}
    </Pressable>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={{ flexGrow: 0 }}>
      {panes.map((p) => box(p.id, `${p.title}${p.under ? `, ${p.under.replace('\n', ', ')}` : ''}`, onPress && (() => onPress(p.id)), <Sky hour={p.hour} light={p.light} mark={p.mark} width={width} />, p.title, p.under))}
      {onAdd && box('add', 'Invite someone', onAdd, (
        <View style={{ width, height: width * 1.42, justifyContent: 'center', alignItems: 'center' }}>
          <Svg width={width} height={width * 1.42} viewBox="-9 -9 118 167.6" style={StyleSheet.absoluteFill}>
            <Path d={archPath(0, 0, 100, 149, 14)} fill="none" stroke={c.muted} strokeWidth={1.6} strokeDasharray="5 6" />
          </Svg>
          <Icon name="plus" color={c.muted} />
        </View>
      ), 'Invite')}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 17, gap: 6 },
  name: { marginTop: 6, maxWidth: '100%' },
});
