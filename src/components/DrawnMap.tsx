/**
 * Draws the demo's invented town without any map service, for the browser preview and Expo Go.
 * It never shows real streets, so LiveMap.tsx only uses it for the demo family.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { MAIN_ROADS, PARKS, RIVER, SIDE_ROADS, TOWN_CENTRE, type Pt } from '@/lib/demo-town';
import { distanceM, offset, toMetres } from '@/lib/geo';
import { font, useColors, type Colors } from '@/lib/theme';
import { Arch } from './Arch';
import { Flag } from './Flag';
import { Icon } from './Icon';
import { Txt } from './ui';
import type { LiveMapProps, PlacePickerProps } from './map-types';

type Cam = { x: number; y: number; mpp: number }; // centre in metres, metres per pixel
type Size = { w: number; h: number };

const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${-y}`).join('');

const townPaths = {
  river: line(RIVER),
  parks: PARKS.map((p) => `${line(p)}Z`).join(''),
  side: SIDE_ROADS.map(line).join(''),
  main: MAIN_ROADS.map((r) => line(r.path)).join(''),
};

function Town({ cam, size, c, children }: { cam: Cam; size: Size; c: Colors; children?: ReactNode }) {
  const s = 1 / cam.mpp;
  return (
    <Svg width={size.w} height={size.h} style={{ backgroundColor: c.mapLand }}>
      <G transform={`translate(${size.w / 2} ${size.h / 2}) scale(${s}) translate(${-cam.x} ${cam.y})`}>
        <Path d={townPaths.parks} fill={c.mapGreen} />
        <Path d={townPaths.river} stroke={c.mapWater} strokeWidth={130} fill="none" strokeLinejoin="round" />
        <Path d={townPaths.side} stroke={c.mapRoadEdge} strokeWidth={26} fill="none" strokeLinejoin="round" />
        <Path d={townPaths.main} stroke={c.mapRoadEdge} strokeWidth={46} fill="none" strokeLinejoin="round" />
        <Path d={townPaths.side} stroke={c.mapRoad} strokeWidth={20} fill="none" strokeLinejoin="round" />
        <Path d={townPaths.main} stroke={c.mapRoad} strokeWidth={38} fill="none" strokeLinejoin="round" />
        {children}
        <SvgText x={-1180} y={-275} fill={c.mapLabel} fontSize={11 * cam.mpp} fontFamily={font.medium}>Mill Road</SvgText>
        <SvgText x={840} y={-195} fill={c.mapLabel} fontSize={11 * cam.mpp} fontFamily={font.medium}>Mill Road</SvgText>
        <SvgText x={55} y={640} fill={c.mapLabel} fontSize={11 * cam.mpp} fontFamily={font.medium}>High Street</SvgText>
        <SvgText x={820} y={760} fill={c.mapLabel} fontSize={11 * cam.mpp} fontFamily={font.medium}>Station Road</SvgText>
      </G>
    </Svg>
  );
}

function useCamera(target: Cam) {
  const [cam, setCam] = useState(target);
  const ref = useRef(target);
  const { x, y, mpp } = target;
  useEffect(() => {
    let frame = 0;
    const from = ref.current;
    let calm = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => { calm = on; });
    const t0 = performance.now();
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, (t - t0) / 450);
      const e = 1 - (1 - k) ** 3;
      ref.current = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e, mpp: from.mpp + (mpp - from.mpp) * e };
      setCam(ref.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [x, y, mpp]);
  const jump = (next: Cam) => { ref.current = next; setCam(next); };
  return { cam, ref, jump };
}

function createDrag() {
  let get = (): Cam => ({ x: 0, y: 0, mpp: 1 });
  let move = (_: Cam) => {};
  let start = get();
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.hypot(g.dx, g.dy) > 5,
    onPanResponderGrant: () => { start = get(); },
    onPanResponderMove: (_, g) => move({ ...start, x: start.x - g.dx * start.mpp, y: start.y + g.dy * start.mpp }),
  });
  return { handlers: pan.panHandlers, use(g: () => Cam, m: (c: Cam) => void) { get = g; move = m; } };
}

function useDrag(get: () => Cam, move: (c: Cam) => void) {
  const [drag] = useState(createDrag);
  useEffect(() => drag.use(get, move));
  return drag.handlers;
}

export function DrawnMap({ people: everyone, places, flags = [], spots = [], focusId, recentre = 0, pad, onPressPerson }: LiveMapProps) {
  const c = useColors();
  const [size, setSize] = useState<Size>({ w: 390, h: 700 });
  // The drawing ends at the edge of town.
  const people = everyone.filter((p) => distanceM(TOWN_CENTRE, p) < 4000);
  const focus = people.find((p) => p.id === focusId);
  const who = people.map((p) => p.id).sort().join();

  const fit = (): Cam => {
    const h = Math.max(140, size.h - pad.top - pad.bottom);
    const shift = (mpp: number) => ((pad.bottom - pad.top) / 2) * mpp;
    if (focus) {
      const m = toMetres(TOWN_CENTRE, focus);
      return { x: m.x, y: m.y - shift(2.6), mpp: 2.6 };
    }
    const pts = people.map((p) => toMetres(TOWN_CENTRE, p));
    if (!pts.length) return { x: 0, y: -shift(4), mpp: 4 };
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const mpp = Math.min(9, Math.max(2.6, (x1 - x0) / (size.w - 150), (y1 - y0) / (h - 100)));
    return { x: (x0 + x1) / 2 + 17 * mpp, y: (y0 + y1) / 2 - shift(mpp) + 18 * mpp, mpp };
  };

  // Re-fit when the circle, the focused person or the space changes, but not on everyone's small moves.
  const key = [who, recentre, focus?.lat, focus?.lng, size.w, size.h, pad.top, pad.bottom].join('|');
  const [fitted, setFitted] = useState({ key: '', cam: { x: 0, y: -400, mpp: 5 } });
  if (fitted.key !== key) setFitted({ key, cam: fit() });
  const { cam, ref, jump } = useCamera(fitted.cam);
  const drag = useDrag(() => ref.current, jump);

  const px = (p: { lat: number; lng: number }) => {
    const m = toMetres(TOWN_CENTRE, p);
    return { left: size.w / 2 + (m.x - cam.x) / cam.mpp, top: size.h / 2 - (m.y - cam.y) / cam.mpp };
  };

  return (
    <View
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      {...drag}>
      <Town cam={cam} size={size} c={c}>
        {places.map((p) => {
          const m = toMetres(TOWN_CENTRE, p);
          return (
            <G key={p.id}>
              <Circle cx={m.x} cy={-m.y} r={p.radiusM} fill={c.action} fillOpacity={0.13} stroke={c.action} strokeOpacity={0.55} strokeWidth={1.2 * cam.mpp} />
              <SvgText x={m.x} y={-m.y + 13 * cam.mpp} textAnchor="middle" fill={c.muted} fontSize={12 * cam.mpp} fontFamily={font.medium}>{p.name}</SvgText>
            </G>
          );
        })}
        {people.filter((p) => p.approximate).map((p) => {
          const m = toMetres(TOWN_CENTRE, p);
          return <Circle key={p.id} cx={m.x} cy={-m.y} r={650} fill={c.muted} fillOpacity={0.14} stroke={c.muted} strokeWidth={cam.mpp} />;
        })}
      </Town>
      {flags.map((f) => (
        <View key={f.id} pointerEvents="none" accessibilityLabel={`Checkpoint ${f.name}${f.done ? ', passed' : ''}`} style={[styles.flag, px(f)]}>
          <Flag color={f.color} done={f.done} />
          <View style={[styles.flagName, { backgroundColor: c.surface }]}><Txt kind="small" numberOfLines={1} style={{ fontFamily: font.medium, fontSize: 12, lineHeight: 16 }}>{f.name}</Txt></View>
        </View>
      ))}
      {spots.map((s) => (
        <View key={s.id} pointerEvents="none" accessibilityLabel={`Meeting point, ${s.name}`} style={[styles.spot, { backgroundColor: c.action, borderColor: c.surface }, px(s)]}>
          <Icon name="people" size={15} color={c.onAction} />
        </View>
      ))}
      {[...people].sort((a, b) => b.lat - a.lat).map((p) => (
        <Pressable
          key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}. ${p.line}`}
          onPress={() => onPressPerson?.(p.id)}
          style={[styles.marker, px(p)]}>
          <Arch name={p.name} color={p.color} sign={p.sign} light={p.light} size={36} pop />
        </Pressable>
      ))}
    </View>
  );
}

export function DrawnPlacePicker({ value, radiusM, onChange }: PlacePickerProps) {
  const c = useColors();
  const [size, setSize] = useState<Size>({ w: 350, h: 260 });
  const m = toMetres(TOWN_CENTRE, value);
  const cam: Cam = { x: m.x, y: m.y, mpp: Math.max(3, (radiusM * 2.6) / size.h) };
  const drag = useDrag(() => cam, (next) => onChange(offset(TOWN_CENTRE, next.x, next.y)));
  return (
    <View style={StyleSheet.absoluteFill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} {...drag}>
      <Town cam={cam} size={size} c={c}>
        <Circle cx={m.x} cy={-m.y} r={radiusM} fill={c.action} fillOpacity={0.13} stroke={c.action} strokeWidth={1.4 * cam.mpp} />
        <Circle cx={m.x} cy={-m.y} r={7 * cam.mpp} fill={c.action} stroke={c.surface} strokeWidth={3 * cam.mpp} />
      </Town>
    </View>
  );
}

const styles = StyleSheet.create({
  flag: { position: 'absolute', alignItems: 'center', width: 120, transform: [{ translateX: '-50%' }, { translateY: -44 }] },
  flagName: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, maxWidth: 120 },
  spot: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: '-50%' }, { translateY: '-50%' }] },
  marker: { position: 'absolute', transform: [{ translateX: '-50%' }, { translateY: '-100%' }] },
});
