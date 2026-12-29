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
const report = (db, lat, lng) => db.rpc('report_location', { p_lat: lat, p_lng: lng, p_accuracy: 10, p_speed: 0, p_battery: 0.72, p_charging: false });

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
  async cleanup() {
    for (const who of ['app', 'friend']) {
      const { db, error } = await signIn(who);
      if (!error) need(`delete ${who}`, await db.rpc('delete_account'));
      console.log(who, error ? 'was not there' : 'deleted');
    }
  },
  credentials() { console.log(`${email('app')} ${password}`); },
};

if (!commands[cmd]) fail('usage', 'friend.mjs setup | buzz <text> | check <text> | cleanup | credentials');
await commands[cmd]();
process.exit(0);
