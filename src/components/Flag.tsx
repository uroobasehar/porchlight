import Svg, { Circle, Path } from 'react-native-svg';
import { personColor, useColors } from '@/lib/theme';

/** A checkpoint on the map, in its owner's colour. Grey once it has been passed. */
export function Flag({ color, done, size = 34 }: { color: string; done: boolean; size?: number }) {
  const c = useColors();
  const cloth = done ? c.off : personColor(color);
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 40 48" accessible={false}>
      <Path d="M20 43V6H35L30.5 12.5L35 19H20" fill={cloth} stroke={c.surface} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M20 43V6H35L30.5 12.5L35 19H20" fill={cloth} stroke={cloth} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={20} cy={43} r={4} fill={cloth} stroke={c.surface} strokeWidth={2} />
    </Svg>
  );
}
