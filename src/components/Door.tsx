import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Light } from '@/lib/describe';
import { doorColor, font, useColors } from '@/lib/theme';

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/**
 * A person, shown as their front door. The porch lamp and the window above the door say how
 * fresh their location is: glowing = live, dim = a while ago, dark = off. The same thing is
 * always written out in words nearby, so nothing depends on seeing the colour.
 *
 * Drawn on a 100-wide door. `size` is the width of the door in points. `pop` adds a white edge,
 * for use on top of a map.
 */
export function Door({ name, color, sign, light, size = 38, pop }: {
  name: string; color: string; sign?: string | null; light?: Light; size?: number; pop?: boolean;
}) {
  const c = useColors();
  const door = light === 'off' ? c.doorOff : doorColor(color);
  const glass = light === 'sos' ? '#FFB4A8' : light === 'dim' ? '#E6DABB' : light === 'off' ? 'rgba(255,255,255,0.28)' : '#FFE29A';
  const text = initials(name);
  return (
    <Svg width={size * 1.36} height={size * 1.46} viewBox="-18 -8 136 146" accessible={false}>
      {pop && <Rect x={-6} y={-6} width={112} height={144} rx={15} fill="#FFFFFF" />}
      <Rect width={100} height={134} rx={10} fill={door} />
      <Path d="M16 48A34 34 0 0 1 84 48Z" fill={glass} />
      <Path d="M50 48V14M50 48L26 24M50 48L74 24" stroke={door} strokeWidth={5} />
      <SvgText
        x={50} y={sign ? 106 : 109} textAnchor="middle" fontFamily={sign ? undefined : font.bold} fontWeight="700"
        fontSize={sign ? 44 : text.length > 1 ? 42 : 54} fill="#FFFFFF">
        {sign ?? text}
      </SvgText>
      <Circle cx={89} cy={86} r={5} fill="#FFE9B8" />
      {light === 'on' && <Circle cx={99} cy={11} r={19} fill={c.lampGlow} />}
      {light && (
        <Circle
          cx={99} cy={11} r={12} strokeWidth={5}
          stroke={light === 'off' ? c.lampOff : pop ? '#FFFFFF' : c.surface}
          fill={{ on: c.lamp, dim: c.lampDim, off: c.surface, sos: c.alarm }[light]}
        />
      )}
    </Svg>
  );
}
