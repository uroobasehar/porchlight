import { hasNativeMap } from '@/lib/env';
import { useStore } from '@/lib/store';
import { DrawnMap, DrawnPlacePicker } from './DrawnMap';
import type { LiveMapProps, PlacePickerProps } from './map-types';
import { Txt } from './ui';

// Loaded only in real builds. Expo Go doesn't contain the map library, and importing it there fails.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const native = hasNativeMap ? (require('./NativeMap') as typeof import('./NativeMap')) : null;

const NEEDS_BUILD = 'Expo Go can’t show the real map. Install the app itself to see it.';

export function LiveMap(props: LiveMapProps) {
  const demo = useStore((s) => s.demo);
  if (native) return <native.NativeMap {...props} />;
  return demo ? <DrawnMap {...props} /> : <Txt muted style={{ padding: 40, textAlign: 'center' }}>{NEEDS_BUILD}</Txt>;
}

export function PlacePicker(props: PlacePickerProps) {
  const demo = useStore((s) => s.demo);
  if (native) return <native.NativePlacePicker {...props} />;
  return demo ? <DrawnPlacePicker {...props} /> : <Txt muted style={{ padding: 40, textAlign: 'center' }}>{NEEDS_BUILD}</Txt>;
}
