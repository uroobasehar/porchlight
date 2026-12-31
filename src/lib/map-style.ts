import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import type { Colors } from './theme';

/**
 * The street map, drawn in the colours of the current theme. The data is OpenStreetMap's, served
 * free and without a key by OpenFreeMap. Deliberately sparse: roads, water, green, and names.
 */
export function mapStyle(c: Colors): StyleSpecification {
  const width = (stops: [number, number][]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flat()];
  const is = (...classes: string[]) => ['match', ['get', 'class'], classes, true, false];
  const name = ['coalesce', ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  const words = { 'text-color': c.mapLabel, 'text-halo-color': c.mapHalo, 'text-halo-width': 1.4 };
  const road = (id: string, classes: string[], minzoom: number, stops: [number, number][], edge = 0) => {
    const base = { type: 'line', source: 'map', 'source-layer': 'transportation', minzoom, filter: ['all', is(...classes), ['!=', ['get', 'brunnel'], 'tunnel']], layout: round };
    const line = { ...base, id, paint: { 'line-color': c.mapRoad, 'line-width': width(stops) } };
    if (!edge) return [line];
    return [{ ...base, id: `${id}-edge`, paint: { 'line-color': c.mapRoadEdge, 'line-width': width(stops.map(([z, w]) => [z, w + edge])) } }, line];
  };
  const place = (id: string, classes: string[], minzoom: number, maxzoom: number, sizes: [number, number][], bold = false) => ({
    id, type: 'symbol', source: 'map', 'source-layer': 'place', minzoom, maxzoom, filter: is(...classes),
    layout: { 'text-field': name, 'text-font': [bold ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], ...sizes.flat()], 'text-max-width': 8 },
    paint: bold ? { ...words, 'text-color': c.text, 'text-opacity': 0.78 } : words,
  });

  return {
    version: 8,
    name: 'Porchlight',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { map: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.mapLand } },
      { id: 'wood', type: 'fill', source: 'map', 'source-layer': 'landcover', filter: is('wood', 'grass'), paint: { 'fill-color': c.mapGreen, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.35, 12, 0.7] } },
      { id: 'park', type: 'fill', source: 'map', 'source-layer': 'park', paint: { 'fill-color': c.mapGreen, 'fill-opacity': 0.6 } },
      { id: 'green', type: 'fill', source: 'map', 'source-layer': 'landuse', filter: is('cemetery', 'pitch', 'park'), paint: { 'fill-color': c.mapGreen, 'fill-opacity': 0.6 } },
      { id: 'water', type: 'fill', source: 'map', 'source-layer': 'water', paint: { 'fill-color': c.mapWater } },
      { id: 'river', type: 'line', source: 'map', 'source-layer': 'waterway', minzoom: 8, paint: { 'line-color': c.mapWater, 'line-width': width([[8, 0.6], [14, 2.4], [18, 10]]) } },
      { id: 'runway', type: 'line', source: 'map', 'source-layer': 'aeroway', minzoom: 11, filter: is('runway', 'taxiway'), paint: { 'line-color': c.mapRoad, 'line-width': width([[11, 1], [15, 14]]) } },
      { id: 'buildings', type: 'fill', source: 'map', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.mapBuilding, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, 0.8] } },
      { id: 'rail', type: 'line', source: 'map', 'source-layer': 'transportation', minzoom: 11, filter: is('rail', 'transit'), paint: { 'line-color': c.mapRoadEdge, 'line-width': width([[11, 0.8], [18, 3]]) } },
      ...road('path', ['path', 'track', 'service'], 14.5, [[14, 0.6], [18, 5]]),
      ...road('street', ['minor'], 12.5, [[12, 0.6], [14, 2.6], [18, 15]], 1),
      ...road('avenue', ['secondary', 'tertiary'], 9.5, [[9, 0.6], [13, 2.8], [18, 20]], 1.2),
      ...road('main', ['primary', 'trunk'], 7, [[7, 0.7], [13, 4], [18, 24]], 1.4),
      ...road('motorway', ['motorway'], 5, [[5, 0.7], [13, 5], [18, 28]], 1.6),
      { id: 'border', type: 'line', source: 'map', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.mapLabel, 'line-opacity': 0.5, 'line-width': width([[2, 0.6], [10, 1.6]]), 'line-dasharray': [3, 2] } },
      { id: 'street-name', type: 'symbol', source: 'map', 'source-layer': 'transportation_name', minzoom: 13.5, layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: words },
      { id: 'airport', type: 'symbol', source: 'map', 'source-layer': 'aerodrome_label', minzoom: 9, filter: ['has', 'iata'], layout: { 'text-field': ['concat', name, ' (', ['get', 'iata'], ')'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 9 }, paint: words },
      place('area', ['suburb', 'neighbourhood', 'quarter'], 12.5, 17, [[12, 10.5], [16, 13]]),
      place('village', ['village', 'hamlet'], 11, 17, [[11, 10.5], [15, 13]]),
      place('town', ['town'], 8, 16, [[8, 10.5], [14, 15]]),
      place('city', ['city'], 4, 14, [[4, 11], [12, 18]], true),
      place('country', ['country'], 1.5, 7, [[2, 10.5], [6, 16]], true),
    ],
  } as unknown as StyleSpecification;
}
