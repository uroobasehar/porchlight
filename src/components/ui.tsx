import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, useColors } from '@/lib/theme';
import { Icon, type IconName } from './Icon';

/** The browser draws its own focus ring. The border already shows it. */
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as TextStyle;

type Kind = 'title' | 'heading' | 'body' | 'strong' | 'small' | 'tiny';
const type = StyleSheet.create({
  title: { fontFamily: font.medium, fontSize: 32, lineHeight: 37, letterSpacing: -0.9 },
  heading: { fontFamily: font.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: font.semibold, fontSize: 16, lineHeight: 22, letterSpacing: -0.1 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  tiny: { fontFamily: font.regular, fontSize: 12.5, lineHeight: 17 },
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
    danger: { bg: 'transparent', fg: c.alarmText },
    alarm: { bg: c.alarm, fg: c.onAlarm },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: look.bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style]}>
      {icon && <Icon name={icon} size={19} color={look.fg} />}
      <Txt kind="strong" color={look.fg}>{label}</Txt>
    </Pressable>
  );
}

/** A round button with its name underneath. */
export function Act({ icon, label, onPress, hint, disabled }: { icon: IconName; label: string; onPress: () => void; hint?: string; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={hint ? `${label}. ${hint}` : label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.act, { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}>
      <View style={[styles.actIcon, { backgroundColor: c.soft }]}><Icon name={icon} size={21} color={c.action} /></View>
      <Txt kind="tiny" numberOfLines={1}>{label}</Txt>
    </Pressable>
  );
}

/** An icon for the start of a row. */
export function Badge({ icon, alarm }: { icon: IconName; alarm?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.badge, { backgroundColor: alarm ? c.alarmSoft : c.sunken }]}>
      <Icon name={icon} size={19} color={alarm ? c.alarmText : c.text} />
    </View>
  );
}

export function Chip({ label, onPress, onLongPress, hint, own }: { label: string; onPress: () => void; onLongPress?: () => void; hint?: string; own?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} onLongPress={onLongPress}
      style={({ pressed }) => [styles.chip, { borderColor: own ? c.action : c.line, backgroundColor: pressed ? c.soft : c.surface }]}>
      <Txt kind="small" style={{ fontFamily: font.medium }}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, filled, color, dot }: {
  icon: IconName; label: string; onPress: () => void; filled?: boolean; color?: string; dot?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress}
      style={({ pressed }) => [styles.iconButton, filled && { backgroundColor: c.surface, boxShadow: c.shadow }, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} color={color ?? c.text} />
      {dot && <View style={[styles.dot, { backgroundColor: c.action, borderColor: c.surface }]} />}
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
      <View style={[styles.rowBody, { borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: c.line }]}>
        <View style={{ flex: 1, gap: 1 }}>
          <Txt style={{ fontFamily: font.medium }} color={danger ? c.alarmText : undefined}>{title}</Txt>
          {!!subtitle && <Txt kind="small" muted>{subtitle}</Txt>}
        </View>
        {right ?? (onPress && !danger ? <Icon name="next" size={18} color={c.muted} /> : null)}
      </View>
    </>
  );
  if (!onPress) return <View style={styles.row}>{inner}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.55 }]}>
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
          trackColor={{ true: c.action, false: c.line }} thumbColor={value ? c.onAction : c.dark ? c.muted : c.surface} ios_backgroundColor={c.line}
          {...(Platform.OS === 'web' ? { activeThumbColor: c.onAction } : {})}
        />
      }
    />
  );
}

/** Pick one of a few. */
export function Choice<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string; icon?: IconName }[]; value: T | null; onChange: (v: T) => void; label: string;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value} accessibilityRole="radio" accessibilityLabel={o.label} accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
            style={[styles.chip, { backgroundColor: on ? c.soft : 'transparent', borderColor: on ? c.action : c.line }]}>
            {o.icon && <Icon name={o.icon} size={17} color={on ? c.action : c.muted} />}
            <Txt kind="small" color={on ? c.action : c.text} style={{ fontFamily: on ? font.semibold : font.medium }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, hint, style, onFocus, onBlur, ...rest }: ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="small" muted>{label}</Txt>
      <TextInput
        accessibilityLabel={label} placeholderTextColor={c.muted} selectionColor={c.action}
        onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
        style={[styles.input, rest.multiline && styles.lines, Platform.OS === 'web' && NO_OUTLINE, { color: c.text, backgroundColor: c.sunken, borderColor: focused ? c.action : c.sunken }, style]}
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
    <View accessibilityLiveRegion={alarm ? 'assertive' : 'polite'} style={[styles.notice, { backgroundColor: alarm ? c.alarm : c.surface, boxShadow: c.shadow }]}>
      {icon && <Icon name={icon} size={19} color={fg} />}
      <Txt kind="small" color={fg} style={{ flex: 1 }}>{text}</Txt>
      {action && onPress && (
        <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
          <Txt kind="small" color={alarm ? fg : c.action} style={{ fontFamily: font.semibold }}>{action}</Txt>
        </Pressable>
      )}
    </View>
  );
}

/** A quiet block in the theme's colour, for the one thing on a page that's happening now. */
export function Highlight({ title, text, icon, onPress }: { title: string; text?: string; icon: IconName; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.highlight, { backgroundColor: c.soft, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} color={c.action} />
      <View style={{ flex: 1 }}>
        <Txt kind="strong">{title}</Txt>
        {!!text && <Txt kind="small" muted>{text}</Txt>}
      </View>
      <Icon name="next" size={18} color={c.muted} />
    </Pressable>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** A full page with a title. `close` adds a button that goes back. `footer` stays in reach at the bottom. */
export function Page({ title, close, children, footer, action, hero, lead }: {
  /** Drawn edge to edge above the title. */
  hero?: ReactNode;
  title: string; close?: 'back' | 'close'; children: ReactNode; footer?: ReactNode; action?: ReactNode;
  /** A sentence under the title. */
  lead?: string;
}) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: inset.top + (close ? 6 : 20), paddingBottom: (footer ? 0 : inset.bottom) + 32, paddingHorizontal: 20, gap: 26 }}>
        <View style={{ gap: 8 }}>
          {close && (
            <View style={{ marginLeft: -12, alignSelf: 'flex-start' }}>
              <IconButton icon={close} label={close === 'back' ? 'Back' : 'Close'} onPress={goBack} />
            </View>
          )}
          {hero && <View style={{ marginHorizontal: -20, marginBottom: 14 }}>{hero}</View>}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Txt kind="title" style={{ flex: 1 }}>{title}</Txt>
            {action}
          </View>
          {!!lead && <Txt muted>{lead}</Txt>}
        </View>
        {children}
      </ScrollView>
      {/* Keeps the page from showing through behind the clock while it scrolls. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: inset.top, backgroundColor: c.bg }} />
      {footer && (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: inset.bottom + 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, backgroundColor: c.bg }}>
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** A group of rows, or of anything else that belongs together. */
export function Panel({ title, note, children, action }: { title?: string; note?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {(title || action) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {title ? <Txt kind="heading">{title}</Txt> : <View />}
          {action}
        </View>
      )}
      <View>{children}</View>
      {!!note && <Txt kind="small" muted style={{ marginTop: 4 }}>{note}</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 16, paddingHorizontal: 18, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' },
  act: { flex: 1, alignItems: 'center', gap: 6, minWidth: 64 },
  actIcon: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 40, borderRadius: 20, borderWidth: 1, paddingHorizontal: 15, flexDirection: 'row', gap: 7, alignItems: 'center' },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 11 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 52, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 15, fontFamily: font.regular, fontSize: 17 },
  lines: { paddingTop: 14, paddingBottom: 14, lineHeight: 23, textAlignVertical: 'top' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, paddingVertical: 13, paddingHorizontal: 15 },
  highlight: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 18, padding: 15 },
});
