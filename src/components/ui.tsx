import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BLOCK, BLOCK_INK, font, useColors, type BlockName } from '@/lib/theme';
import { Icon, type IconName } from './Icon';

type Kind = 'title' | 'heading' | 'body' | 'strong' | 'small';
const type = StyleSheet.create({
  title: { fontFamily: font.black, fontSize: 34, lineHeight: 38, letterSpacing: -0.5 },
  heading: { fontFamily: font.bold, fontSize: 21, lineHeight: 26 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
});

export function Txt({ kind = 'body', muted, color, style, ...rest }: TextProps & { kind?: Kind; muted?: boolean; color?: string }) {
  const c = useColors();
  const heading = kind === 'title' || kind === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={1.6}
      style={[type[kind], { color: color ?? (muted ? c.muted : c.text) }, style]}
      {...rest}
    />
  );
}

export function Button({ label, onPress, icon, kind = 'primary', disabled, style }: {
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'quiet' | 'danger' | 'alarm'; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const look = {
    primary: { bg: c.action, fg: c.onAction },
    quiet: { bg: c.sunken, fg: c.text },
    danger: { bg: c.alarmSoft, fg: c.alarmText },
    alarm: { bg: c.alarm, fg: c.onAlarm },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: look.bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {icon && <Icon name={icon} size={19} color={look.fg} />}
      <Txt kind="strong" color={look.fg}>{label}</Txt>
    </Pressable>
  );
}

/** A bright tile for one of the main actions. */
export function Tile({ icon, label, block, onPress, hint }: { icon: IconName; label: string; block: BlockName; onPress: () => void; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={hint ? `${label}. ${hint}` : label} onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: BLOCK[block], transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
      <Icon name={icon} size={24} color={BLOCK_INK} />
      <Txt kind="small" color={BLOCK_INK} numberOfLines={1} style={{ fontFamily: font.bold }}>{label}</Txt>
    </Pressable>
  );
}

/** An icon on a coloured square, for the start of a row. */
export function Badge({ icon, color }: { icon: IconName; color: string }) {
  return (
    <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={22} color={BLOCK_INK} />
    </View>
  );
}

/** A pill in one of the action colours. */
export function Chip({ label, onPress, block, onLongPress, hint }: { label: string; onPress: () => void; block: BlockName; onLongPress?: () => void; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} onLongPress={onLongPress}
      style={({ pressed }) => [styles.chip, { backgroundColor: BLOCK[block], transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
      <Txt color={BLOCK_INK} style={{ fontFamily: font.bold }}>{label}</Txt>
    </Pressable>
  );
}

/** An icon with its label underneath. */
export function QuickAction({ icon, label, onPress, on, disabled }: {
  icon: IconName; label: string; onPress: () => void; on?: boolean; disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected: !!on }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quick, { backgroundColor: on ? c.action : c.sunken, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }]}>
      <Icon name={icon} color={on ? c.onAction : c.text} />
      <Txt kind="small" color={on ? c.onAction : c.text} numberOfLines={1} style={{ fontFamily: font.medium }}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, filled, color }: { icon: IconName; label: string; onPress: () => void; filled?: boolean; color?: string }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, filled && [styles.lift, { backgroundColor: c.surface, borderColor: c.line }], { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} color={color ?? c.text} />
    </Pressable>
  );
}

/** One line of a list. Give it `onPress` to make it a button. */
export function Row({ left, title, subtitle, right, onPress, danger, last }: {
  left?: ReactNode; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; danger?: boolean; last?: boolean;
}) {
  const c = useColors();
  const inner = (
    <>
      {left}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt kind="strong" color={danger ? c.alarmText : undefined}>{title}</Txt>
        {!!subtitle && <Txt kind="small" muted>{subtitle}</Txt>}
      </View>
      {right ?? (onPress && !danger ? <Icon name="next" size={18} color={c.muted} /> : null)}
    </>
  );
  const box: ViewStyle = { borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: c.line };
  if (!onPress) return <View style={[styles.row, box]}>{inner}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, box, pressed && { opacity: 0.6 }]}>
      {inner}
    </Pressable>
  );
}

export function Toggle({ title, subtitle, value, onChange, last }: {
  title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean;
}) {
  const c = useColors();
  return (
    <Row
      title={title} subtitle={subtitle} last={last}
      right={
        <Switch
          accessibilityLabel={title} value={value} onValueChange={onChange}
          trackColor={{ true: c.action, false: c.line }} thumbColor={value ? c.onAction : '#FFFFFF'}
          ios_backgroundColor={c.line}
          {...(Platform.OS === 'web' ? { activeThumbColor: c.onAction } : {})}
        />
      }
    />
  );
}

/** Pick one of a few. */
export function Choice<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void; label: string;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
            style={[styles.choice, { backgroundColor: on ? c.action : c.sunken }]}>
            <Txt kind="small" color={on ? c.onAction : c.text} style={{ fontFamily: font.medium }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="small" style={{ fontFamily: font.medium }}>{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.line }, style]}
        {...rest}
      />
      {!!hint && <Txt kind="small" muted>{hint}</Txt>}
    </View>
  );
}

export function Notice({ text, action, onPress, alarm, icon }: {
  text: string; action?: string; onPress?: () => void; alarm?: boolean; icon?: IconName;
}) {
  const c = useColors();
  const fg = alarm ? c.onAlarm : c.text;
  return (
    <View accessibilityLiveRegion={alarm ? 'assertive' : 'polite'} style={[styles.notice, styles.lift, { backgroundColor: alarm ? c.alarm : c.surface, borderColor: alarm ? c.alarm : c.line }]}>
      {icon && <Icon name={icon} size={20} color={fg} />}
      <Txt kind="small" color={fg} style={{ flex: 1, fontFamily: font.medium }}>{text}</Txt>
      {action && onPress && (
        <Pressable accessibilityRole="button" onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.noticeAction, { borderColor: fg, opacity: pressed ? 0.6 : 1 }]}>
          <Txt kind="small" color={fg} style={{ fontFamily: font.semibold }}>{action}</Txt>
        </Pressable>
      )}
    </View>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** A full page with a title. `close` adds a button that goes back. */
export function Page({ title, close, children, footer, action, hero }: {
  /** Drawn edge to edge above the title. */
  hero?: ReactNode;
  title: string; close?: 'back' | 'close'; children: ReactNode; footer?: ReactNode; action?: ReactNode;
}) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: hero ? 0 : inset.top + 12, paddingBottom: inset.bottom + 28, paddingHorizontal: 20, gap: 20 }}>
        {hero && <View style={{ marginHorizontal: -20 }}>{hero}</View>}
        <View style={{ gap: 10 }}>
          {close && (
            <View style={{ marginLeft: -10, alignSelf: 'flex-start' }}>
              <IconButton icon={close} label={close === 'back' ? 'Back' : 'Close'} onPress={goBack} />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt kind="title" style={{ flex: 1 }}>{title}</Txt>
            {action}
          </View>
        </View>
        {children}
      </ScrollView>
      {footer && (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: inset.bottom + 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, backgroundColor: c.bg }}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** A group of rows on a white panel. */
export function Panel({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      {title && <Txt kind="heading">{title}</Txt>}
      <View style={{ backgroundColor: c.surface, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 2 }}>{children}</View>
      {!!note && <Txt kind="small" muted>{note}</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: 27, paddingHorizontal: 18, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, minHeight: 76, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 3 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  quick: { flex: 1, minHeight: 70, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  lift: { borderWidth: StyleSheet.hairlineWidth, boxShadow: '0 2px 10px rgba(16, 23, 46, 0.16)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 42, borderRadius: 21, paddingHorizontal: 16, justifyContent: 'center' },
  input: { minHeight: 50, borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, fontFamily: font.regular, fontSize: 17 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 14 },
  noticeAction: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
});
