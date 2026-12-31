import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef, type LngLat } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { offset, type LatLng } from '@/lib/geo';
import { mapStyle } from '@/lib/map-style';
import { font, useColors } from '@/lib/theme';
import { Arch } from './Arch';
import { Flag } from './Flag';
import { Icon } from './Icon';
import type { LiveMapProps, PlacePickerProps } from './map-types';
import { Txt } from './ui';

const at = (p: LatLng): LngLat => [p.lng, p.lat];

/** A circle measured in metres, as a shape the map can fill. */
function disc(centre: LatLng, radiusM: number, kind: 'place' | 'rough'): GeoJSON.Feature {
  const ring = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    return at(offset(centre, Math.cos(a) * radiusM, Math.sin(a) * radiusM));
  });
  return { type: 'Feature', properties: { kind }, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function Discs({ id, shapes }: { id: string; shapes: GeoJSON.Feature[] }) {
  const c = useColors();
  const data = useMemo<GeoJSON.FeatureCollection>(() => ({ type: 'FeatureCollection', features: shapes }), [shapes]);
  return (
    <GeoJSONSource id={id} data={data}>
      <Layer id={`${id}-fill`} type="fill" paint={{ 'fill-color': ['match', ['get', 'kind'], 'place', c.action, c.muted], 'fill-opacity': 0.13 }} />
      <Layer id={`${id}-line`} type="line" paint={{ 'line-color': c.action, 'line-width': 1.2, 'line-opacity': 0.55 }} />
    </GeoJSONSource>
  );
}

const base = { logo: false, compass: false, touchPitch: false, touchRotate: false } as const;

export function NativeMap({ people, places, flags = [], spots = [], fit, focusId, recentre = 0, pad, onPressPerson, onLongPress }: LiveMapProps) {
  const c = useColors();
  const style = useMemo(() => mapStyle(c), [c]);
  const camera = useRef<CameraRef>(null);
  const [ready, setReady] = useState(false);
  const focus = people.find((p) => p.id === focusId);
  const shown = fit ? people.filter((p) => fit.includes(p.id)) : people;
  const who = shown.map((p) => p.id).sort().join();
  const latest = useRef(shown);
  useEffect(() => { latest.current = shown; });

  // Fit everyone when the circle changes or the button is pressed, but not on every small move.
  useEffect(() => {
    const list = latest.current;
    if (!ready || focusId || list.length === 0) return;
    const pts = list.length > 1 ? list : [offset(list[0]!, -400, -400), offset(list[0]!, 400, 400)];
    const lats = pts.map((p) => p.lat);
    const lngs = pts.map((p) => p.lng);
    camera.current?.fitBounds([Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)], {
      padding: { top: pad.top + 62, bottom: pad.bottom + 24, left: 40, right: 74 }, duration: 700,
    });
  }, [ready, focusId, who, recentre, pad.top, pad.bottom]);

  const { lat, lng } = focus ?? {};
  useEffect(() => {
    if (ready && lat != null && lng != null) {
      camera.current?.easeTo({ center: [lng, lat], zoom: 14.5, padding: { top: pad.top, bottom: pad.bottom }, duration: 700 });
    }
  }, [ready, lat, lng, pad.top, pad.bottom]);

  const shapes = useMemo(() => [
    ...places.map((p) => disc(p, p.radiusM, 'place')),
    ...people.filter((p) => p.approximate).map((p) => disc(p, 1100, 'rough')),
  ], [places, people]);

  const start = focus ?? shown[0] ?? places[0] ?? spots[0];
  return (
    <Map
      {...base}
      style={StyleSheet.absoluteFill}
      mapStyle={style}
      attributionPosition={{ bottom: pad.bottom + 6, left: 8 }}
      onLongPress={({ nativeEvent: e }) => onLongPress?.({ lng: e.lngLat[0], lat: e.lngLat[1] })}
      onDidFinishLoadingMap={() => setReady(true)}>
      <Camera ref={camera} initialViewState={start ? { center: at(start), zoom: 13 } : { center: [0, 20], zoom: 1 }} />
      <Discs id="areas" shapes={shapes} />
      {places.map((p) => (
        <Marker key={`place-${p.id}`} id={`place-${p.id}`} lngLat={at(p)} anchor="top">
          <View pointerEvents="none" style={[styles.place, { backgroundColor: c.surface }]}>
            <Icon name={p.icon} size={13} color={c.text} />
            <Txt kind="small" style={styles.placeName}>{p.name}</Txt>
          </View>
        </Marker>
      ))}
      {flags.map((f) => (
        <Marker key={`flag-${f.id}`} id={`flag-${f.id}`} lngLat={at(f)} anchor="bottom">
          <View pointerEvents="none" accessible accessibilityLabel={`Checkpoint ${f.name}${f.done ? ', passed' : ''}`}><Flag color={f.color} done={f.done} /></View>
        </Marker>
      ))}
      {flags.map((f) => (
        <Marker key={`flagname-${f.id}`} id={`flagname-${f.id}`} lngLat={at(f)} anchor="top">
          <View pointerEvents="none" style={[styles.place, { backgroundColor: c.surface }]}><Txt kind="small" numberOfLines={1} style={[styles.placeName, { maxWidth: 120 }]}>{f.name}</Txt></View>
        </Marker>
      ))}
      {spots.map((s) => (
        <Marker key={`spot-${s.id}`} id={`spot-${s.id}`} lngLat={at(s)} anchor="center">
          <View pointerEvents="none" accessible accessibilityLabel={`Meeting point, ${s.name}`} style={[styles.spot, { backgroundColor: c.action, borderColor: c.surface }]}>
            <Icon name="people" size={15} color={c.onAction} />
          </View>
        </Marker>
      ))}
      {[...people].sort((a, b) => b.lat - a.lat).map((p) => (
        <Marker key={p.id} id={p.id} lngLat={at(p)} anchor="bottom" onPress={() => onPressPerson?.(p.id)}>
          <View accessible accessibilityRole="button" accessibilityLabel={`${p.name}. ${p.line}`}>
            <Arch name={p.name} color={p.color} sign={p.sign} light={p.light} size={36} pop />
          </View>
        </Marker>
      ))}
    </Map>
  );
}

/** Drag the map under a fixed pin. */
export function NativePlacePicker({ value, radiusM, onChange }: PlacePickerProps) {
  const c = useColors();
  const style = useMemo(() => mapStyle(c), [c]);
  const camera = useRef<CameraRef>(null);
  const own = useRef(value);
  const [first] = useState(value);

  // Move the map only when the new spot came from outside, such as "Use where I am now".
  useEffect(() => {
    if (value.lat === own.current.lat && value.lng === own.current.lng) return;
    own.current = value;
    camera.current?.easeTo({ center: at(value), duration: 500 });
  }, [value]);

  const shapes = useMemo(() => [disc(value, radiusM, 'place')], [value, radiusM]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Map
        {...base}
        style={StyleSheet.absoluteFill}
        mapStyle={style}
        onRegionDidChange={({ nativeEvent: e }) => {
          if (!e.userInteraction) return;
          own.current = { lng: e.center[0], lat: e.center[1] };
          onChange(own.current);
        }}>
        <Camera ref={camera} initialViewState={{ center: at(first), zoom: 15 }} />
        <Discs id="spot" shapes={shapes} />
      </Map>
      <View pointerEvents="none" style={styles.centre}>
        <View style={[styles.pin, { backgroundColor: c.action, borderColor: c.surface }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, marginTop: 3 },
  spot: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  placeName: { fontFamily: font.medium, fontSize: 12, lineHeight: 16 },
  centre: { position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
});
