import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { doorColor, useColors } from '@/lib/theme';

/** A checkpoint on the map, in its owner's colour. Grey with a tick once it has been passed. */
export function Flag({ color, done, size = 40 }: { color: string; done: boolean; size?: number }) {
  const c = useColors();
  const cloth = done ? c.doorOff : doorColor(color);
  return (
    <Svg width={size} height={size * 1.2} viewBox="0 0 40 48" accessible={false}>
      <Path d="M17 3H35L30 11.5L35 20H17Z" fill={cloth} stroke="#FFFFFF" strokeWidth={3} strokeLinejoin="round" />
      <Rect x={16} y={2} width={8} height={42} rx={4} fill="#FFFFFF" />
      <Rect x={18} y={4} width={4} height={39} rx={2} fill="#14183A" />
      <Circle cx={20} cy={43} r={4} fill="#14183A" stroke="#FFFFFF" strokeWidth={2} />
      <Path d="M22 5H32L28 11.5L32 18H22Z" fill={cloth} />
      {done && <Path d="M23 11.5L25 13.8L28.6 9" stroke="#FFFFFF" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </Svg>
  );
}
