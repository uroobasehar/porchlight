import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Light } from '@/lib/describe';
import { doorColor, font, useColors } from '@/lib/theme';

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/**
 * A person, shown as their front door. The porch lamp and the window above the door say how
 * fresh their location is: glowing = live, dim = a while ago, dark = off. The same thing is
 * always written out in words nearby, so nothing depends on seeing the colour.
 *
 * Drawn on a 100-wide door. `size` is the width of the door in points.
 */
export function Door({ name, color, light, size = 38 }: { name: string; color: string; light?: Light; size?: number }) {
  const c = useColors();
  const door = light === 'off' ? c.doorOff : doorColor(color);
  const glass = light === 'sos' ? '#FFB4A8' : light === 'dim' ? '#E6DABB' : light === 'off' ? 'rgba(255,255,255,0.28)' : '#FFE29A';
  const text = initials(name);
  return (
    <Svg width={size * 1.36} height={size * 1.42} viewBox="-18 -8 136 142" accessible={false}>
      <Rect width={100} height={134} rx={9} fill={door} />
      <Path d="M16 48A34 34 0 0 1 84 48Z" fill={glass} />
      <Path d="M50 48V14M50 48L26 24M50 48L74 24" stroke={door} strokeWidth={5} />
      <SvgText x={50} y={108} textAnchor="middle" fontFamily={font.bold} fontWeight="700" fontSize={text.length > 1 ? 40 : 50} fill="#FFFFFF">{text}</SvgText>
      <Circle cx={89} cy={86} r={5} fill="#FFE9B8" />
      {light === 'on' && <Circle cx={99} cy={11} r={19} fill={c.lampGlow} />}
      {light && (
        <Circle
          cx={99} cy={11} r={11} strokeWidth={5}
          stroke={light === 'off' ? c.lampOff : c.surface}
          fill={{ on: c.lamp, dim: c.lampDim, off: c.surface, sos: c.alarm }[light]}
        />
      )}
    </Svg>
  );
}
