import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { offset } from '@/lib/geo';
import { hasNativeMap } from '@/lib/env';
import { useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { Door } from './Door';
import { DrawnMap, DrawnPlacePicker } from './DrawnMap';
import type { LiveMapProps, MapPerson, PlacePickerProps } from './map-types';
import { Txt } from './ui';

const coord = (p: { lat: number; lng: number }) => ({ latitude: p.lat, longitude: p.lng });

function PersonMarker({ p, onPress }: { p: MapPerson; onPress?: () => void }) {
  // Android copies a marker's view into a picture. Redraw it only when it looks different,
  // because redrawing all the time drains the battery.
  const look = `${p.name}|${p.color}|${p.light}`;
  const [drawn, setDrawn] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDrawn(look), 600);
    return () => clearTimeout(t);
  }, [look]);
  return (
    <Marker
      identifier={p.id}
      coordinate={coord(p)}
      anchor={{ x: 0.5, y: 1 }}
      tracksViewChanges={drawn !== look}
      onPress={onPress}
      zIndex={p.light === 'sos' ? 3 : p.light === 'on' ? 2 : 1}
      accessibilityLabel={`${p.name}. ${p.line}`}>
      <Door name={p.name} color={p.color} light={p.light} size={36} />
    </Marker>
  );
}

function NativeMap({ people, places, focusId, recentre = 0, pad, onPressPerson, onPan }: LiveMapProps) {
  const c = useColors();
  const scheme = useColorScheme();
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const focus = people.find((p) => p.id === focusId);
  const who = useMemo(() => people.map((p) => p.id).sort().join(), [people]);
  const latest = useRef(people);
  useEffect(() => { latest.current = people; });

  // Fit everyone when the circle changes or the button is pressed, but not on every small move.
  useEffect(() => {
    if (!ready || focusId || latest.current.length === 0) return;
    const pts = latest.current.length > 1
      ? latest.current
      : [offset(latest.current[0]!, -400, -400), offset(latest.current[0]!, 400, 400)];
    map.current?.fitToCoordinates(pts.map(coord), {
      edgePadding: { top: 70, right: 50, bottom: 30, left: 50 }, animated: true,
    });
  }, [ready, focusId, who, recentre]);

  const { lat, lng } = focus ?? {};
  useEffect(() => {
    if (ready && lat != null && lng != null) map.current?.animateCamera({ center: { latitude: lat, longitude: lng }, zoom: 15 });
  }, [ready, lat, lng]);

  const start = focus ?? people[0] ?? places[0];
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
      initialRegion={start && { ...coord(start), latitudeDelta: 0.03, longitudeDelta: 0.03 }}
      mapPadding={{ top: pad.top, bottom: pad.bottom, left: 0, right: 0 }}
      onMapReady={() => setReady(true)}
      onPanDrag={onPan}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}>
      {places.map((p) => (
        <Circle key={p.id} center={coord(p)} radius={p.radiusM} strokeWidth={1.5} strokeColor={c.muted} fillColor={c.lampGlow} />
      ))}
      {people.filter((p) => p.approximate).map((p) => (
        <Circle key={`area-${p.id}`} center={coord(p)} radius={1500} strokeWidth={1} strokeColor={c.muted} fillColor="rgba(120, 135, 170, 0.18)" />
      ))}
      {people.map((p) => <PersonMarker key={p.id} p={p} onPress={() => onPressPerson?.(p.id)} />)}
    </MapView>
  );
}

/** Drag the map under a fixed pin. */
function NativePlacePicker({ value, radiusM, onChange }: PlacePickerProps) {
  const c = useColors();
  const scheme = useColorScheme();
  const map = useRef<MapView>(null);
  const own = useRef(value);

  // Move the map only when the new spot came from outside, such as "Use where I am now".
  useEffect(() => {
    if (value.lat === own.current.lat && value.lng === own.current.lng) return;
    own.current = value;
    map.current?.animateCamera({ center: coord(value) });
  }, [value]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle={scheme === 'dark' ? 'dark' : 'light'}
        initialRegion={{ ...coord(value), latitudeDelta: 0.012, longitudeDelta: 0.012 }}
        onRegionChangeComplete={(r) => {
          own.current = { lat: r.latitude, lng: r.longitude };
          onChange(own.current);
        }}
        rotateEnabled={false}
        pitchEnabled={false}>
        <Circle center={coord(value)} radius={radiusM} strokeWidth={2} strokeColor={c.text} fillColor={c.lampGlow} />
      </MapView>
      <View pointerEvents="none" style={styles.centre}>
        <View style={[styles.pin, { backgroundColor: c.text, borderColor: c.surface }]} />
      </View>
    </View>
  );
}

/** Shown instead of streets when a real circle is open but the build has no map key. */
function NoMap() {
  const c = useColors();
  return (
    <View style={[StyleSheet.absoluteFill, styles.noMap, { backgroundColor: c.mapLand }]}>
      <Txt kind="small" muted style={{ textAlign: 'center' }}>
        This build has no Google Maps key, so the map is off. Everything else works. The README has the steps to add one.
      </Txt>
    </View>
  );
}

// Google's map closes the whole app when the key is missing, so never open it without one.
export function LiveMap(props: LiveMapProps) {
  const demo = useStore((s) => s.demo);
  if (hasNativeMap) return <NativeMap {...props} />;
  return demo ? <DrawnMap {...props} /> : <NoMap />;
}

export function PlacePicker(props: PlacePickerProps) {
  const demo = useStore((s) => s.demo);
  if (hasNativeMap) return <NativePlacePicker {...props} />;
  return demo ? <DrawnPlacePicker {...props} /> : <NoMap />;
}

const styles = StyleSheet.create({
  noMap: { alignItems: 'center', justifyContent: 'center', padding: 40 },
  centre: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
});
