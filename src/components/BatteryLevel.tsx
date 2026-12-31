import { useColors } from '@/lib/theme';
import { Txt } from './ui';

export function BatteryLevel({ level, charging }: { level: number | null; charging: boolean | null }) {
  const c = useColors();
  if (level == null) return null;
  const pct = Math.round(level * 100);
  const low = pct < 15 && !charging;
  return (
    <Txt kind="tiny" color={low ? c.alarmText : c.muted} accessibilityLabel={`Battery ${pct} percent${charging ? ', charging' : ''}`}>
      {charging ? '⚡︎' : ''}{pct}%
    </Txt>
  );
}
