import type { Light } from '@/lib/describe';
import type { LatLng } from '@/lib/geo';
import type { PlaceIcon } from '@/lib/types';

export type MapPerson = LatLng & {
  id: string; name: string; color: string; sign: string | null; light: Light; line: string; approximate: boolean;
};
export type MapPlace = LatLng & { id: string; name: string; radiusM: number; icon: PlaceIcon };

export type MapFlag = LatLng & { id: string; name: string; color: string; done: boolean };

export type MapSpot = LatLng & { id: string; name: string };

export type LiveMapProps = {
  flags?: MapFlag[];
  people: MapPerson[];
  places: MapPlace[];
  /** Who has to be in view. Everyone, if left out. */
  fit?: string[];
  /** Somewhere to meet. */
  spots?: MapSpot[];
  /** Follow this person. When null, the map fits everyone. */
  focusId?: string | null;
  /** Changing this number re-centres the map. */
  recentre?: number;
  /** Space covered by panels, so people aren't hidden behind them. */
  pad: { top: number; bottom: number };
  onPressPerson?: (id: string) => void;
  /** Real map only. */
  onLongPress?: (p: LatLng) => void;
};

export type PlacePickerProps = { value: LatLng; radiusM: number; onChange: (p: LatLng) => void };
