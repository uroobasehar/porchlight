import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { Checkpoint, Circle, CircleEvent, Drive, EmergencyCard, Invite, InvitePreview, Journey, Meetup, Member, Place, Plan, PlanItem, Profile, Snapshot, Watch } from '../types';
import type { Backend } from './types';

// Rows arrive untyped, and the `toX` functions give them a shape. For generated types run:
// npx supabase gen types typescript --linked > src/lib/database.types.ts
type Row = Record<string, any>;

class ServerError extends Error {}

function unwrap<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) {
    const offline = /network|fetch/i.test(res.error.message) && !res.error.code;
    throw new ServerError(offline ? "Can't reach the server. Check your connection and try again." : res.error.message);
  }
  return res.data;
}

const toProfile = (r: Row): Profile => ({ id: r.id, name: r.name, phone: r.phone, color: r.color, sign: r.sign });

const toPlace = (r: Row): Place => ({
  id: r.id, circleId: r.circle_id, name: r.name, icon: r.icon, lat: r.lat, lng: r.lng, radiusM: r.radius_m,
  notifyArrive: r.notify_arrive, notifyLeave: r.notify_leave, createdBy: r.created_by,
});

const toDrive = (r: Row): Drive => ({
  id: r.id, circleId: r.circle_id, userId: r.user_id, startedAt: r.started_at, endedAt: r.ended_at,
  distanceM: r.distance_m, topSpeed: r.top_speed, fromPlace: r.from_place, toPlace: r.to_place,
});

const toCheckpoint = (r: Row): Checkpoint => ({
  id: r.id, circleId: r.circle_id, userId: r.user_id, name: r.name, lat: r.lat, lng: r.lng, radiusM: r.radius_m,
  everyTime: r.every_time, armed: r.armed, passedAt: r.passed_at,
});

const toJourney = (r: Row): Journey => ({
  circleId: r.circle_id, userId: r.user_id, placeId: r.place_id, nearM: r.near_m, dueAt: r.due_at, watch: r.watch, startedAt: r.started_at,
});

const toItem = (r: Row): PlanItem => ({
  id: r.id, planId: r.plan_id, kind: r.kind, title: r.title, from: r.from_name, to: r.to_name,
  startsAt: r.starts_at, startsTz: r.starts_tz, endsAt: r.ends_at, endsTz: r.ends_tz, note: r.note,
});

const toPlan = (r: Row): Plan => ({
  id: r.id, circleId: r.circle_id, title: r.title, startsOn: r.starts_on, endsOn: r.ends_on, createdBy: r.created_by,
  people: (r.plan_people as Row[]).map((p) => p.user_id), items: (r.plan_items as Row[]).map(toItem).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
});

const toMeetup = (r: Row): Meetup => ({
  id: r.id, circleId: r.circle_id, name: r.name, lat: r.lat, lng: r.lng, meetAt: r.meet_at, createdBy: r.created_by,
  people: (r.meetup_people as Row[]).map((p) => ({ userId: p.user_id, going: p.going, arrivedAt: p.arrived_at })),
});

const toCard = (r: Row): EmergencyCard => ({
  userId: r.user_id, blood: r.blood ?? '', conditions: r.conditions ?? '', medicines: r.medicines ?? '',
  contactName: r.contact_name ?? '', contactPhone: r.contact_phone ?? '', insurance: r.insurance ?? '',
});

export const toEvent = (r: Row): CircleEvent => ({
  id: r.id, circleId: r.circle_id, kind: r.kind, actorId: r.actor_id, actorName: r.actor_name,
  targetId: r.target_id, placeName: r.place_name, note: r.note, createdAt: r.created_at,
});

const toWatch = (r: Row): Watch => ({
  id: r.id, circleId: r.circle_id, watcherId: r.watcher_id, targetId: r.target_id, kind: r.kind,
});

const toInvite = (r: Row): Invite => ({
  id: r.id, code: r.code, expiresAt: r.expires_at, maxUses: r.max_uses, uses: r.uses,
});

const stateFields = (s: Row) => ({
  lat: s.lat ?? null, lng: s.lng ?? null, accuracy: s.accuracy ?? null, speed: s.speed ?? null,
  battery: s.battery ?? null, charging: s.charging ?? null, placeId: s.place_id ?? null,
  placeSince: s.place_since ?? null, status: s.status ?? null, statusAt: s.status_at ?? null,
  headingPlaceId: s.heading_place_id ?? null, headingSince: s.heading_since ?? null,
  sosSince: s.sos_since ?? null, updatedAt: s.updated_at ?? null,
});

const ROLE_ORDER = { owner: 0, admin: 1, member: 2 } as const;

export function createSupabaseBackend(db: SupabaseClient, userId: string): Backend {
  let latest: Snapshot | null = null;

  const rpc = async <T = unknown>(name: string, args?: Row): Promise<T> => unwrap(await db.rpc(name, args)) as T;

  async function load(): Promise<Snapshot> {
    const [profiles, circles, members, states, places, events, watches, drives, checkpoints, journeys, plans, meetups, checks, cards] = await Promise.all([
      db.from('profiles').select('id, name, phone, color, sign').then(unwrap),
      db.from('circles').select('id, name, emoji, speed_alert_kmh, created_at').order('created_at').then(unwrap),
      db.from('circle_members').select('*').then(unwrap),
      db.from('member_states').select('*').then(unwrap),
      db.from('places').select('*').order('created_at').then(unwrap),
      db.from('events').select('*').order('created_at', { ascending: false }).limit(200).then(unwrap),
      db.from('watches').select('*').then(unwrap),
      db.from('drives').select('*').order('started_at', { ascending: false }).limit(300).then(unwrap),
      db.from('checkpoints').select('*').order('created_at').then(unwrap),
      db.from('journeys').select('*').then(unwrap),
      db.from('plans').select('*, plan_people(user_id), plan_items(*)').order('starts_on').then(unwrap),
      db.from('meetups').select('*, meetup_people(*)').order('meet_at').then(unwrap),
      db.from('daily_checks').select('*').then(unwrap),
      db.from('emergency_cards').select('*').then(unwrap),
    ]) as Row[][] as [Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[]];

    const profileById = new Map(profiles.map((p) => [p.id, toProfile(p)]));
    const stateByKey = new Map(states.map((s) => [`${s.circle_id}:${s.user_id}`, s]));

    latest = {
      me: profileById.get(userId) ?? null,
      circles: circles.map((c): Circle => ({
        id: c.id,
        name: c.name,
        emoji: c.emoji,
        speedAlertKmh: c.speed_alert_kmh,
        places: places.filter((p) => p.circle_id === c.id).map(toPlace),
        plans: plans.filter((p) => p.circle_id === c.id).map(toPlan),
        meetups: meetups.filter((m) => m.circle_id === c.id).map(toMeetup),
        dailyChecks: checks.filter((d) => d.circle_id === c.id).map((d) => ({ userId: d.user_id, byTime: String(d.by_time).slice(0, 5), tz: d.tz })),
        members: members
          .filter((m) => m.circle_id === c.id && profileById.has(m.user_id))
          .map((m): Member => {
            const p = profileById.get(m.user_id)!;
            return {
              userId: p.id, name: p.name, phone: p.phone, color: p.color, sign: p.sign, role: m.role,
              approximate: m.approximate, pausedAt: m.paused_at, pausedUntil: m.paused_until,
              ...stateFields(stateByKey.get(`${c.id}:${p.id}`) ?? {}),
            };
          })
          .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name)),
      })),
      events: events.map(toEvent),
      watches: watches.map(toWatch),
      drives: drives.map(toDrive),
      checkpoints: checkpoints.map(toCheckpoint),
      journeys: journeys.map(toJourney),
      cards: cards.map(toCard),
    };
    return latest;
  }

  return {
    load,

    subscribe(onChange) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const reload = () => {
        clearTimeout(timer);
        timer = setTimeout(() => load().then(onChange).catch(() => {}), 300);
      };
      const channel = db
        .channel(`porchlight:${userId}`)
        // Positions change all the time, so they are patched in place. Anything else reloads.
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'member_states' }, ({ new: row }) => {
          const s = row as Row;
          if (!latest) return reload();
          latest = {
            ...latest,
            circles: latest.circles.map((c) => c.id !== s.circle_id ? c : {
              ...c,
              members: c.members.map((m) => (m.userId === s.user_id ? { ...m, ...stateFields(s) } : m)),
            }),
          };
          onChange(latest);
        });
      for (const table of ['events', 'circle_members', 'circles', 'places', 'watches', 'profiles', 'drives', 'checkpoints', 'journeys', 'plans', 'plan_people', 'plan_items', 'meetups', 'meetup_people', 'daily_checks']) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table }, reload);
      }
      // Fires on first connect and after every dropped connection, so nothing missed stays missed.
      channel.subscribe((status) => { if (status === 'SUBSCRIBED') reload(); });
      return () => {
        clearTimeout(timer);
        void db.removeChannel(channel);
      };
    },

    async saveProfile(p) {
      const existing = unwrap(await db.from('profiles').select('id').eq('id', userId).maybeSingle());
      unwrap(existing
        ? await db.from('profiles').update(p).eq('id', userId)
        : await db.from('profiles').insert({ id: userId, ...p }));
    },
    deleteAccount: () => rpc('delete_account'),

    createCircle: (name, emoji) => rpc<string>('create_circle', { p_name: name, p_emoji: emoji }),
    async updateCircle(id, c) {
      unwrap(await db.from('circles').update({ name: c.name, emoji: c.emoji, speed_alert_kmh: c.speedAlertKmh }).eq('id', id));
    },
    async createInvite(id) { return toInvite(await rpc<Row>('create_invite', { p_circle: id })); },
    revokeInvite: (id) => rpc('revoke_invite', { p_invite: id }),
    previewInvite: (code) => rpc<InvitePreview | null>('preview_invite', { p_code: code }),
    joinCircle: (code) => rpc<string>('join_circle', { p_code: code }),
    leaveCircle: (id) => rpc('leave_circle', { p_circle: id }),
    removeMember: (id, user) => rpc('remove_member', { p_circle: id, p_user: user }),
    setRole: (id, user, role) => rpc('set_role', { p_circle: id, p_user: user, p_role: role }),

    setSharing: (id, s) =>
      rpc('set_sharing', { p_circle: id, p_approximate: s.approximate, p_paused: s.paused, p_until: s.until }),
    reportLocation: (f) => rpc('report_location', {
      p_lat: f.lat, p_lng: f.lng, p_accuracy: f.accuracy, p_speed: f.speed, p_heading: f.heading,
      p_battery: f.battery, p_charging: f.charging, p_at: f.at,
    }),
    checkIn: (id, status) => rpc('check_in', { p_circle: id, p_status: status }),
    clearStatus: (id) => rpc('clear_status', { p_circle: id }),
    sendBuzz: (id, message, target) => rpc('send_buzz', { p_circle: id, p_message: message, p_target: target }),
    startJourney: (id, plan) => rpc('start_journey', {
      p_circle: id, p_place: plan.placeId, p_near_m: plan.nearM, p_due_at: plan.dueAt, p_watch: plan.watch,
    }),
    endJourney: (id) => rpc('end_journey', { p_circle: id }),
    addCheckpoint: (id, c) => rpc('add_checkpoint', { p_circle: id, p_name: c.name, p_lat: c.lat, p_lng: c.lng, p_every_time: c.everyTime }),
    async removeCheckpoint(id) { unwrap(await db.from('checkpoints').delete().eq('id', id)); },
    askCheckIn: (id, user) => rpc('ask_check_in', { p_circle: id, p_target: user }),
    startSos: (id, at) => rpc('start_sos', { p_circle: id, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null }),
    endSos: (id) => rpc('end_sos', { p_circle: id }),

    savePlan: (id, p) => rpc<string>('save_plan', {
      p_circle: id, p_plan: p.id ?? null, p_title: p.title, p_from: p.startsOn, p_to: p.endsOn, p_people: p.people,
    }),
    async deletePlan(id) { unwrap(await db.from('plans').delete().eq('id', id)); },
    saveItem: (plan, i) => rpc('save_plan_item', {
      p_plan: plan, p_item: i.id ?? null, p_kind: i.kind, p_title: i.title, p_from: i.from, p_to: i.to,
      p_starts_at: i.startsAt, p_starts_tz: i.startsTz, p_ends_at: i.endsAt, p_ends_tz: i.endsTz, p_note: i.note,
    }),
    async deleteItem(id) { unwrap(await db.from('plan_items').delete().eq('id', id)); },
    createMeetup: (id, m) => rpc<string>('create_meetup', { p_circle: id, p_name: m.name, p_lat: m.lat, p_lng: m.lng, p_at: m.meetAt }),
    answerMeetup: (id, going) => rpc('answer_meetup', { p_meetup: id, p_going: going }),
    async cancelMeetup(id) { unwrap(await db.from('meetups').delete().eq('id', id)); },
    async setDailyCheck(id, check) {
      if (check) await rpc('set_daily_check', { p_circle: id, p_by: check.byTime, p_tz: check.tz });
      else unwrap(await db.from('daily_checks').delete().match({ circle_id: id, user_id: userId }));
    },
    async saveCard(card) {
      const table = db.from('emergency_cards');
      if (!card) return void unwrap(await table.delete().eq('user_id', userId));
      const row = {
        blood: card.blood, conditions: card.conditions, medicines: card.medicines,
        contact_name: card.contactName, contact_phone: card.contactPhone, insurance: card.insurance, updated_at: new Date().toISOString(),
      };
      const old = unwrap(await table.select('user_id').eq('user_id', userId).maybeSingle());
      unwrap(old ? await table.update(row).eq('user_id', userId) : await table.insert({ user_id: userId, ...row }));
    },

    async savePlace(circleId, p) {
      const row = {
        name: p.name, icon: p.icon, lat: p.lat, lng: p.lng, radius_m: p.radiusM,
        notify_arrive: p.notifyArrive, notify_leave: p.notifyLeave,
      };
      unwrap(p.id
        ? await db.from('places').update(row).eq('id', p.id)
        : await db.from('places').insert({ ...row, circle_id: circleId, created_by: userId }));
    },
    async deletePlace(id) { unwrap(await db.from('places').delete().eq('id', id)); },
    async setWatch(circleId, targetId, kind, on) {
      const row = { circle_id: circleId, watcher_id: userId, target_id: targetId, kind };
      unwrap(on
        ? await db.from('watches').insert(row)
        : await db.from('watches').delete().match(row));
    },
    async cancelWatch(id) { unwrap(await db.from('watches').delete().eq('id', id)); },
  };
}
