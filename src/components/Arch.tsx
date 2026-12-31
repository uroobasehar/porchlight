import Svg, { Path, Text as SvgText } from 'react-native-svg';
import type { Light } from '@/lib/describe';
import { mix } from '@/lib/palettes';
import { font, personColor, useColors } from '@/lib/theme';

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

/** A doorway: round on top, square on the ground. Every person, sky and theme in the app is one. */
export function archPath(x: number, y: number, w: number, h: number, corner: number): string {
  const r = w / 2;
  return `M${x} ${y + r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - corner}a${corner} ${corner} 0 0 1 ${-corner} ${corner}H${x + corner}a${corner} ${corner} 0 0 1 ${-corner} ${-corner}Z`;
}

/**
 * A person. The line around them is their porch light: lamp yellow means live now, faded means a
 * while ago, grey means not sharing, dashed means travelling out of signal. The same thing is always
 * written in words nearby, so nothing depends on the colour alone.
 *
 * `size` is the width of the doorway. `pop` puts it on a card with a point, for use on a map.
 */
export function Arch({ name, color, sign, light, size = 38, pop }: {
  name: string; color: string; sign?: string | null; light?: Light; size?: number; pop?: boolean;
}) {
  const c = useColors();
  const off = light === 'off';
  const fill = off ? mix(personColor(color), c.off, 0.72) : personColor(color);
  const ring = light && { on: c.lamp, dim: c.lampDim, off: c.off, sos: c.alarm, air: c.action }[light];
  const text = initials(name);
  const bottom = pop ? 150 : 138;
  return (
    <Svg width={size * 1.36} height={(size * (bottom + 18)) / 100} viewBox={`-18 -18 136 ${bottom + 18}`} accessible={false}>
      {pop && <Path d={`${archPath(-17, -17, 134, 154, 26)}M38 135L50 149L62 135Z`} fill={c.surface} />}
      <Path d={archPath(0, 0, 100, 120, 15)} fill={fill} />
      {ring && (
        <Path d={archPath(-10, -10, 120, 140, 21)} fill="none" stroke={ring} strokeWidth={off ? 4 : 7} strokeDasharray={light === 'air' ? '15 11' : undefined} strokeLinecap="round" />
      )}
      <SvgText
        x={50} y={sign ? 81 : 80} textAnchor="middle" fontFamily={sign ? undefined : font.medium}
        fontSize={sign ? 50 : text.length > 1 ? 40 : 50} fill="#FFFFFF">
        {sign ?? text}
      </SvgText>
    </Svg>
  );
}
