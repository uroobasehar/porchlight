import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createDemoBackend } from './backend/demo';
import { createSupabaseBackend } from './backend/supabase';
import type { Backend } from './backend/types';
import { getAccess, startSharing, stopSharing, type LocationAccess } from './location-task';
import { registerPhone, unregisterPhone } from './push';
import { supabase } from './supabase';
import type { Circle, Member, Snapshot } from './types';

export type Phase = 'loading' | 'signedOut' | 'needsProfile' | 'needsLocation' | 'ready';

/** The first page someone may see at each step. Pages for other steps are locked. */
export const START = { signedOut: '/welcome', needsProfile: '/setup', needsLocation: '/permissions', ready: '/' } as const;

type Question = { title: string; body: string; action: string; danger?: boolean };

type Store = {
  phase: Phase;
  demo: boolean;
  data: Snapshot;
  circleId: string | null;
  access: LocationAccess;
  /** A code from an invite link, kept until the person has finished signing up. */
  pendingCode: string | null;
  toast: { text: string; bad: boolean; id: number } | null;
  question: (Question & { answer: (yes: boolean) => void }) | null;

  boot: () => void;
  startDemo: () => Promise<void>;
  signOut: () => Promise<void>;
  finishSetup: () => Promise<void>;
  selectCircle: (id: string) => void;
  setPendingCode: (code: string | null) => void;
  say: (text: string, bad?: boolean) => void;
  ask: (q: Question) => Promise<boolean>;
  /** Runs one server call. Shows `done` if it worked, or the reason if it didn't. */
  run: <T>(fn: (b: Backend) => Promise<T>, done?: string) => Promise<{ ok: true; value: T } | { ok: false }>;
};

const empty: Snapshot = { me: null, circles: [], events: [], watches: [] };
let backend: Backend | null = null;
let unsubscribe = () => {};
let userId: string | null = null;
let toastId = 0;

export const useStore = create<Store>((set, get) => {
  const show = (data: Snapshot) =>
    set((s) => ({
      data,
      circleId: data.circles.some((c) => c.id === s.circleId) ? s.circleId : (data.circles[0]?.id ?? null),
    }));

  async function connect(next: Backend, demo: boolean) {
    unsubscribe();
    backend = next;
    show(await next.load());
    unsubscribe = next.subscribe(show);
    set({ demo });
    await advance();
  }

  /** Moves on to the first setup step that isn't done yet. */
  async function advance() {
    const { data, demo } = get();
    if (!data.me) return set({ phase: 'needsProfile' });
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
    set({ phase: 'signedOut', demo: false, data: empty, circleId: null });
  }

  return {
    phase: 'loading',
    demo: false,
    data: empty,
    circleId: null,
    access: 'unasked',
    pendingCode: null,
    toast: null,
    question: null,

    boot() {
      if (!supabase) return set({ phase: 'signedOut' });
      const db = supabase;
      db.auth.onAuthStateChange((_event, session) => {
        const id = session?.user.id ?? null;
        if (get().demo || (id && id === userId)) return;
        if (!id) return disconnect();
        userId = id;
        // Supabase asks that other calls wait until this callback has returned.
        setTimeout(() => {
          connect(createSupabaseBackend(db, id), false).catch((e: Error) => {
            userId = null;
            set({ phase: 'signedOut' });
            get().say(e.message, true);
          });
        }, 0);
      });
    },

    startDemo: () => connect(createDemoBackend(), true),

    async signOut() {
      if (get().demo) return disconnect();
      await stopSharing().catch(() => {});
      await unregisterPhone().catch(() => {});
      await supabase?.auth.signOut({ scope: 'local' });
      disconnect();
    },

    async finishSetup() {
      if (backend) show(await backend.load());
      const access = await getAccess();
      if (get().data.me && access !== 'unasked') set({ phase: 'ready', access });
      await advance();
    },

    selectCircle: (id) => set({ circleId: id }),
    setPendingCode: (pendingCode) => set({ pendingCode }),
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
