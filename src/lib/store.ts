import { useEffect, useState } from 'react';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { handleNews, startFresh } from './alerts';
import { createDemoBackend } from './backend/demo';
import { createSupabaseBackend } from './backend/supabase';
import type { Backend } from './backend/types';
import { getAccess, setPace, startSharing, stopSharing, type LocationAccess } from './location-task';
import { registerPhone, unregisterPhone } from './push';
import { supabase } from './supabase';
import { clearReminders, setReminders } from './reminders';
import { loadLook } from './theme';
import { myZone } from './time';
import type { Circle, CircleEvent, Member, Snapshot } from './types';

export type Phase = 'loading' | 'offline' | 'signedOut' | 'needsProfile' | 'needsLocation' | 'ready';

/** The first page someone may see at each step. Pages for other steps are locked. */
export const START = { offline: '/offline', signedOut: '/welcome', needsProfile: '/setup', needsLocation: '/permissions', ready: '/' } as const;

type Question = { title: string; body: string; action: string; danger?: boolean };

type Store = {
  phase: Phase;
  demo: boolean;
  data: Snapshot;
  circleId: string | null;
  access: LocationAccess;
  /** Set while the server can't be reached: when what's on screen was last true. */
  offlineSince: string | null;
  /** A code from an invite link, kept until the person has finished signing up. */
  pendingCode: string | null;
  toast: { text: string; bad: boolean; id: number } | null;
  /** A buzz, SOS or check-in request that just came in. */
  incoming: CircleEvent | null;
  /** When each circle's buzz page was last open, for the unread count. */
  buzzSeen: Record<string, string>;
  /** Quick messages the person added themselves. */
  myBuzzes: string[];
  question: (Question & { answer: (yes: boolean) => void }) | null;

  boot: () => void;
  startDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  finishSetup: () => Promise<void>;
  /** Tries again after the server couldn't be reached. */
  retry: () => Promise<void>;
  /** Fetches everything again, for when the app comes back to the front. */
  refresh: () => Promise<void>;
  selectCircle: (id: string) => void;
  setPendingCode: (code: string | null) => void;
  markBuzzSeen: (circleId: string) => void;
  setMyBuzzes: (list: string[]) => void;
  say: (text: string, bad?: boolean) => void;
  ask: (q: Question) => Promise<boolean>;
  /** Runs one server call. Shows `done` if it worked, or the reason if it didn't. */
  run: <T>(fn: (b: Backend) => Promise<T>, done?: string) => Promise<{ ok: true; value: T } | { ok: false }>;
};

const empty: Snapshot = { me: null, circles: [], events: [], watches: [], drives: [], checkpoints: [], journeys: [], cards: [] };
const CACHE = 'last-seen';
let backend: Backend | null = null;
let unsubscribe = () => {};
let userId: string | null = null;
let toastId = 0;
let savedAt = 0;

/** What was on screen last time, for opening the app on a plane or a mountain. Kept only on this phone. */
async function readCache(id: string): Promise<{ data: Snapshot; at: string } | null> {
  const saved = JSON.parse((await AsyncStorage.getItem(CACHE)) ?? 'null') as { id: string; data: Snapshot; at: string } | null;
  return saved?.id === id && Array.isArray(saved.data.cards) ? saved : null;
}

/** Whose session is on this phone, even if it can't be refreshed right now. */
async function savedUser(): Promise<string | null> {
  try {
    const key = (await AsyncStorage.getAllKeys()).find((k) => /^sb-.+-auth-token$/.test(k));
    return key ? ((JSON.parse((await AsyncStorage.getItem(key)) ?? 'null') as { user?: { id?: string } } | null)?.user?.id ?? null) : null;
  } catch {
    return null;
  }
}

export const useStore = create<Store>((set, get) => {
  /** Puts news from the server on screen. */
  const show = (data: Snapshot) => {
    if (get().offlineSince) set({ offlineSince: null });
    if (data.me) {
      const id = data.me.id;
      if (!get().demo && id === userId) {
        void setReminders(data).catch(() => {});
        if (Date.now() - savedAt > 5_000) {
          savedAt = Date.now();
          AsyncStorage.setItem(CACHE, JSON.stringify({ id, at: new Date().toISOString(), data })).catch(() => {});
        }
        // A daily check-in follows the clock where the person is, so move it along when they travel.
        const zone = myZone();
        for (const c of data.circles) {
          const check = c.dailyChecks.find((d) => d.userId === id);
          if (check && check.tz !== zone) void backend?.setDailyCheck(c.id, { byTime: check.byTime, tz: zone }).catch(() => {});
        }
      }
      // Report more often while there's something on the road to catch.
      if (!get().demo && id === userId) {
        void setPace(data.journeys.some((j) => j.userId === id) || data.checkpoints.some((p) => p.userId === id && p.armed && !p.everyTime)).catch(() => {});
      }
      const place = (e: CircleEvent) => data.circles.find((c) => c.id === e.circleId)?.places.find((p) => p.name === e.placeName);
      const wanted = data.events.slice(0, 30).filter((e) =>
        e.kind === 'arrive' ? place(e)?.notifyArrive !== false : e.kind === 'leave' ? place(e)?.notifyLeave !== false : true);
      void handleNews(
        data.me.id, wanted,
        (id) => data.circles.find((c) => c.id === id)?.name ?? 'Your circle',
        (e) => set({ incoming: e }),
      ).catch(() => {});
    }
    set((s) => ({
      data,
      circleId: data.circles.some((c) => c.id === s.circleId) ? s.circleId : (data.circles[0]?.id ?? null),
    }));
  };

  async function connect(next: Backend, demo: boolean) {
    unsubscribe();
    backend = next;
    set({ demo });
    const saved = !demo && userId ? await readCache(userId).catch(() => null) : null;
    if (saved) {
      // Start with what was on screen last time. The server's answer replaces it when it comes.
      const { circles } = saved.data;
      set((s) => ({ data: saved.data, circleId: circles.some((c) => c.id === s.circleId) ? s.circleId : (circles[0]?.id ?? null) }));
      const offline = () => { if (backend === next && get().data === saved.data) set({ offlineSince: saved.at }); };
      setTimeout(offline, 6_000);
      next.load().then((data) => { if (backend === next) show(data); }).catch(offline);
    } else {
      const first = await next.load();
      if (first.me) await startFresh(first.me.id, first.events, demo).catch(() => {});
      show(first);
    }
    unsubscribe = next.subscribe(show);
    await advance();
  }

  /** Moves on to the first setup step that isn't done yet. */
  async function advance() {
    const { data, demo } = get();
    if (!data.me) return set({ phase: 'needsProfile' });
    await startFresh(data.me.id, data.events).catch(() => {});
    if (demo) return set({ phase: 'ready', access: 'always' });
    const access = await getAccess();
    if (access === 'unasked') return set({ phase: 'needsLocation', access });
    set({ phase: 'ready', access });
    startSharing().then((a) => set({ access: a })).catch(() => {});
    void registerPhone();
  }

  function disconnect() {
    unsubscribe();
    unsubscribe = () => {};
    backend = null;
    userId = null;
    set({ phase: 'signedOut', demo: false, data: empty, circleId: null, incoming: null, offlineSince: null });
  }

  return {
    phase: 'loading',
    demo: false,
    data: empty,
    circleId: null,
    access: 'unasked',
    offlineSince: null,
    pendingCode: null,
    toast: null,
    incoming: null,
    buzzSeen: {},
    myBuzzes: [],
    question: null,

    boot() {
      void loadLook();
      AsyncStorage.multiGet(['buzz-seen', 'my-buzzes']).then((rows) => {
        const [seen, mine] = rows.map(([, v]) => v);
        set({ buzzSeen: seen ? JSON.parse(seen) : {}, myBuzzes: mine ? JSON.parse(mine) : [] });
      }).catch(() => {});
      if (!supabase) return set({ phase: 'signedOut' });
      const db = supabase;
      const openSaved = async (orLeave: boolean) => {
        const saved = await savedUser();
        if (!saved) return orLeave ? disconnect() : undefined;
        if (saved === userId) return;
        userId = saved;
        await connect(createSupabaseBackend(db, saved), false).catch(() => set({ phase: 'offline' }));
      };
      // Without a signal the check below can take half a minute.
      setTimeout(() => { if (get().phase === 'loading' && !userId) void openSaved(false); }, 3_000);
      db.auth.onAuthStateChange((_event, session) => {
        const id = session?.user.id ?? null;
        if (get().demo || (id && id === userId)) return;
        if (!id) {
          // With no signal an old session can't be renewed, but its owner is still signed in.
          setTimeout(() => { void openSaved(true); }, 0);
          return;
        }
        userId = id;
        // Supabase asks that other calls wait until this callback has returned.
        // Someone who opens the app without a signal is still signed in, so don't show the welcome page.
        setTimeout(() => { connect(createSupabaseBackend(db, id), false).catch(() => set({ phase: 'offline' })); }, 0);
      });
    },

    startDemo: () => connect(createDemoBackend(), true),

    async signOut() {
      if (get().demo) return disconnect();
      await stopSharing().catch(() => {});
      await clearReminders().catch(() => {});
      await AsyncStorage.removeItem(CACHE).catch(() => {});
      await unregisterPhone().catch(() => {});
      await supabase?.auth.signOut({ scope: 'local' });
      disconnect();
    },

    async retry() {
      if (!supabase || !userId) return set({ phase: 'signedOut' });
      await connect(createSupabaseBackend(supabase, userId), false).catch(() => get().say('Still can’t reach the server.', true));
    },

    async refresh() {
      const b = backend;
      const data = await b?.load().catch(() => null);
      if (backend !== b || !b) return;
      if (data) show(data);
      else set((s) => ({ offlineSince: s.offlineSince ?? new Date().toISOString() }));
    },

    async finishSetup() {
      if (backend) show(await backend.load());
      const access = await getAccess();
      if (get().data.me && access !== 'unasked') set({ phase: 'ready', access });
      await advance();
    },

    selectCircle: (id) => set({ circleId: id }),
    setPendingCode: (pendingCode) => set({ pendingCode }),
    markBuzzSeen(circleId) {
      const buzzSeen = { ...get().buzzSeen, [circleId]: new Date().toISOString() };
      set({ buzzSeen });
      AsyncStorage.setItem('buzz-seen', JSON.stringify(buzzSeen)).catch(() => {});
    },
    setMyBuzzes(myBuzzes) {
      set({ myBuzzes });
      AsyncStorage.setItem('my-buzzes', JSON.stringify(myBuzzes)).catch(() => {});
    },
    say(text, bad = false) { set({ toast: { text, bad, id: ++toastId } }); },
    ask: (q) => new Promise((resolve) => {
      set({ question: { ...q, answer: (yes) => { set({ question: null }); resolve(yes); } } });
    }),

    async run(fn, done) {
      if (!backend) return { ok: false };
      const b = backend;
      try {
        const value = await fn(b);
        // Live updates also bring this, but the person who tapped shouldn't have to wait for them.
        const fresh = await b.load().catch(() => null);
        if (fresh && backend === b) show(fresh);
        if (done) get().say(done);
        return { ok: true, value };
      } catch (e) {
        get().say(e instanceof Error ? e.message : 'That didn\'t work. Try again.', true);
        return { ok: false };
      }
    },
  };
});

export const useCircle = (): Circle | null =>
  useStore((s) => s.data.circles.find((c) => c.id === s.circleId) ?? null);

export const useMe = (): Member | null => {
  const circle = useCircle();
  const id = useStore((s) => s.data.me?.id);
  return circle?.members.find((m) => m.userId === id) ?? null;
};

/** The current time, refreshed every 20 seconds so "3 min ago" stays true. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  const data = useStore((s) => s.data);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  // New data can be newer than the last tick.
  const newest = data.events[0] ? Date.parse(data.events[0].createdAt) : 0;
  return Math.max(now, newest);
}
