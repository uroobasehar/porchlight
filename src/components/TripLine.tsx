import { View } from 'react-native';
import { clock } from '@/lib/describe';
import { distanceM, formatDistance, type LatLng } from '@/lib/geo';
import { font, useColors } from '@/lib/theme';
import type { Checkpoint, Journey, Place } from '@/lib/types';
import { Icon } from './Icon';
import { IconButton, Txt } from './ui';

/** Passed ones first, in the order they were passed. The rest nearest first. */
export function inOrder(points: Checkpoint[], here: LatLng | null): Checkpoint[] {
  const done = points.filter((p) => p.passedAt && !p.armed).sort((a, b) => a.passedAt!.localeCompare(b.passedAt!));
  const ahead = points.filter((p) => !(p.passedAt && !p.armed));
  return [...done, ...(here ? ahead.sort((a, b) => distanceM(here, a) - distanceM(here, b)) : ahead)];
}

/** The way ahead, drawn as a line of stops with the destination at the end. */
export function TripLine({ points, journey, place, here, onRemove }: {
  points: Checkpoint[]; journey?: Journey; place?: Place; here: LatLng | null; onRemove?: (p: Checkpoint) => void;
}) {
  const c = useColors();
  const stops = [
    ...inOrder(points, here).map((p) => {
      const done = !!p.passedAt && !p.armed;
      const far = here ? `${formatDistance(distanceM(here, p))} away` : null;
      return {
        key: p.id, name: p.name, done, end: false, point: p as Checkpoint | null,
        detail: [done ? `Passed at ${clock(p.passedAt!)}` : !p.armed ? 'Switches on once you’ve driven away' : far, p.everyTime ? 'every time' : null].filter(Boolean).join(', '),
      };
    }),
    ...(place ? [{
      key: 'end', name: place.name, done: false, end: true, point: null,
      detail: [here ? `${formatDistance(distanceM(here, place))} to go` : null, journey?.dueAt ? `due by ${clock(journey.dueAt)}` : null].filter(Boolean).join(', '),
    }] : []),
  ];
  return (
    <View style={{ paddingVertical: 8 }}>
      {stops.map((s, i) => (
        <View key={s.key} style={{ flexDirection: 'row', gap: 12, minHeight: 60 }}>
          <View style={{ width: 28, alignItems: 'center' }}>
            <View style={{ width: 2, height: 13, backgroundColor: i === 0 ? 'transparent' : s.done ? c.action : c.line }} />
            <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? c.action : s.end ? c.text : 'transparent', borderWidth: s.done || s.end ? 0 : 2, borderColor: c.action }}>
              {s.done && <Icon name="check" size={13} color={c.onAction} />}
              {s.end && <Icon name={place!.icon} size={12} color={c.bg} />}
            </View>
            <View style={{ width: 2, flex: 1, backgroundColor: i === stops.length - 1 ? 'transparent' : s.done && stops[i + 1]?.done ? c.action : c.line }} />
          </View>
          <View style={{ flex: 1, paddingTop: 12 }}>
            <Txt muted={s.done} style={{ fontFamily: font.medium }}>{s.name}</Txt>
            {!!s.detail && <Txt kind="small" muted>{s.detail}</Txt>}
          </View>
          {onRemove && s.point && <IconButton icon="close" label={`Remove ${s.name}`} onPress={() => onRemove(s.point!)} />}
        </View>
      ))}
    </View>
  );
}
