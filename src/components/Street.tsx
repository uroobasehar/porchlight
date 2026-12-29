import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { Light } from '@/lib/describe';
import { doorColor, font, skyAt, useColors, type Sky } from '@/lib/theme';
import { initials } from './Door';
import { Txt } from './ui';

export type Neighbour = { id: string; name: string; color: string; sign?: string | null; light: Light; atHome?: boolean };

const HOUSE_W = 92;
const HOUSE_H = 150;

/** Changes with the clock, so the street looks like it does outside. */
export function useSky(): Sky {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const t = setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => clearInterval(t);
  }, []);
  return skyAt(hour);
}

// Each house gets a shape from its owner's name, so it's always the same house.
const shape = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

const ROOFS = [
  'M2 46L46 8L90 46Z', // gable
  'M4 46L16 16H76L88 46Z', // mansard
  'M4 46V26H20V16H34V6H58V16H72V26H88V46Z', // stepped, like a canal house
  'M4 46V30Q46 -6 88 30V46Z', // rounded
];

function House({ n }: { n: Neighbour }) {
  const c = useColors();
  const seed = shape(n.id);
  const off = n.light === 'off';
  const wall = off ? c.doorOff : doorColor(n.color);
  const lit = { on: '#FFE08A', dim: '#CDB98A', off: '#4B5278', sos: '#FFB4A8' }[n.light];
  const roof = ROOFS[seed % ROOFS.length]!;
  const smoke = n.atHome && n.light === 'on';
  return (
    <Svg width={HOUSE_W} height={HOUSE_H + 24} viewBox="0 -24 92 174">
      <Rect x={66} y={6} width={11} height={30} fill="#2A2347" opacity={0.75} />
      {smoke && (
        <G fill="#FFFFFF" opacity={0.75}>
          <Circle cx={73} cy={1} r={4} /><Circle cx={79} cy={-6} r={5} /><Circle cx={86} cy={-14} r={6.5} />
        </G>
      )}
      <Path d={roof} fill="#2A2347" opacity={0.88} />
      <Rect x={6} y={44} width={80} height={106} fill={wall} />
      <Rect x={6} y={44} width={80} height={7} fill="#000000" opacity={0.14} />
      {[14, 53].map((x) => (
        <G key={x}>
          <Rect x={x} y={60} width={25} height={28} rx={2} fill={lit} />
          <Path d={`M${x + 12.5} 60V88M${x} 74H${x + 25}`} stroke={wall} strokeWidth={3} />
        </G>
      ))}
      <Rect x={33} y={97} width={27} height={53} rx={3} fill="#FFFFFF" opacity={off ? 0.5 : 0.95} />
      <SvgText x={46.5} y={n.sign ? 129 : 131} textAnchor="middle" fontFamily={n.sign ? undefined : font.black} fontWeight="900" fontSize={n.sign ? 16 : 19} fill={wall}>
        {n.sign ?? initials(n.name)}
      </SvgText>
      <Circle cx={55} cy={136} r={1.8} fill={wall} />
      {(n.light === 'on' || n.light === 'sos') && <Circle cx={69} cy={106} r={13} fill={n.light === 'sos' ? 'rgba(216,30,58,0.45)' : 'rgba(255,200,60,0.5)'} />}
      <Circle cx={69} cy={106} r={5.5} fill={n.light === 'off' ? '#4B5278' : n.light === 'sos' ? c.alarm : n.light === 'dim' ? c.lampDim : '#FFD23F'} stroke="#FFFFFF" strokeWidth={1.5} />
    </Svg>
  );
}

const STARS = [[24, 22, 1.4], [68, 58, 1], [112, 30, 1.8], [150, 74, 1], [196, 18, 1.2], [230, 52, 1.6], [262, 88, 1], [300, 34, 1.3], [344, 66, 1.7], [372, 20, 1], [52, 98, 1.1], [180, 108, 1]];

function SkyBackdrop({ sky, width, height }: { sky: Sky; width: number; height: number }) {
  const dark = sky.name === 'night' || sky.name === 'dusk';
  return (
    <Svg width={width} height={height} viewBox={`0 0 400 ${(400 / width) * height}`} preserveAspectRatio="xMidYMin slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sky.stops[0]} /><Stop offset="0.6" stopColor={sky.stops[1]} /><Stop offset="1" stopColor={sky.stops[2]} />
        </LinearGradient>
      </Defs>
      <Rect width={400} height={(400 / width) * height} fill="url(#sky)" />
      {dark && STARS.map(([x, y, r]) => <Circle key={`${x}`} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={sky.name === 'night' ? 0.95 : 0.6} />)}
      {sky.name === 'night' && <G><Circle cx={330} cy={70} r={24} fill="#FFF3C4" /><Circle cx={341} cy={62} r={21} fill={sky.stops[0]} /></G>}
      {sky.name === 'day' && <G><Circle cx={334} cy={64} r={34} fill="#FFE27A" opacity={0.45} /><Circle cx={334} cy={64} r={23} fill="#FFD02E" /></G>}
      {(sky.name === 'dawn' || sky.name === 'dusk') && <Circle cx={300} cy={(400 / width) * height - 120} r={40} fill="#FFE08A" opacity={0.9} />}
      {!dark && (
        <G fill="#FFFFFF" opacity={0.85}>
          <Ellipse cx={92} cy={60} rx={34} ry={11} /><Ellipse cx={76} cy={52} rx={16} ry={12} /><Ellipse cx={102} cy={48} rx={19} ry={15} />
          <Ellipse cx={226} cy={96} rx={26} ry={8} /><Ellipse cx={236} cy={89} rx={13} ry={10} />
        </G>
      )}
      <G transform={`translate(0 ${(400 / width) * height - 112})`}>
        <Path d="M0 60Q60 14 130 46T270 34T400 52V130H0Z" fill={sky.hills} opacity={0.75} />
      </G>
    </Svg>
  );
}

/**
 * The circle as a street. Everyone gets a house in their own colour; its windows are lit when
 * their location is live, and the chimney smokes when they're home. Pass `onAdd` to end the
 * street with an empty plot for the next person.
 */
export function Street({ people, height = 300, onPress, onAdd, children, top = 0 }: {
  people: Neighbour[]; height?: number; onPress?: (id: string) => void; onAdd?: () => void; children?: ReactNode; top?: number;
}) {
  const c = useColors();
  const sky = useSky();
  const { width } = useWindowDimensions();
  const [w, setW] = useState(width || 390);
  return (
    <View style={{ height, overflow: 'hidden' }} onLayout={(e) => { if (e.nativeEvent.layout.width > 0) setW(e.nativeEvent.layout.width); }}>
      <SkyBackdrop sky={sky} width={w} height={height} />
      <View style={{ position: 'absolute', left: 0, right: 0, top, zIndex: 1 }}>{children}</View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 34, backgroundColor: c.road }}>
        <View style={{ height: 8, backgroundColor: c.pavement }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.row} contentContainerStyle={styles.rowInner}>
        {people.map((n) => (
          <Pressable
            key={n.id} accessibilityRole={onPress ? 'button' : 'image'} accessibilityLabel={`${n.name}’s house`} disabled={!onPress}
            onPress={() => onPress?.(n.id)} style={({ pressed }) => [styles.lot, pressed && { transform: [{ translateY: -4 }] }]}>
            <House n={n} />
            <Txt kind="small" numberOfLines={1} color="#FFFFFF" style={styles.name}>{n.name}</Txt>
          </Pressable>
        ))}
        {onAdd && (
          <Pressable accessibilityRole="button" accessibilityLabel="Invite someone to this street" onPress={onAdd} style={styles.lot}>
            <View style={[styles.plot, { borderColor: sky.ink }]}><Txt kind="title" color={sky.ink}>+</Txt></View>
            <Txt kind="small" color="#FFFFFF" style={styles.name}>Invite</Txt>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, bottom: 3 },
  rowInner: { paddingHorizontal: 14, gap: 4, alignItems: 'flex-end' },
  lot: { alignItems: 'center', width: HOUSE_W + 2 },
  plot: { width: 74, height: 84, borderWidth: 2.5, borderStyle: 'dashed', borderRadius: 8, borderBottomWidth: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.semibold, marginTop: 5, lineHeight: 21, maxWidth: HOUSE_W },
});
