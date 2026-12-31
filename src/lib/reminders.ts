import { Platform } from 'react-native';
import { inExpoGo } from './env';
import { notifications } from './push';
import { addDays, clock, momentOf, wall } from './time';
import type { Snapshot } from './types';

/**
 * Reminders this phone gives its own owner: a daily check-in that's due, a flight, a meeting point.
 * They're set ahead of time on the phone, so they work without a signal.
 */
type Reminder = { id: string; at: number; title: string; body: string; data: Record<string, string> };
const HOUR = 3600_000;

export function remindersFor(data: Snapshot, now = Date.now()): Reminder[] {
  const me = data.me?.id;
  if (!me) return [];
  const list: Reminder[] = [];
  for (const c of data.circles) {
    const check = c.dailyChecks.find((d) => d.userId === me);
    if (check) {
      const today = wall(now, check.tz).date;
      const done = data.events.some((e) => e.circleId === c.id && e.kind === 'check_in' && e.actorId === me && wall(e.createdAt, check.tz).date === today);
      for (let i = done ? 1 : 0; i < 7; i++) {
        const due = Date.parse(momentOf(addDays(today, i), check.byTime, check.tz));
        list.push({ id: `r:check:${c.id}:${i}`, at: due - HOUR / 2, title: 'Time to check in', body: `${c.name} expects to hear from you by ${clock(due, check.tz)}.`, data: { circleId: c.id, userId: me, kind: 'ask' } });
      }
    }
    for (const plan of c.plans.filter((p) => p.people.includes(me))) {
      for (const i of plan.items) {
        const lead = i.kind === 'flight' ? 3 * HOUR : i.kind === 'stay' ? 0 : HOUR;
        if (!lead) continue;
        const route = i.to ? ` to ${i.to}` : '';
        list.push({ id: `r:item:${i.id}`, at: Date.parse(i.startsAt) - lead, title: `${i.title}${route}`, body: `${i.kind === 'other' ? 'Starts' : 'Leaves'} at ${clock(i.startsAt, i.startsTz)}.${i.note ? ` ${i.note}` : ''}`, data: { circleId: c.id, userId: me, kind: 'planned' } });
      }
    }
    for (const m of c.meetups.filter((x) => x.people.some((p) => p.userId === me && p.going && !p.arrivedAt))) {
      list.push({ id: `r:meet:${m.id}`, at: Date.parse(m.meetAt) - HOUR / 2, title: `Meet at ${m.name}`, body: `${c.name}, at ${clock(m.meetAt)}.`, data: { circleId: c.id, userId: me, kind: 'meet' } });
    }
  }
  return list.filter((r) => r.at > now + 60_000).sort((a, b) => a.at - b.at).slice(0, 40);
}

let last = '';

export async function setReminders(data: Snapshot): Promise<void> {
  if (Platform.OS === 'web' || inExpoGo) return;
  const wanted = remindersFor(data);
  const now = JSON.stringify(wanted);
  if (now === last) return;
  last = now;
  const N = await notifications();
  const old = await N.getAllScheduledNotificationsAsync();
  await Promise.all(old.filter((o) => o.identifier.startsWith('r:')).map((o) => N.cancelScheduledNotificationAsync(o.identifier)));
  for (const r of wanted) {
    await N.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, sound: 'default', data: r.data },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'buzz' },
    });
  }
}

export async function clearReminders(): Promise<void> {
  last = '';
  if (Platform.OS === 'web' || inExpoGo) return;
  const N = await notifications();
  await N.cancelAllScheduledNotificationsAsync();
}
