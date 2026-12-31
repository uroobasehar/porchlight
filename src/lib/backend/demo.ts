import { at, DRIVE, SPOTS, TOWN, TOWN_CENTRE, WALK, type Pt } from '../demo-town';
import { distanceM, segmentDistanceM } from '../geo';
import { addDays, momentOf, today } from '../time';
import type { Checkpoint, Circle, CircleEvent, Drive, EmergencyCard, EventKind, Member, PlanItem, Profile, Snapshot } from '../types';
import { zoneAt } from '../where';
import type { Backend } from './types';

const ME = 'me';
const FAMILY = 'family';
const FRIENDS = 'crew';
const ISTANBUL = { lat: 41.0256, lng: 28.9744 };
const minAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

let counter = 0;
const newId = () => `demo-${++counter}`;

function newCode(): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

const blank: Omit<Member, 'userId' | 'name' | 'color'> = {
  phone: null, sign: null, headingPlaceId: null, headingSince: null, role: 'member', approximate: false, pausedAt: null, pausedUntil: null, lat: null, lng: null,
  accuracy: 12, speed: 0, battery: 0.8, charging: false, placeId: null, placeSince: null,
  status: null, statusAt: null, sosSince: null, updatedAt: minAgo(1),
};

/** Walks along a looped path, `metres` further each time it's called. */
function walker(path: Pt[]) {
  let leg = 0;
  let along = 0;
  return (metres: number): Pt => {
    along += metres;
    for (;;) {
      const a = path[leg % path.length]!;
      const b = path[(leg + 1) % path.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (along < len) return [a[0] + ((b[0] - a[0]) * along) / len, a[1] + ((b[1] - a[1]) * along) / len];
      along -= len;
      leg += 1;
    }
  };
}

/** An invented family and a group of friends. Nothing leaves the phone. */
export function createDemoBackend(): Backend {
  const soon = (days: number) => addDays(today(), days);
  const moment = (days: number, time: string, tz: string) => momentOf(soon(days), time, tz);
  const item = (planId: string, i: Partial<PlanItem> & Pick<PlanItem, 'kind' | 'title' | 'startsAt' | 'startsTz'>): PlanItem => ({
    from: null, to: null, endsAt: null, endsTz: null, note: null, ...i, id: newId(), planId,
  });
  const homeTz = zoneAt(TOWN_CENTRE);
  const later = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString();
  const takeOff = moment(3, '09:30', homeTz);
  const landing = later(takeOff, 45 + Math.round(distanceM(TOWN_CENTRE, ISTANBUL) / 66_000) * 5);
  const phone = (n: number) => `+1 555 010${n}`;
  const me: Profile = { id: ME, name: 'You', phone: phone(0), color: 'delft', sign: null };
  const mine = { ...blank, userId: ME, name: me.name, color: me.color, phone: me.phone, battery: 0.64 };

  const family: Circle = {
    id: FAMILY,
    name: 'Family',
    emoji: '🏡',
    speedAlertKmh: 110,
    dailyChecks: [{ userId: 'sana', byTime: '21:00', tz: 'Europe/Istanbul' }],
    meetups: [],
    plans: [{
      id: 'plan-ist', circleId: FAMILY, title: 'Istanbul', startsOn: soon(3), endsOn: soon(9), createdBy: ME, people: [ME, 'sana'],
      items: [
        item('plan-ist', { kind: 'flight', title: 'TK 709', from: TOWN.name, to: 'Istanbul', startsAt: takeOff, startsTz: homeTz, endsAt: landing, endsTz: 'Europe/Istanbul', note: 'Seat 12A' }),
        item('plan-ist', { kind: 'stay', title: 'Flat in Karaköy', to: 'Istanbul', startsAt: later(landing, 95), startsTz: 'Europe/Istanbul', endsAt: moment(9, '11:00', 'Europe/Istanbul'), endsTz: 'Europe/Istanbul', note: 'Sana has the keys' }),
        item('plan-ist', { kind: 'boat', title: 'Ferry to Büyükada', from: 'Kabataş', to: 'Büyükada', startsAt: moment(5, '10:40', 'Europe/Istanbul'), startsTz: 'Europe/Istanbul', endsAt: moment(5, '12:15', 'Europe/Istanbul'), endsTz: 'Europe/Istanbul' }),
        item('plan-ist', { kind: 'train', title: 'High-speed to Ankara', from: 'Istanbul', to: 'Ankara', startsAt: moment(7, '08:05', 'Europe/Istanbul'), startsTz: 'Europe/Istanbul', endsAt: moment(7, '12:35', 'Europe/Istanbul'), endsTz: 'Europe/Istanbul' }),
      ],
    }],
    places: [
      { id: 'p-home', circleId: FAMILY, name: 'Home', icon: 'home', ...at(SPOTS.home), radiusM: 150, notifyArrive: true, notifyLeave: true, createdBy: ME },
      { id: 'p-school', circleId: FAMILY, name: 'School', icon: 'school', ...at(SPOTS.school), radiusM: 180, notifyArrive: true, notifyLeave: true, createdBy: 'nadia' },
      { id: 'p-work', circleId: FAMILY, name: 'The office', icon: 'work', ...at(SPOTS.work), radiusM: 150, notifyArrive: false, notifyLeave: true, createdBy: 'omar' },
    ],
    members: [
      { ...mine, role: 'owner', ...at([-90, 290]), speed: 1.3 },
      { ...blank, userId: 'nadia', name: 'Nadia', color: 'cranberry', sign: '🌷', role: 'admin', phone: phone(1), ...at(SPOTS.home), battery: 0.91, charging: true, placeId: 'p-home', placeSince: minAgo(95) },
      { ...blank, userId: 'omar', name: 'Omar', color: 'spruce', headingPlaceId: 'p-home', headingSince: minAgo(5), phone: phone(2), ...at(DRIVE[0]!), battery: 0.47, speed: 11 },
      { ...blank, userId: 'zoe', name: 'Zoe', color: 'plum', sign: '🎸', phone: phone(3), ...at(SPOTS.school), battery: 0.13, placeId: 'p-school', placeSince: minAgo(212), status: 'Practice until 5', statusAt: minAgo(26) },
      { ...blank, userId: 'sana', name: 'Sana', color: 'violet', sign: null, phone: phone(8), ...ISTANBUL, battery: 0.74, status: 'Found a place with great tea', statusAt: minAgo(40) },
      { ...blank, userId: 'grandad', name: 'Grandad', color: 'moss', phone: phone(4), ...at(SPOTS.grandad), battery: 0.38, updatedAt: minAgo(48) },
    ],
  };

  const friends: Circle = {
    id: FRIENDS,
    name: 'Travel crew',
    emoji: '✈️',
    speedAlertKmh: null,
    dailyChecks: [],
    meetups: [{
      id: 'meet-1', circleId: FRIENDS, name: 'Coffee by the pitch', ...at(SPOTS.pitch), meetAt: minAgo(-50), createdBy: 'theo',
      people: [{ userId: 'theo', going: true, arrivedAt: minAgo(18) }, { userId: 'sam', going: true, arrivedAt: null }],
    }],
    plans: [
      {
        id: 'plan-tbs', circleId: FRIENDS, title: 'Tbilisi', startsOn: soon(-1), endsOn: soon(6), createdBy: 'priya', people: ['priya', 'theo'],
        items: [
          item('plan-tbs', { kind: 'flight', title: 'TK 386', from: 'Istanbul', to: 'Tbilisi', startsAt: minAgo(75), startsTz: 'Europe/Istanbul', endsAt: minAgo(-65), endsTz: 'Asia/Tbilisi', note: null }),
        ],
      },
      { id: 'plan-lis', circleId: FRIENDS, title: 'Lisbon', startsOn: soon(41), endsOn: soon(45), createdBy: 'theo', people: [ME, 'theo', 'priya', 'sam'], items: [] },
    ],
    places: [
      { id: 'p-pitch', circleId: FRIENDS, name: 'The pitch', icon: 'park', ...at(SPOTS.pitch), radiusM: 200, notifyArrive: true, notifyLeave: false, createdBy: 'theo' },
    ],
    members: [
      { ...blank, userId: 'theo', name: 'Theo', color: 'rust', sign: '🧤', role: 'owner', phone: phone(5), ...at(SPOTS.pitch), battery: 0.72, placeId: 'p-pitch', placeSince: minAgo(18) },
      { ...mine, ...at([-90, 290]), approximate: true, accuracy: 1500, speed: null },
      { ...blank, userId: 'priya', name: 'Priya', color: 'teal', phone: phone(6), lat: 41.27, lng: 28.75, battery: 0.88, updatedAt: minAgo(78) },
      { ...blank, userId: 'jonas', name: 'Jonas', color: 'moss', phone: phone(9), pausedAt: minAgo(30), pausedUntil: minAgo(-90), battery: null },
      { ...blank, userId: 'sam', name: 'Sam', color: 'violet', phone: phone(7), ...at([700, 800]), battery: 0.55, speed: 5, status: 'On my way', statusAt: minAgo(6) },
    ],
  };

  const event = (circleId: string, kind: EventKind, actorId: string, min: number, extra: Partial<CircleEvent> = {}): CircleEvent => ({
    id: newId(), circleId, kind, actorId, actorName: nameOf(actorId), targetId: null, placeName: null, note: null, createdAt: minAgo(min), ...extra,
  });
  const pastDrive = (userId: string, hoursAgo: number, minutes: number, km: number, kmh: number, fromPlace: string | null, toPlace: string | null): Drive => ({
    id: newId(), circleId: FAMILY, userId, startedAt: minAgo(hoursAgo * 60 + minutes), endedAt: minAgo(hoursAgo * 60), distanceM: km * 1000, topSpeed: kmh / 3.6, fromPlace, toPlace,
  });
  const drives = [
    pastDrive('omar', 5.5, 18, 7.4, 62, 'Home', 'The office'), pastDrive('nadia', 3, 24, 11.2, 88, 'School', 'Home'),
    pastDrive('omar', 22, 21, 7.6, 58, 'The office', 'Home'), pastDrive('nadia', 27, 35, 26.5, 104, 'Home', null),
    pastDrive('omar', 29, 17, 7.4, 64, 'Home', 'The office'), pastDrive('grandad', 50, 12, 3.1, 46, null, null),
    pastDrive('omar', 76, 44, 38.9, 109, 'Home', null), pastDrive('nadia', 98, 19, 9.8, 71, null, 'Home'),
  ];
  const point = (circleId: string, userId: string, name: string, p: Pt, passedAt: string | null = null): Checkpoint => ({
    id: newId(), circleId, userId, name, ...at(p), radiusM: 60, everyTime: false, armed: !passedAt, passedAt,
  });
  const db: Snapshot = {
    me, circles: [family, friends], events: [], watches: [], drives,
    checkpoints: [point(FAMILY, 'omar', 'Fuel station', [900, -370], minAgo(3)), point(FAMILY, 'omar', 'Station corner', [650, 170]), point(FAMILY, 'omar', 'Mill Road shops', [60, 250])],
    journeys: [{ circleId: FAMILY, userId: 'omar', placeId: 'p-home', nearM: 1000, dueAt: minAgo(-25), watch: true, startedAt: minAgo(5) }],
    cards: [],
  };
  function nameOf(id: string) {
    return db.circles.flatMap((c) => c.members).find((m) => m.userId === id)?.name ?? 'Someone';
  }

  const newestFirst = (list: CircleEvent[]) => list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  db.events = newestFirst([
    event(FAMILY, 'buzz', 'nadia', 3, { note: '🍽️ Dinner at 7!' }),
    event(FAMILY, 'ask', 'nadia', 4, { targetId: ME }),
    event(FAMILY, 'passed', 'omar', 3, { note: 'Fuel station' }),
    event(FAMILY, 'planned', ME, 190, { note: 'Istanbul' }),
    event(FAMILY, 'city', 'sana', 1600, { note: 'Istanbul, Türkiye' }),
    event(FAMILY, 'heading', 'omar', 5, { placeName: 'Home' }),
    event(FAMILY, 'leave', 'omar', 5, { placeName: 'The office' }),
    event(FAMILY, 'battery_low', 'zoe', 14),
    event(FAMILY, 'buzz', 'zoe', 25, { note: '🎸 Can someone bring my amp?' }),
    event(FAMILY, 'buzz', 'omar', 22, { note: '👍 I’ll grab it' }),
    event(FAMILY, 'check_in', 'zoe', 26, { note: 'Practice until 5' }),
    event(FAMILY, 'arrive', 'nadia', 95, { placeName: 'Home' }),
    event(FAMILY, 'arrive', 'zoe', 212, { placeName: 'School' }),
    event(FAMILY, 'arrive', 'omar', 1510, { placeName: 'Home' }),
    event(FAMILY, 'joined', 'grandad', 1680),
    event(FRIENDS, 'buzz', 'priya', 80, { note: '✈️ Boarding now, see you in Tbilisi' }),
    event(FRIENDS, 'buzz', 'theo', 9, { note: '☕ First round’s on me' }),
    event(FRIENDS, 'meet', 'theo', 20, { placeName: 'Coffee by the pitch', note: minAgo(-50) }),
    event(FRIENDS, 'planned', 'theo', 2900, { note: 'Lisbon' }),
    event(FRIENDS, 'check_in', 'sam', 6, { note: 'On my way' }),
    event(FRIENDS, 'arrive', 'theo', 18, { placeName: 'The pitch' }),
    event(FRIENDS, 'paused', 'jonas', 30),
  ]);
  db.watches = [{ id: 'w-1', circleId: FAMILY, watcherId: 'nadia', targetId: ME, kind: 'arrive' }];

  const listeners = new Set<(s: Snapshot) => void>();
  const emit = () => { const s = copy(db); listeners.forEach((l) => l(s)); };
  const log = (circleId: string, kind: EventKind, actorId: string, extra: Partial<CircleEvent> = {}) => {
    db.events.unshift(event(circleId, kind, actorId, 0, extra));
  };
  const circle = (id: string) => {
    const c = db.circles.find((x) => x.id === id);
    if (!c) throw new Error('You are not in this circle');
    return c;
  };
  const member = (cid: string, uid: string) => {
    const m = circle(cid).members.find((x) => x.userId === uid);
    if (!m) throw new Error('They are not in this circle');
    return m;
  };
  const after = (ms: number, fn: () => void) => setTimeout(() => { try { fn(); emit(); } catch { /* circle was left meanwhile */ } }, ms);

  const drive = walker(DRIVE);
  const walk = walker(WALK);
  const walkOnBike = walker([[700, 800], [675, 550], [1120, 575], [1340, 750], [1120, 575], [675, 550]]);

  function endTrip(cid: string, uid: string) {
    Object.assign(member(cid, uid), { headingPlaceId: null, headingSince: null });
    db.journeys = db.journeys.filter((j) => !(j.circleId === cid && j.userId === uid));
    db.checkpoints = db.checkpoints.filter((p) => !(p.circleId === cid && p.userId === uid && p.passedAt && !p.everyTime));
  }

  /** The same place, checkpoint and trip rules as the server, in short form. */
  function move(cid: string, uid: string, p: Pt, speed: number) {
    const c = db.circles.find((x) => x.id === cid);
    const m = c?.members.find((x) => x.userId === uid);
    if (!c || !m || m.pausedAt || (m.approximate && !m.sosSince)) return;
    const here = at(p);
    const now = new Date().toISOString();
    const was = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : here;
    for (const p of db.checkpoints.filter((x) => x.circleId === cid && x.userId === uid)) {
      if (p.armed && segmentDistanceM(was, here, p) <= p.radiusM) {
        Object.assign(p, { armed: false, passedAt: now });
        log(cid, 'passed', uid, { note: p.name });
      } else if (!p.armed && (p.everyTime || !p.passedAt) && distanceM(here, p) > p.radiusM + 200) p.armed = true;
    }
    const trip = db.journeys.find((j) => j.circleId === cid && j.userId === uid);
    const goal = c.places.find((p) => p.id === trip?.placeId);
    if (trip?.nearM && goal && distanceM(here, goal) <= trip.nearM) {
      log(cid, 'nearly', uid, { placeName: goal.name, note: String(Math.round(distanceM(here, goal))) });
      trip.nearM = null;
    }
    const inside = c.places.find((pl) => distanceM(here, pl) <= pl.radiusM);
    if ((inside?.id ?? null) !== m.placeId) {
      const old = c.places.find((pl) => pl.id === m.placeId);
      for (const [kind, place] of [['leave', old], ['arrive', inside]] as const) {
        if (!place) continue;
        log(cid, kind, uid, { placeName: place.name });
        for (const w of db.watches.filter((x) => x.circleId === cid && x.targetId === uid && x.kind === kind)) {
          log(cid, 'watch_hit', uid, { targetId: w.watcherId, placeName: place.name, note: kind });
          db.watches = db.watches.filter((x) => x !== w);
        }
      }
      if (inside && m.headingPlaceId === inside.id) endTrip(cid, uid);
      m.placeId = inside?.id ?? null;
      m.placeSince = inside ? now : null;
    }
    Object.assign(m, here, { speed, updatedAt: now });
  }

  let timer: ReturnType<typeof setInterval> | undefined;
  const STEP = 2; // seconds
  function tick() {
    move(FAMILY, 'omar', drive(11 * STEP), 11);
    const w = walk(1.4 * STEP);
    for (const c of db.circles) move(c.id, ME, w, 1.4);
    move(FRIENDS, 'sam', walkOnBike(5 * STEP), 5);
    const now = new Date().toISOString();
    for (const c of db.circles) {
      for (const m of c.members) {
        const quiet = m.userId === 'grandad' || m.userId === 'priya' || m.pausedAt || m.lat == null;
        if (!quiet) m.updatedAt = now;
      }
    }
    emit();
  }

  return {
    async load() { return copy(db); },
    subscribe(onChange) {
      listeners.add(onChange);
      timer ??= setInterval(tick, STEP * 1000);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0) { clearInterval(timer); timer = undefined; }
      };
    },

    async saveProfile(p) {
      Object.assign(me, p);
      for (const c of db.circles) Object.assign(member(c.id, ME), p);
      emit();
    },
    async deleteAccount() { db.circles = []; db.events = []; db.watches = []; db.drives = []; db.checkpoints = []; db.journeys = []; db.cards = []; },

    async createCircle(name, emoji) {
      const id = newId();
      const here = family.members.find((m) => m.userId === ME) ?? mine;
      db.circles.push({
        id, name, emoji, speedAlertKmh: null, places: [], plans: [], meetups: [], dailyChecks: [],
        members: [{ ...mine, name: me.name, color: me.color, sign: me.sign, phone: me.phone, role: 'owner', lat: here.lat, lng: here.lng, updatedAt: minAgo(0) }],
      });
      emit();
      return id;
    },
    async updateCircle(id, c) { Object.assign(circle(id), c); emit(); },
    async createInvite() {
      return { id: newId(), code: newCode(), expiresAt: minAgo(-72 * 60), maxUses: 10, uses: 0 };
    },
    async revokeInvite() {},
    async previewInvite(code) {
      if (code.length !== 8) return null;
      return {
        circleId: 'cousins', circleName: 'Cousins', circleEmoji: '🎉', invitedBy: 'Maya',
        members: [{ name: 'Maya', color: 'teal', sign: '🦊' }, { name: 'Idris', color: 'rust', sign: null }],
        alreadyIn: db.circles.some((c) => c.id === 'cousins'),
      };
    },
    async joinCircle() {
      if (!db.circles.some((c) => c.id === 'cousins')) {
        const here = at([-90, 290]);
        db.circles.push({
          id: 'cousins', name: 'Cousins', emoji: '🎉', speedAlertKmh: null, places: [], plans: [], meetups: [], dailyChecks: [],
          members: [
            { ...blank, userId: 'maya', name: 'Maya', color: 'teal', sign: '🦊', role: 'owner', phone: phone(8), ...at([250, 915]), battery: 0.6 },
            { ...blank, userId: 'idris', name: 'Idris', color: 'rust', phone: phone(9), ...at([-930, 215]), battery: 0.22 },
            { ...mine, name: me.name, color: me.color, sign: me.sign, phone: me.phone, ...here, updatedAt: minAgo(0) },
          ],
        });
        log('cousins', 'joined', ME);
        emit();
      }
      return 'cousins';
    },
    async leaveCircle(id) {
      db.circles = db.circles.filter((c) => c.id !== id);
      db.events = db.events.filter((e) => e.circleId !== id);
      db.watches = db.watches.filter((w) => w.circleId !== id);
      emit();
    },
    async removeMember(id, uid) {
      log(id, 'removed', ME, { note: nameOf(uid) });
      const c = circle(id);
      c.members = c.members.filter((m) => m.userId !== uid);
      db.watches = db.watches.filter((w) => w.targetId !== uid && w.watcherId !== uid);
      emit();
    },
    async setRole(id, uid, role) {
      if (role === 'owner') member(id, ME).role = 'admin';
      member(id, uid).role = role;
      emit();
    },

    async setSharing(id, s) {
      const m = member(id, ME);
      if (s.paused && m.sosSince) throw new Error('End your SOS before you pause sharing');
      const was = !!m.pausedAt;
      m.approximate = s.approximate;
      m.pausedAt = s.paused ? (m.pausedAt ?? minAgo(0)) : null;
      m.pausedUntil = s.paused ? s.until : null;
      if (s.paused) Object.assign(m, { lat: null, lng: null, speed: null, battery: null, placeId: null, placeSince: null });
      if (s.paused || s.approximate) endTrip(id, ME);
      if (!s.paused) Object.assign(m, at([-90, 290]), { battery: 0.64, updatedAt: minAgo(0), accuracy: s.approximate ? 1500 : 12 });
      if (was !== s.paused) log(id, s.paused ? 'paused' : 'resumed', ME);
      emit();
    },
    async reportLocation() {},
    async checkIn(id, status) {
      Object.assign(member(id, ME), { status, statusAt: minAgo(0) });
      log(id, 'check_in', ME, { note: status });
      emit();
    },
    async clearStatus(id) { Object.assign(member(id, ME), { status: null, statusAt: null }); emit(); },
    async askCheckIn(id, uid) {
      const recent = db.events.some((e) => e.kind === 'ask' && e.actorId === ME && e.targetId === uid && Date.now() - Date.parse(e.createdAt) < 120_000);
      if (recent) throw new Error('You just asked. Give them a couple of minutes.');
      log(id, 'ask', ME, { targetId: uid });
      emit();
      after(5000, () => {
        const reply = uid === 'omar' ? 'Driving, all good' : 'All good here';
        Object.assign(member(id, uid), { status: reply, statusAt: minAgo(0) });
        log(id, 'check_in', uid, { note: reply });
      });
    },
    async sendBuzz(id, message, target) {
      log(id, 'buzz', ME, { note: message, targetId: target });
      emit();
      const answers = ['👍', '❤️', 'On it!', '😂', 'Okay!'];
      const from = target ?? circle(id).members.find((m) => m.userId !== ME && !m.pausedAt)?.userId;
      if (from) after(4000, () => log(id, 'buzz', from, { note: answers[++counter % answers.length], targetId: target ? ME : null }));
    },
    async startJourney(id, plan) {
      const m = member(id, ME);
      if (m.approximate || m.pausedAt) throw new Error('Share your exact location with this circle first');
      const place = circle(id).places.find((p) => p.id === plan.placeId);
      if (place && place.id === m.placeId) throw new Error('You are already there');
      const old = db.journeys.find((j) => j.circleId === id && j.userId === ME);
      const near = plan.nearM && place && m.lat != null && m.lng != null && distanceM({ lat: m.lat, lng: m.lng }, place) <= plan.nearM ? null : plan.nearM;
      db.journeys = [...db.journeys.filter((j) => j !== old), { ...plan, nearM: near, circleId: id, userId: ME, startedAt: old?.startedAt ?? minAgo(0) }];
      Object.assign(m, { headingPlaceId: place?.id ?? null, headingSince: minAgo(0) });
      if (!old || old.placeId !== plan.placeId) log(id, 'heading', ME, { placeName: place?.name ?? null });
      emit();
    },
    async endJourney(id) { endTrip(id, ME); emit(); },
    async addCheckpoint(id, c) {
      const m = member(id, ME);
      const here = m.lat != null && m.lng != null ? { lat: m.lat, lng: m.lng } : null;
      db.checkpoints.push({ ...c, id: newId(), circleId: id, userId: ME, radiusM: 60, armed: !here || distanceM(here, c) > 60, passedAt: null });
      emit();
    },
    async removeCheckpoint(id) { db.checkpoints = db.checkpoints.filter((p) => p.id !== id); emit(); },
    async startSos(id) {
      const m = member(id, ME);
      if (m.sosSince) return;
      Object.assign(m, m.lat == null ? at([-90, 290]) : {}, { sosSince: minAgo(0), updatedAt: minAgo(0) });
      log(id, 'sos', ME);
      emit();
    },
    async endSos(id) {
      const m = member(id, ME);
      if (!m.sosSince) return;
      m.sosSince = null;
      if (m.pausedAt) Object.assign(m, { lat: null, lng: null, speed: null, placeId: null });
      log(id, 'sos_end', ME);
      emit();
    },

    async savePlan(cid, p) {
      const c = circle(cid);
      const old = c.plans.find((x) => x.id === p.id);
      const id = old?.id ?? newId();
      if (old) Object.assign(old, p);
      else {
        c.plans.push({ ...p, id, circleId: cid, createdBy: ME, items: [] });
        log(cid, 'planned', ME, { note: p.title });
      }
      c.plans.sort((a, b) => a.startsOn.localeCompare(b.startsOn));
      emit();
      return id;
    },
    async deletePlan(id) { for (const c of db.circles) c.plans = c.plans.filter((p) => p.id !== id); emit(); },
    async saveItem(planId, i) {
      const plan = db.circles.flatMap((c) => c.plans).find((p) => p.id === planId);
      if (!plan) throw new Error('That trip is gone');
      plan.items = [...plan.items.filter((x) => x.id !== i.id), { ...i, id: i.id ?? newId(), planId }].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      emit();
    },
    async deleteItem(id) { for (const p of db.circles.flatMap((c) => c.plans)) p.items = p.items.filter((i) => i.id !== id); emit(); },
    async createMeetup(cid, m) {
      const id = newId();
      circle(cid).meetups.push({ ...m, id, circleId: cid, createdBy: ME, people: [{ userId: ME, going: true, arrivedAt: null }] });
      log(cid, 'meet', ME, { placeName: m.name, note: m.meetAt });
      emit();
      const friend = circle(cid).members.find((x) => x.userId !== ME && !x.pausedAt);
      if (friend) after(3500, () => circle(cid).meetups.find((x) => x.id === id)?.people.push({ userId: friend.userId, going: true, arrivedAt: null }));
      return id;
    },
    async answerMeetup(id, going) {
      const m = db.circles.flatMap((c) => c.meetups).find((x) => x.id === id);
      if (m) m.people = [...m.people.filter((p) => p.userId !== ME), { userId: ME, going, arrivedAt: null }];
      emit();
    },
    async cancelMeetup(id) { for (const c of db.circles) c.meetups = c.meetups.filter((m) => m.id !== id); emit(); },
    async setDailyCheck(cid, check) {
      const c = circle(cid);
      c.dailyChecks = [...c.dailyChecks.filter((d) => d.userId !== ME), ...(check ? [{ userId: ME, ...check }] : [])];
      emit();
    },
    async saveCard(card) { db.cards = card ? [{ userId: ME, ...card } satisfies EmergencyCard] : []; emit(); },

    async savePlace(cid, p) {
      const c = circle(cid);
      const existing = c.places.find((x) => x.id === p.id);
      if (existing) Object.assign(existing, p);
      else c.places.push({ ...p, id: newId(), circleId: cid, createdBy: ME });
      emit();
    },
    async deletePlace(id) {
      for (const c of db.circles) {
        c.places = c.places.filter((p) => p.id !== id);
        for (const m of c.members) if (m.placeId === id) Object.assign(m, { placeId: null, placeSince: null });
      }
      emit();
    },
    async setWatch(circleId, targetId, kind, on) {
      db.watches = db.watches.filter((w) => !(w.circleId === circleId && w.watcherId === ME && w.targetId === targetId && w.kind === kind));
      if (on) db.watches.push({ id: newId(), circleId, watcherId: ME, targetId, kind });
      emit();
    },
    async cancelWatch(id) { db.watches = db.watches.filter((w) => w.id !== id); emit(); },
  };
}
