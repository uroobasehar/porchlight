import { View } from 'react-native';
import { useColors } from '@/lib/theme';
import { Txt } from './ui';

export function BatteryLevel({ level, charging }: { level: number | null; charging: boolean | null }) {
  const c = useColors();
  if (level == null) return <View />;
  const pct = Math.round(level * 100);
  const low = pct < 15 && !charging;
  return (
    <View accessible accessibilityLabel={`Battery ${pct} percent${charging ? ', charging' : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Txt kind="small" color={low ? c.alarmText : c.muted}>{pct}%</Txt>
      <View style={{ width: 20, height: 11, borderRadius: 3, borderWidth: 1.5, borderColor: low ? c.alarmText : c.muted, padding: 1 }}>
        <View style={{ height: '100%', width: `${Math.max(8, pct)}%`, borderRadius: 1, backgroundColor: low ? c.alarmText : c.muted }} />
      </View>
    </View>
  );
}
