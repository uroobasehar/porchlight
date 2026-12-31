import type { EmergencyCard, Fix, Invite, InvitePreview, ItemDraft, JourneyPlan, PlaceDraft, PlanDraft, Role, Snapshot, WatchKind } from '../types';

/**
 * Everything the screens need from a server. There are two versions: `supabase.ts` is the real
 * one, `demo.ts` is an in-memory stand-in. To move to another server, write a third.
 */
export interface Backend {
  load(): Promise<Snapshot>;
  /** Calls back with a fresh snapshot whenever something changes. Returns a stop function. */
  subscribe(onChange: (next: Snapshot) => void): () => void;

  saveProfile(p: { name: string; phone: string | null; color: string; sign: string | null }): Promise<void>;
  deleteAccount(): Promise<void>;

  createCircle(name: string, emoji: string): Promise<string>;
  updateCircle(circleId: string, c: { name: string; emoji: string; speedAlertKmh: number | null }): Promise<void>;
  createInvite(circleId: string): Promise<Invite>;
  revokeInvite(inviteId: string): Promise<void>;
  previewInvite(code: string): Promise<InvitePreview | null>;
  joinCircle(code: string): Promise<string>;
  leaveCircle(circleId: string): Promise<void>;
  removeMember(circleId: string, userId: string): Promise<void>;
  setRole(circleId: string, userId: string, role: Role): Promise<void>;

  setSharing(circleId: string, s: { approximate: boolean; paused: boolean; until: string | null }): Promise<void>;
  reportLocation(fix: Fix): Promise<void>;
  checkIn(circleId: string, status: string): Promise<void>;
  clearStatus(circleId: string): Promise<void>;
  /** A short message that makes phones buzz. No target means the whole circle. */
  sendBuzz(circleId: string, message: string, targetId: string | null): Promise<void>;
  /** Starts a trip, or changes the one under way. */
  startJourney(circleId: string, plan: JourneyPlan): Promise<void>;
  endJourney(circleId: string): Promise<void>;
  addCheckpoint(circleId: string, c: { name: string; lat: number; lng: number; everyTime: boolean }): Promise<void>;
  removeCheckpoint(id: string): Promise<void>;
  askCheckIn(circleId: string, userId: string): Promise<void>;
  startSos(circleId: string, at: { lat: number; lng: number } | null): Promise<void>;
  endSos(circleId: string): Promise<void>;

  /** Makes a planned trip, or changes one that has an id. Returns the id. */
  savePlan(circleId: string, plan: PlanDraft): Promise<string>;
  deletePlan(planId: string): Promise<void>;
  saveItem(planId: string, item: ItemDraft): Promise<void>;
  deleteItem(itemId: string): Promise<void>;
  createMeetup(circleId: string, m: { name: string; lat: number; lng: number; meetAt: string }): Promise<string>;
  answerMeetup(meetupId: string, going: boolean): Promise<void>;
  cancelMeetup(meetupId: string): Promise<void>;
  /** Null switches it off. */
  setDailyCheck(circleId: string, check: { byTime: string; tz: string } | null): Promise<void>;
  /** Null deletes it. */
  saveCard(card: Omit<EmergencyCard, 'userId'> | null): Promise<void>;

  savePlace(circleId: string, place: PlaceDraft): Promise<void>;
  deletePlace(placeId: string): Promise<void>;
  setWatch(circleId: string, targetId: string, kind: WatchKind, on: boolean): Promise<void>;
  cancelWatch(watchId: string): Promise<void>;
}
