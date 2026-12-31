// The other half of the emulator test: a second person, using the real server from a script.
// It makes two throwaway accounts for each run and deletes them at the end.
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const id = process.env.TEST_ID ?? 'local';
const password = `test-${id}-porch`;
const email = (who) => `smoke-${who}-${id}@example.com`;
const [cmd, arg] = process.argv.slice(2);

const fail = (what, error) => { console.error(`${what}: ${error.message ?? error}`); process.exit(1); };
const need = (what, { data, error }) => (error ? fail(what, error) : data);

async function signUp(who) {
  const res = await fetch(`${url}/functions/v1/signup`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key }, body: JSON.stringify({ email: email(who), password }),
  });
  if (!res.ok) fail(`sign up ${who}`, await res.text());
}
async function signIn(who) {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.auth.signInWithPassword({ email: email(who), password });
  return { db, user: data.user, error };
}
async function friend() {
  const f = await signIn('friend');
  if (f.error) fail('sign in friend', f.error);
  return f;
}
const report = (db, lat, lng, speed = 0) => db.rpc('report_location', { p_lat: lat, p_lng: lng, p_accuracy: 10, p_speed: speed, p_battery: 0.72, p_charging: false });

const commands = {
  // Prints the invite code for the app to use.
  async setup() {
    await signUp('friend');
    const { db, user } = await friend();
    need('profile', await db.from('profiles').insert({ id: user.id, name: 'Robin', color: 'teal', sign: '🦊' }));
    const circle = need('circle', await db.rpc('create_circle', { p_name: 'Test street', p_emoji: '🎉' }));
    need('place', await db.from('places').insert({ circle_id: circle, name: 'Library', icon: 'school', lat: 51.4567, lng: -0.1432, radius_m: 150, created_by: user.id }));
    need('location', await report(db, 51.4567, -0.1432));
    console.log(need('invite', await db.rpc('create_invite', { p_circle: circle })).code);
  },
  async buzz() {
    const { db } = await friend();
    await report(db, 51.4567, -0.1432);
    const [circle] = need('circles', await db.from('circles').select('id'));
    need('buzz', await db.rpc('send_buzz', { p_circle: circle.id, p_message: arg }));
  },
  // Exits with an error unless the app user's position and buzz have reached the friend.
  async check() {
    const { db, user } = await friend();
    const states = need('states', await db.from('member_states').select('user_id, lat, lng, battery'));
    const app = states.find((s) => s.user_id !== user.id);
    if (app?.lat == null) fail('check', 'the app user has no position yet');
    const buzzes = need('events', await db.from('events').select('note').eq('kind', 'buzz').neq('actor_id', user.id));
    if (!buzzes.some((b) => b.note.includes(arg))) fail('check', `no buzz containing "${arg}"`);
    console.log(`position ${app.lat.toFixed(3)}, ${app.lng.toFixed(3)} and the buzz arrived`);
  },
  // Drives past a checkpoint without ever reporting from close to it.
  async drive() {
    const { db } = await friend();
    const [circle] = need('circles', await db.from('circles').select('id'));
    need('checkpoint', await db.rpc('add_checkpoint', { p_circle: circle.id, p_name: arg, p_lat: 51.47, p_lng: -0.1432 }));
    need('before', await report(db, 51.4672, -0.1432, 14));
    need('after', await report(db, 51.4735, -0.1432, 14));
  },
  // Prints where the app user's checkpoint is.
  async point() {
    const { db, user } = await friend();
    const [p] = need('checkpoints', await db.from('checkpoints').select('lat, lng, name').neq('user_id', user.id));
    if (!p) fail('point', 'no checkpoint yet');
    console.log(`${p.lat} ${p.lng} ${p.name}`);
  },
  async passed() {
    const { db, user } = await friend();
    const events = need('events', await db.from('events').select('note').eq('kind', 'passed').neq('actor_id', user.id));
    if (!events.some((e) => e.note === arg)) fail('passed', `they haven't passed ${arg}`);
    console.log('passed');
  },
  // Promises to be somewhere in five seconds, then doesn't turn up.
  async late() {
    const { db } = await friend();
    const [circle] = need('circles', await db.from('circles').select('id'));
    need('trip', await db.rpc('start_journey', { p_circle: circle.id, p_due_at: new Date(Date.now() + 5000).toISOString() }));
  },
  // Asks everyone to meet where the emulator's phone starts out.
  async meet() {
    const { db } = await friend();
    const [circle] = need('circles', await db.from('circles').select('id'));
    need('meetup', await db.rpc('create_meetup', { p_circle: circle.id, p_name: arg, p_lat: 51.4531, p_lng: -0.1489, p_at: new Date(Date.now() + 20 * 60_000).toISOString() }));
  },
  async there() {
    const { db, user } = await friend();
    const people = need('answers', await db.from('meetup_people').select('user_id, going, arrived_at').neq('user_id', user.id));
    if (!people.some((p) => p.arrived_at)) fail('there', `not there yet: ${JSON.stringify(people)}`);
    console.log('there');
  },
  // Checks that a flight added in the app has reached the friend.
  async planned() {
    const { db } = await friend();
    const plans = need('plans', await db.from('plans').select('title, plan_people(user_id), plan_items(title, to_name, starts_at, starts_tz)'));
    const found = plans.flatMap((p) => p.plan_items).find((i) => i.title === arg);
    if (!found) fail('planned', JSON.stringify(plans));
    console.log(`${found.title} to ${found.to_name}, ${found.starts_at} ${found.starts_tz}`);
  },
  async city() {
    const { db, user } = await friend();
    const events = need('events', await db.from('events').select('note').eq('kind', 'city').neq('actor_id', user.id));
    if (!events.some((e) => e.note.includes(arg))) fail('city', `not in ${arg} yet: ${JSON.stringify(events)}`);
    console.log(events[0].note);
  },
  // Promises to check in within a couple of minutes, then doesn't.
  async promise() {
    const { db } = await friend();
    const [circle] = need('circles', await db.from('circles').select('id'));
    need('daily check', await db.rpc('set_daily_check', { p_circle: circle.id, p_by: new Date(Date.now() + 90_000).toISOString().slice(11, 16), p_tz: 'UTC' }));
  },
  async cleanup() {
    for (const who of ['app', 'friend']) {
      const { db, error } = await signIn(who);
      if (!error) need(`delete ${who}`, await db.rpc('delete_account'));
      console.log(who, error ? 'was not there' : 'deleted');
    }
  },
  credentials() { console.log(`${email('app')} ${password}`); },
};

if (!commands[cmd]) fail('usage', 'friend.mjs setup | buzz <text> | check <text> | drive <name> | point | passed <name> | late | meet <name> | there | planned <title> | city <name> | promise | cleanup | credentials');
await commands[cmd]();
process.exit(0);
