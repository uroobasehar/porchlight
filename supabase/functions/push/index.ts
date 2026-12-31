// Sends a push notification for each new row in public.events.
// The database calls this with an event id (see push_event in the migration). It needs no password:
// claim_push hands out each recent event once, so calling it again sends nothing.
import { withSupabase } from 'npm:@supabase/server@^1';

type EventRow = {
  id: string;
  circle_id: string;
  kind: string;
  actor_id: string | null;
  actor_name: string;
  target_id: string | null;
  place_id: string | null;
  place_name: string | null;
  note: string | null;
  created_at: string;
};

const QUIET = new Set(['left', 'removed', 'paused', 'resumed']);

function message(e: EventRow): string | null {
  const who = e.actor_name;
  const place = e.place_name ?? 'a place';
  switch (e.kind) {
    case 'joined': return `${who} joined the circle`;
    case 'arrive': return `${who} arrived at ${place}`;
    case 'leave': return `${who} left ${place}`;
    case 'check_in': return `${who}: ${e.note}`;
    case 'ask': return `${who} asked you to check in`;
    case 'watch_hit': return e.note === 'leave' ? `${who} left ${place}` : `${who} arrived at ${place}`;
    case 'battery_low': return `${who}'s phone is low on battery`;
    case 'buzz': return `${who}: ${e.note}`;
    case 'heading': return e.place_name ? `${who} is on the way to ${place}` : `${who} has set off`;
    case 'passed': return `${who} passed ${e.note}`;
    case 'nearly': return `${who} is nearly at ${place}, about ${Math.max(1, Math.round(Number(e.note) / 1000))} km to go`;
    case 'late': return `${who} hasn't reached ${e.place_name ?? 'the end of their trip'} yet, and said they would by now`;
    case 'stopped': return `${who} has been stopped for 15 minutes on the way`;
    case 'quiet': return `${who}'s phone hasn't sent a location for 20 minutes, in the middle of a trip`;
    case 'speeding': return `${who} is driving at ${e.note} km/h`;
    case 'city': return `${who} is now in ${e.note}`;
    case 'planned': return `${who} planned a trip: ${e.note}`;
    case 'meet': return `${who} wants to meet at ${place}`;
    case 'meet_there': return `${who} is at ${place}, where you're meeting`;
    case 'missed': return `${who} hasn't checked in today, and said they would by ${e.note}`;
    case 'sos': return `${who} needs help. Open to see where they are.`;
    case 'sos_end': return `${who} ended the SOS`;
    default: return null;
  }
}

export default {
  fetch: withSupabase({ auth: 'none' }, async (req, ctx) => {
    const { event } = await req.json().catch(() => ({}));
    if (typeof event !== 'string') return new Response('no event', { status: 400 });
    const db = ctx.supabaseAdmin;
    const { data: claimed, error } = await db.rpc('claim_push', { p_event: event });
    if (error) {
      console.error('claim_push failed', error.message);
      return new Response('error', { status: 500 });
    }
    const e = claimed?.[0] as EventRow | undefined;
    if (!e) return new Response('already sent, or too old');
    const body = message(e);
    if (!body || QUIET.has(e.kind)) return new Response('quiet');

    if (e.kind === 'arrive' || e.kind === 'leave') {
      if (!e.place_id) return new Response('place gone');
      const { data: place } = await db.from('places').select('notify_arrive, notify_leave').eq('id', e.place_id).maybeSingle();
      if (!place || !(e.kind === 'arrive' ? place.notify_arrive : place.notify_leave)) return new Response('alerts off');
    }

    // A private event goes to one person. Anything else goes to everyone but the person it's about.
    let to: string[];
    if (e.target_id) {
      to = [e.target_id];
    } else {
      const { data: members } = await db.from('circle_members').select('user_id').eq('circle_id', e.circle_id);
      to = (members ?? []).map((m) => m.user_id).filter((id) => id !== e.actor_id);
    }
    if (to.length === 0) return new Response('nobody to tell');

    const [{ data: tokens }, { data: circle }] = await Promise.all([
      db.from('push_tokens').select('token').in('user_id', to),
      db.from('circles').select('name').eq('id', e.circle_id).maybeSingle(),
    ]);
    if (!tokens?.length) return new Response('no phones');

    const sos = e.kind === 'sos';
    const loud = sos || ['buzz', 'ask', 'late', 'stopped', 'quiet', 'meet', 'missed'].includes(e.kind);
    const messages = tokens.map(({ token }) => ({
      to: token,
      title: sos ? `SOS from ${e.actor_name}` : circle?.name,
      body,
      sound: 'default',
      priority: loud ? 'high' : 'default',
      channelId: sos ? 'sos' : loud ? 'buzz' : 'default',
      interruptionLevel: sos ? 'time-sensitive' : 'active',
      data: { circleId: e.circle_id, userId: e.actor_id, kind: e.kind },
    }));

    // Expo accepts up to 100 messages per request.
    let failed = false;
    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);
      const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        console.error('Expo push failed', res.status, await res.text());
        failed = true;
        continue;
      }
      const { data: tickets } = await res.json();
      const dead = batch.filter((_, n) => tickets?.[n]?.details?.error === 'DeviceNotRegistered').map((m) => m.to);
      if (dead.length) await db.from('push_tokens').delete().in('token', dead);
    }
    return new Response(failed ? 'some failed' : 'sent', { status: failed ? 502 : 200 });
  }),
};
