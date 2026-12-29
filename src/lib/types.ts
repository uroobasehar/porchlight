export type Role = 'owner' | 'admin' | 'member';

export type Profile = { id: string; name: string; phone: string | null; color: string };

export type Member = {
  userId: string;
  name: string;
  phone: string | null;
  color: string;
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

export type Circle = { id: string; name: string; members: Member[]; places: Place[] };

export type EventKind =
  | 'joined' | 'left' | 'removed' | 'arrive' | 'leave' | 'check_in' | 'ask'
  | 'watch_hit' | 'paused' | 'resumed' | 'battery_low' | 'sos' | 'sos_end';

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
  invitedBy: string | null;
  members: { name: string; color: string }[];
  alreadyIn: boolean;
};

export type Snapshot = {
  me: Profile | null;
  circles: Circle[];
  events: CircleEvent[];
  watches: Watch[];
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
