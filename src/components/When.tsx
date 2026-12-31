import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addDays, clock, dayLabel, momentOf, readTime, today, twelveHour } from '@/lib/time';
import { font, useColors } from '@/lib/theme';
import { Icon } from './Icon';
import { Choice, Field, IconButton, Txt } from './ui';

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const LETTERS = Array.from({ length: 7 }, (_, i) => dayLabel(addDays('2027-01-04', i)).replace(/[^\p{L}]*\d.*$/u, '').slice(0, 2));
const monthName = (date: string) => new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(Date.parse(`${date}T00:00:00Z`));

/** A date that opens into a month. Weeks start on Monday. */
export function DayField({ label, spoken = label, value, onChange, min }: { label: string; /** What a screen reader says, when the label alone isn't enough. */ spoken?: string; value: string; onChange: (date: string) => void; min?: string }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.slice(0, 7));
  const first = `${month}-01`;
  const start = addDays(first, -((weekday(first) + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const rows = cells[35]!.slice(0, 7) === month ? 42 : 35;
  const now = today();
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="small" muted>{label}</Txt>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${spoken}, ${dayLabel(value, 'long')}`} accessibilityState={{ expanded: open }}
        onPress={() => { setMonth(value.slice(0, 7)); setOpen(!open); }} style={[styles.box, { backgroundColor: c.sunken, borderColor: open ? c.action : c.sunken }]}>
        <Txt style={{ fontSize: 17 }}>{dayLabel(value)}</Txt>
        <Icon name="calendar" size={19} color={c.muted} />
      </Pressable>
      {open && (
        <View style={{ paddingVertical: 6 }}>
          <View style={styles.head}>
            <IconButton icon="back" label="Month before" onPress={() => setMonth(addDays(first, -1).slice(0, 7))} />
            <Txt kind="strong">{monthName(first)}</Txt>
            <IconButton icon="next" label="Month after" onPress={() => setMonth(addDays(first, 32).slice(0, 7))} />
          </View>
          <View style={styles.grid}>
            {LETTERS.map((l) => <View key={l} style={styles.cell}><Txt kind="tiny" muted>{l}</Txt></View>)}
            {cells.slice(0, rows).map((d) => {
              const on = d === value;
              const no = d.slice(0, 7) !== month || (!!min && d < min);
              return (
                <Pressable
                  key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d, 'long')} accessibilityState={{ selected: on, disabled: no }} disabled={no}
                  onPress={() => { onChange(d); setOpen(false); }} style={styles.cell}>
                  <View style={[styles.day, on && { backgroundColor: c.action }]}>
                    <Txt color={on ? c.onAction : no ? c.off : c.text} style={{ fontFamily: on || d === now ? font.semibold : font.regular }}>{Number(d.slice(8))}</Txt>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

/** A time you type: 1420, 14:20 or 2:20. Calls back with 'HH:MM', or null while it isn't one. */
export function TimeField({ label, spoken = label, value, onChange }: { label: string; spoken?: string; value: string | null; onChange: (time: string | null) => void }) {
  const c = useColors();
  const [h, m] = (value ?? '').split(':');
  const [pm, setPm] = useState(Number(h ?? 0) >= 12);
  const [raw, setRaw] = useState(() => (!value ? '' : twelveHour ? `${Number(h) % 12 || 12}:${m}` : value));
  const type = (text: string, half = pm) => {
    // People also type 24-hour times where 12-hour ones are usual.
    const long = readTime(text, null);
    const day24 = twelveHour && !!long && (Number(long.slice(0, 2)) > 12 || long.startsWith('00'));
    const time = day24 ? long : readTime(text, twelveHour ? half : null);
    if (time && twelveHour) setPm(Number(time.slice(0, 2)) >= 12);
    setRaw(text);
    onChange(time);
  };
  const bad = raw.replace(/\D/g, '').length >= 3 && !value;
  return (
    <View style={{ gap: 8 }}>
      <Field label={label} accessibilityLabel={spoken} value={raw} onChangeText={(t) => type(t)} placeholder={twelveHour ? '2:20' : '14:20'} keyboardType="numbers-and-punctuation" maxLength={5} selectTextOnFocus />
      {twelveHour && (
        <Choice label={`${spoken}, morning or afternoon`} value={pm ? 'pm' : 'am'} onChange={(v) => { setPm(v === 'pm'); type(raw, v === 'pm'); }} options={[{ value: 'am', label: 'AM' }, { value: 'pm', label: 'PM' }]} />
      )}
      {bad && <Txt kind="small" color={c.alarmText}>Type a time like {clock(momentOf('2027-01-01', '14:20', 'UTC'), 'UTC')}.</Txt>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: 52, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
