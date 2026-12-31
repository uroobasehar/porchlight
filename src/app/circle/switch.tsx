import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Arch } from '@/components/Arch';
import { Icon } from '@/components/Icon';
import { Button, goBack, Page, Txt } from '@/components/ui';
import { describe } from '@/lib/describe';
import { useNow, useStore } from '@/lib/store';
import { useColors } from '@/lib/theme';

export default function SwitchCircle() {
  const c = useColors();
  const now = useNow();
  const circles = useStore((s) => s.data.circles);
  const current = useStore((s) => s.circleId);
  const select = useStore((s) => s.selectCircle);
  return (
    <Page title="Your circles" close="close">
      <View style={{ gap: 12 }}>
        {circles.map((x) => (
          <Pressable
            key={x.id} accessibilityRole="button" accessibilityLabel={`${x.name}, ${x.members.length} people`} accessibilityState={{ selected: x.id === current }}
            onPress={() => { select(x.id); goBack(); }}
            style={({ pressed }) => ({ borderRadius: 20, padding: 16, gap: 12, borderWidth: 1.5, borderColor: x.id === current ? c.action : c.line, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Txt style={{ fontSize: 22, lineHeight: 30 }}>{x.emoji}</Txt>
              <Txt kind="heading" style={{ flex: 1 }}>{x.name}</Txt>
              {x.id === current && <Icon name="check" color={c.action} />}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
              {x.members.slice(0, 7).map((m) => <Arch key={m.userId} name={m.name} color={m.color} sign={m.sign} light={describe(m, x, now).light} size={25} />)}
              {x.members.length > 7 && <Txt muted style={{ alignSelf: 'center', marginLeft: 6 }}>and {x.members.length - 7} more</Txt>}
            </View>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <Button label="Create a circle" icon="plus" onPress={() => router.replace('/circle/new')} />
        <Button label="Join with a code" icon="ticket" kind="quiet" onPress={() => router.replace('/circle/join')} />
      </View>
    </Page>
  );
}
