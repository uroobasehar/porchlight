export type Role = 'owner' | 'admin' | 'member';

export type Profile = { id: string; name: string; phone: string | null; color: string; sign: string | null };

export type Member = {
  userId: string;
  name: string;
  phone: string | null;
  color: string;
  /** An emoji to show instead of initials. */
  sign: string | null;
  role: Role;
  approximate: boolean;
  pausedAt: string | null;
  pausedUntil: string | null;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  /** Metres per second. */
  speed: number | null;
  /** 0 to 1. */
  battery: number | null;
  charging: boolean | null;
  placeId: string | null;
  placeSince: string | null;
  status: string | null;
  statusAt: string | null;
  headingPlaceId: string | null;
  headingSince: string | null;
  sosSince: string | null;
  updatedAt: string | null;
};

export type PlaceIcon = 'home' | 'school' | 'work' | 'gym' | 'shop' | 'park' | 'pin';

export type Place = {
  id: string;
  circleId: string;
  name: string;
  icon: PlaceIcon;
  lat: number;
  lng: number;
  radiusM: number;
  notifyArrive: boolean;
  notifyLeave: boolean;
  createdBy: string | null;
};

export type PlaceDraft = Omit<Place, 'id' | 'circleId' | 'createdBy'> & { id?: string };

export type Circle = {
  id: string;
  name: string;
  emoji: string;
  /** Tell the circle when someone drives faster than this. Null is off. */
  speedAlertKmh: number | null;
  members: Member[];
  places: Place[];
  plans: Plan[];
  meetups: Meetup[];
  dailyChecks: DailyCheck[];
};

export type ItemKind = 'flight' | 'train' | 'bus' | 'car' | 'boat' | 'stay' | 'other';

/** One line of a trip: a flight, a hotel, a dinner. Each end keeps its own time zone. */
export type PlanItem = {
  id: string;
  planId: string;
  kind: ItemKind;
  title: string;
  from: string | null;
  to: string | null;
  startsAt: string;
  startsTz: string;
  endsAt: string | null;
  endsTz: string | null;
  note: string | null;
};
export type ItemDraft = Omit<PlanItem, 'id' | 'planId'> & { id?: string };

/** A trip that's coming up. Days are 'YYYY-MM-DD'. */
export type Plan = {
  id: string;
  circleId: string;
  title: string;
  startsOn: string;
  endsOn: string;
  createdBy: string | null;
  people: string[];
  items: PlanItem[];
};
export type PlanDraft = Pick<Plan, 'title' | 'startsOn' | 'endsOn' | 'people'> & { id?: string };

export type Meetup = {
  id: string;
  circleId: string;
  name: string;
  lat: number;
  lng: number;
  meetAt: string;
  createdBy: string | null;
  people: { userId: string; going: boolean; arrivedAt: string | null }[];
};

/** "I'll check in every day by nine." The circle is told if it doesn't happen. */
export type DailyCheck = { userId: string; byTime: string; tz: string };

/** The circle can only read this while its owner's SOS is on. */
export type EmergencyCard = {
  userId: string;
  blood: string;
  conditions: string;
  medicines: string;
  contactName: string;
  contactPhone: string;
  insurance: string;
};

export type Drive = {
  id: string;
  circleId: string;
  userId: string;
  startedAt: string;
  endedAt: string;
  distanceM: number;
  /** Metres per second. */
  topSpeed: number;
  fromPlace: string | null;
  toPlace: string | null;
};

export type EventKind =
  | 'joined' | 'left' | 'removed' | 'arrive' | 'leave' | 'check_in' | 'ask'
  | 'watch_hit' | 'paused' | 'resumed' | 'battery_low' | 'sos' | 'sos_end'
  | 'buzz' | 'heading' | 'speeding'
  | 'passed' | 'nearly' | 'late' | 'stopped' | 'quiet'
  | 'city' | 'planned' | 'meet' | 'meet_there' | 'missed';

/** A point on the way. The circle is told when its owner goes past. */
export type Checkpoint = {
  id: string;
  circleId: string;
  userId: string;
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
  everyTime: boolean;
  /** Off while someone is still standing on it, or once it has been passed. */
  armed: boolean;
  passedAt: string | null;
};

/** A trip that's under way. */
export type Journey = {
  circleId: string;
  userId: string;
  placeId: string | null;
  /** Tell the circle at this many metres from the end. Null is off. */
  nearM: number | null;
  dueAt: string | null;
  /** Tell the circle about long stops, or a phone that goes quiet. */
  watch: boolean;
  startedAt: string;
};

export type JourneyPlan = Pick<Journey, 'placeId' | 'nearM' | 'dueAt' | 'watch'>;

export type CircleEvent = {
  id: string;
  circleId: string;
  kind: EventKind;
  actorId: string | null;
  actorName: string;
  targetId: string | null;
  placeName: string | null;
  note: string | null;
  createdAt: string;
};

export type WatchKind = 'arrive' | 'leave';
export type Watch = { id: string; circleId: string; watcherId: string; targetId: string; kind: WatchKind };

export type Invite = { id: string; code: string; expiresAt: string; maxUses: number; uses: number };

export type InvitePreview = {
  circleId: string;
  circleName: string;
  circleEmoji: string;
  invitedBy: string | null;
  members: { name: string; color: string; sign: string | null }[];
  alreadyIn: boolean;
};

export type Snapshot = {
  me: Profile | null;
  circles: Circle[];
  events: CircleEvent[];
  watches: Watch[];
  drives: Drive[];
  checkpoints: Checkpoint[];
  journeys: Journey[];
  cards: EmergencyCard[];
};

export type Fix = {
  lat: number;
  lng: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
  battery: number | null;
  charging: boolean | null;
  at: string;
};
