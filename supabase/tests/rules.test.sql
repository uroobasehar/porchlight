-- Checks the access rules against a plain Postgres. Run with: npm run test:db
-- It stands in for the parts of Supabase the migration expects (auth schema, roles, publication).
\set ON_ERROR_STOP on
\set QUIET on

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key, email text, encrypted_password text, raw_app_meta_data jsonb default '{}');
create table auth.identities (provider text, user_id uuid references auth.users (id) on delete cascade);
create table auth.sessions (id uuid default gen_random_uuid(), user_id uuid references auth.users (id) on delete cascade);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
grant usage on schema public to authenticated, anon, service_role;
create publication supabase_realtime;

\ir ../migrations/20261229132426_porchlight_tables.sql
\ir ../migrations/20261229153750_checkpoints_and_trips.sql
\ir ../migrations/20261231154254_travel.sql

-- Test helpers
create schema t;
grant usage on schema t to authenticated, anon;
create table t.ids (k text primary key, v uuid, s text);
grant all on t.ids to authenticated, anon;
create function t.id(p text) returns uuid language sql stable as $$ select v from t.ids where k = p $$;
create function t.code(p text) returns text language sql stable as $$ select s from t.ids where k = p $$;
create function t.ok(p boolean, p_name text) returns void language plpgsql as $$
begin
  if p is distinct from true then raise exception 'FAILED: %', p_name; end if;
  raise notice 'ok  %', p_name;
end $$;
create function t.fails(p_sql text, p_name text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then raise notice 'ok  % (%)', p_name, sqlerrm; return;
  end;
  raise exception 'FAILED: % (should have been refused)', p_name;
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'nadia@x'), ('00000000-0000-0000-0000-00000000000b', 'omar@x'),
  ('00000000-0000-0000-0000-00000000000c', 'zoe@x'),   ('00000000-0000-0000-0000-00000000000d', 'outsider@x');
\set nadia 'set request.jwt.claim.sub = ''00000000-0000-0000-0000-00000000000a'';'
\set omar  'set request.jwt.claim.sub = ''00000000-0000-0000-0000-00000000000b'';'
\set zoe   'set request.jwt.claim.sub = ''00000000-0000-0000-0000-00000000000c'';'
\set out   'set request.jwt.claim.sub = ''00000000-0000-0000-0000-00000000000d'';'
insert into t.ids(k, v) values
  ('nadia', '00000000-0000-0000-0000-00000000000a'), ('omar', '00000000-0000-0000-0000-00000000000b'),
  ('zoe', '00000000-0000-0000-0000-00000000000c'), ('out', '00000000-0000-0000-0000-00000000000d');

\o /dev/null
set role authenticated;

\echo '— Profiles, circles, invites'
:nadia insert into public.profiles (id, name, phone) values (t.id('nadia'), 'Nadia', '+15550001');
:omar  insert into public.profiles (id, name, phone) values (t.id('omar'), 'Omar', '+15550002');
:zoe   insert into public.profiles (id, name) values (t.id('zoe'), 'Zoe');
:out   insert into public.profiles (id, name) values (t.id('out'), 'Outsider');
select t.fails($$insert into public.profiles (id, name) values (gen_random_uuid(), 'Fake')$$, 'cannot create a profile for someone else');

:nadia insert into t.ids(k, v) values ('home', public.create_circle('Home'));
insert into t.ids(k, v, s) select 'inv', id, code from public.create_invite(t.id('home'), 72, 2);
select t.ok(length(t.code('inv')) = 8, 'invite code has 8 characters');

:out select t.ok((select count(*) from public.circles) = 0, 'outsider sees no circles');
select t.ok((select count(*) from public.invites) = 0, 'outsider cannot list invite codes');
select t.ok((select count(*) from public.profiles) = 1, 'outsider sees only their own profile');
select t.fails($$insert into public.circle_members (circle_id, user_id) values (t.id('home'), t.id('out'))$$, 'cannot add yourself to a circle directly');
select t.fails($$select public.create_invite(t.id('home'))$$, 'outsider cannot make an invite');
select t.fails($$select public.join_circle('WRONGCOD')$$, 'wrong code is refused');

:omar select t.ok((public.preview_invite(lower(t.code('inv'))) ->> 'circleName') = 'Home', 'preview shows the circle before joining');
select t.ok((select count(*) from public.circles) = 0, 'preview does not join');
select public.join_circle(t.code('inv'));
select public.join_circle(t.code('inv'));
select t.ok((select count(*) from public.circle_members) = 2, 'joining twice adds one membership');
select t.fails($$select public.create_invite(t.id('home'))$$, 'plain member cannot make an invite');
:zoe select public.join_circle(t.code('inv'));
:out select t.fails(format('select public.join_circle(%L)', t.code('inv')), 'code stops working after its last use');

\echo '— Locations'
:nadia insert into public.places (circle_id, name, icon, lat, lng, radius_m, created_by) values (t.id('home'), 'Home', 'home', 51.5000, -0.1000, 150, t.id('nadia'));
insert into t.ids(k, v) select 'p_home', id from public.places;
:omar select public.report_location(51.5000, -0.1000, 10, 0, null, 0.8, false, now() - interval '50 minutes');
select t.ok((select place_id from public.member_states where user_id = t.id('omar')) = t.id('p_home'), 'phone at home is placed at Home');
select t.ok((select count(*) from public.events where kind = 'arrive') = 0, 'first report is silent');
select t.fails($$update public.member_states set lat = 0$$, 'cannot write positions directly');

:zoe insert into public.watches (circle_id, watcher_id, target_id, kind) values (t.id('home'), t.id('zoe'), t.id('omar'), 'leave');
select t.fails($$insert into public.watches (circle_id, watcher_id, target_id, kind) values (t.id('home'), t.id('nadia'), t.id('omar'), 'leave')$$, 'cannot set a watch in someone else''s name');
:omar select t.ok((select count(*) from public.watches) = 1, 'the watched person can see the watch');
:nadia select t.ok((select count(*) from public.watches) = 0, 'others cannot see it');

:omar select public.report_location(51.5015, -0.1000, 10, 1, null, 0.8, false, now() - interval '45 minutes');
select t.ok((select place_id from public.member_states where user_id = t.id('omar')) is not null, 'small drift past the edge does not count as leaving');
select public.report_location(51.5100, -0.1000, 10, 9, 90, 0.1, false, now() - interval '40 minutes');
select t.ok((select count(*) from public.events where kind = 'leave') = 1, 'driving off logs one leave');
select t.ok((select count(*) from public.events where kind = 'battery_low') = 1, 'crossing 15% logs low battery once');
select public.report_location(51.5110, -0.1000, 10, 9, 90, 0.09, false, now() - interval '39 minutes');
select t.ok((select count(*) from public.events where kind = 'battery_low') = 1, 'and not again');
select public.report_location(1, 1, 10, 9, 90, 0.09, false, now() - interval '41 minutes');
select t.ok((select lat from public.member_states where user_id = t.id('omar')) = 51.5110, 'late, older report is ignored');
:zoe select t.ok((select count(*) from public.events where kind = 'watch_hit') = 1, 'the watcher is told');
select t.ok((select count(*) from public.watches) = 0, 'and the watch is used up');
:nadia select t.ok((select count(*) from public.events where kind = 'watch_hit') = 0, 'nobody else is told');

\echo '— Privacy controls'
:omar insert into t.ids(k, v) values ('friends', public.create_circle('Friends'));
select public.set_sharing(t.id('friends'), true, false);
select public.report_location(51.5123, -0.1234, 8, 9, 90, 0.5, false, now() - interval '30 minutes');
select t.ok((select lat from public.member_states where user_id = t.id('omar') and circle_id = t.id('home')) = 51.5123, 'family sees the exact spot');
select t.ok((select lat from public.member_states where user_id = t.id('omar') and circle_id = t.id('friends')) = 51.51, 'friends get the blurred spot from the same report');
select t.ok((select speed from public.member_states where user_id = t.id('omar') and circle_id = t.id('friends')) is null, 'and no speed');

select public.set_sharing(t.id('home'), false, true, now() + interval '1 hour');
:nadia select t.ok((select lat is null and battery is null and place_id is null from public.member_states where user_id = t.id('omar')), 'pausing wipes the shared position at once');
select t.ok((select count(*) from public.events where kind = 'paused') = 1, 'the circle is told about the pause');
:omar select pg_sleep(0.01); select public.report_location(51.52, -0.12, 8, 0, null, 0.5, false, now());
select t.ok((select lat from public.member_states where user_id = t.id('omar') and circle_id = t.id('home')) is null, 'reports while paused are dropped');

\echo '— SOS'
select public.start_sos(t.id('home'), 51.52, -0.12);
select public.start_sos(t.id('home'), 51.52, -0.12);
:nadia select t.ok((select count(*) from public.events where kind = 'sos') = 1, 'pressing SOS twice sends one alert');
select t.ok((select lat from public.member_states where user_id = t.id('omar')) = 51.52, 'SOS shares the exact spot even while paused');
:omar select t.fails($$select public.set_sharing(t.id('home'), false, true)$$, 'cannot pause during an SOS');
select public.end_sos(t.id('home'));
:nadia select t.ok((select lat is null from public.member_states where user_id = t.id('omar')), 'ending SOS returns to paused');
select t.ok((select lat is null from public.events where kind = 'sos'), 'and clears the spot from the alert');

\echo '— Expired pause'
reset role;
update public.circle_members set paused_until = now() - interval '1 minute' where user_id = t.id('omar') and circle_id = t.id('home');
update public.member_states set updated_at = now() - interval '5 minutes' where user_id = t.id('omar');
set role authenticated;
:omar select public.report_location(51.53, -0.12, 8, 0, null, 0.5, false, now());
select t.ok((select paused_at is null from public.circle_members where user_id = t.id('omar') and circle_id = t.id('home')), 'a timed pause ends by itself');
select t.ok((select count(*) from public.events where kind = 'resumed') = 1, 'and the circle is told');

\echo '— Check-ins and asking'
:nadia select public.ask_check_in(t.id('home'), t.id('omar'));
select t.fails($$select public.ask_check_in(t.id('home'), t.id('omar'))$$, 'asking again right away is refused');
select t.fails($$select public.ask_check_in(t.id('home'), t.id('out'))$$, 'cannot ask someone outside the circle');
:zoe select t.ok((select count(*) from public.events where kind = 'ask') = 0, 'a private ask stays between two people');
:omar select public.check_in(t.id('home'), 'I''m safe');
:zoe select t.ok((select status from public.member_states where user_id = t.id('omar')) = 'I''m safe', 'check-in reaches the circle');

\echo '— Buzz'
:nadia select public.send_buzz(t.id('home'), 'Dinner is ready');
select public.send_buzz(t.id('home'), 'Call me', t.id('omar'));
:omar select t.ok((select count(*) from public.events where kind = 'buzz') = 2, 'a circle buzz and a private buzz both arrive');
:zoe select t.ok((select count(*) from public.events where kind = 'buzz') = 1, 'others see only the circle buzz');
select t.fails($$select public.send_buzz(t.id('home'), '   ')$$, 'an empty buzz is refused');
select t.fails($$select public.send_buzz(t.id('home'), 'Hi', t.id('out'))$$, 'cannot buzz someone outside the circle');
select t.fails($$select public.send_buzz(t.id('friends'), 'Hi')$$, 'cannot buzz a circle you are not in');
select t.fails($q$do $x$ begin for i in 1..11 loop perform public.send_buzz(t.id('home'), 'spam'); end loop; end $x$$q$, 'buzzing nonstop is refused');

\echo '— Heading somewhere, drives and speed'
reset role;
update public.circles set speed_alert_kmh = 100 where id = t.id('home');
update public.member_states set updated_at = now() - interval '58 minutes', place_id = null, lat = 51.60, lng = -0.1 where user_id = t.id('omar');
delete from private.trips;
set role authenticated;
:omar select public.set_heading(t.id('home'), t.id('p_home'));
:nadia select t.ok((select heading_place_id from public.member_states where user_id = t.id('omar') and circle_id = t.id('home')) = t.id('p_home'), 'the circle sees where someone is heading');
select t.fails($$select public.set_heading(t.id('friends'), t.id('p_home'))$$, 'cannot head to another circle''s place');
:omar select public.report_location(51.60, -0.1, 10, 20, 180, 0.9, false, now() - interval '50 minutes');
select public.report_location(51.56, -0.1, 10, 31, 180, 0.9, false, now() - interval '47 minutes');
select public.report_location(51.53, -0.1, 10, 32, 180, 0.9, false, now() - interval '44 minutes');
select public.report_location(51.50, -0.1, 10, 0, 180, 0.9, false, now() - interval '41 minutes');
:nadia select t.ok((select count(*) = 1 and bool_and(distance_m between 11000 and 11300 and to_place = 'Home' and round(top_speed) = 32) from public.drives), 'arriving saves one drive with distance, top speed and place');
select t.ok((select count(*) from public.events where kind = 'speeding') = 1, 'going over the limit alerts once per drive');
select t.ok((select heading_place_id is null from public.member_states where user_id = t.id('omar') and circle_id = t.id('home')), 'arriving clears the heading');
:omar select public.report_location(51.55, -0.1, 10, 15, 0, 0.9, false, now() - interval '30 minutes');
select public.report_location(51.57, -0.1, 10, 15, 0, 0.9, false, now() - interval '28 minutes');
select public.report_location(51.57, -0.1, 10, 0, 0, 0.9, false, now() - interval '20 minutes');
select t.ok((select count(*) from public.drives where circle_id = t.id('home')) = 2, 'a drive also ends after five minutes standing still');
select t.ok((select count(*) from public.drives where circle_id = t.id('friends')) = 0, 'a circle with only a rough area gets no drives');
:out select t.ok((select count(*) from public.drives) = 0, 'outsiders see no drives');
select t.fails($$select * from private.trips$$, 'nobody can read a drive in progress');

\echo '— Checkpoints'
reset role;
update public.member_states set updated_at = now() - interval '40 minutes', place_id = null, lat = 51.60, lng = -0.1, accuracy = 10 where user_id = t.id('omar') and circle_id = t.id('home');
update public.member_states set updated_at = now() - interval '40 minutes' where user_id = t.id('omar') and circle_id = t.id('friends');
set role authenticated;
:omar insert into t.ids(k, v) values ('cp1', public.add_checkpoint(t.id('home'), 'Toll plaza', 51.59, -0.1));
insert into t.ids(k, v) values ('cp2', public.add_checkpoint(t.id('home'), 'Old bridge', 51.58, -0.1, true));
insert into t.ids(k, v) values ('cp3', public.add_checkpoint(t.id('home'), 'Far away', 51.585, -0.13));
insert into t.ids(k, v) values ('cp4', public.add_checkpoint(t.id('home'), 'Right here', 51.60, -0.1));
insert into t.ids(k, v) values ('cp5', public.add_checkpoint(t.id('friends'), 'Rough', 51.59, -0.1));
select public.report_location(51.5995, -0.1, 10, 5, 180, 0.9, false, now() - interval '39 minutes');
:nadia select t.ok((select count(*) from public.events where kind = 'passed') = 0, 'nothing is passed before you get there, or while you stand on it');
:omar select public.report_location(51.575, -0.1003, 10, 33, 180, 0.9, false, now() - interval '38 minutes');
:nadia select t.ok((select array_agg(note order by note) from public.events where kind = 'passed') = array['Old bridge', 'Toll plaza'], 'driving past between two reports counts, a point 2 km to the side does not');
select t.ok((select count(*) from public.checkpoints where circle_id = t.id('home')) = 4, 'the circle can see the checkpoints');
delete from public.checkpoints;
select t.ok((select count(*) from public.checkpoints where circle_id = t.id('home')) = 4, 'but not remove someone else''s');
select t.fails($$insert into public.checkpoints (circle_id, user_id, name, lat, lng) values (t.id('home'), t.id('omar'), 'Secret', 1, 1)$$, 'or set one for them');
:omar select public.report_location(51.565, -0.1003, 10, 33, 0, 0.9, false, now() - interval '37.5 minutes');
select public.report_location(51.595, -0.1003, 10, 33, 0, 0.9, false, now() - interval '37 minutes');
select t.ok((select count(*) from public.events where kind = 'passed' and note = 'Toll plaza') = 1, 'a one-time checkpoint tells the circle once');
select t.ok((select count(*) from public.events where kind = 'passed' and note = 'Old bridge') = 2, 'an every-time one tells them again on the way back');
select t.ok((select bool_and(armed) from public.checkpoints where circle_id = t.id('friends')), 'a circle with only a rough area is not told');
select t.fails($q$do $x$ begin for i in 1..20 loop perform public.add_checkpoint(t.id('home'), 'x', 1, 1); end loop; end $x$$q$, 'twenty is the most');
:out select t.ok((select count(*) from public.checkpoints) = 0, 'outsiders see none');
select t.fails($$select public.add_checkpoint(t.id('home'), 'Hi', 1, 1)$$, 'and cannot add any');

\echo '— Trips'
:omar select public.start_journey(t.id('home'), t.id('p_home'), 5000, now() + interval '1 hour');
select public.start_journey(t.id('home'), t.id('p_home'), 5000, now() + interval '2 hours');
:nadia select t.ok((select count(*) from public.events where kind = 'heading') = 2, 'changing a running trip does not announce it twice');
select t.ok((select due_at > now() + interval '90 minutes' from public.journeys), 'and the circle sees when to expect them');
:omar select t.fails($$select public.start_journey(t.id('friends'))$$, 'a trip needs your exact location');
select t.fails($$select public.start_journey(t.id('home'), t.id('p_home'), null, now() - interval '1 minute')$$, 'and a time in the future');
select public.report_location(51.56, -0.1, 10, 30, 180, 0.9, false, now() - interval '30 minutes');
select t.ok((select count(*) from public.events where kind = 'nearly') = 0, 'not nearly there at 6.7 km');
select public.report_location(51.54, -0.1, 10, 30, 180, 0.9, false, now() - interval '28 minutes');
select public.report_location(51.53, -0.1, 10, 30, 180, 0.9, false, now() - interval '27 minutes');
:nadia select t.ok((select count(*) = 1 and max(note)::int between 4400 and 4500 from public.events where kind = 'nearly'), 'nearly there is sent once, with the distance');
reset role;
select private.check_journeys();
select t.ok((select count(*) from public.events where kind in ('late', 'quiet', 'stopped')) = 0, 'a trip that has just begun raises no alarm');
update public.journeys set started_at = now() - interval '2 hours', due_at = now() - interval '1 minute';
select private.check_journeys(); select private.check_journeys();
select t.ok((select count(*) from public.events where kind = 'late') = 1, 'being late is told once');
select t.ok((select count(*) from public.events where kind = 'quiet') = 1, 'a phone that has gone quiet is noticed without its help');
set role authenticated;
:omar select public.report_location(51.53, -0.1, 10, 0, 180, 0.9, false, now() - interval '1 minute');
reset role;
update public.journeys set trouble_sent_at = null, moved_at = now() - interval '16 minutes';
select private.check_journeys();
select t.ok((select count(*) from public.events where kind = 'stopped') = 1, 'so is standing still for a quarter of an hour');
set role authenticated;
:omar select public.check_in(t.id('home'), 'Fuel stop');
reset role;
select private.check_journeys();
select t.ok((select count(*) from public.events where kind = 'stopped') = 1 and (select moved_at > now() - interval '1 minute' from public.journeys), 'checking in starts that clock again');
set role authenticated;
:omar select public.report_location(51.50, -0.1, 10, 0, 180, 0.9, false, now());
select t.ok((select count(*) from public.journeys) = 0 and (select heading_place_id is null from public.member_states where user_id = t.id('omar') and circle_id = t.id('home')), 'arriving ends the trip');
select t.ok((select array_agg(name order by name) from public.checkpoints where circle_id = t.id('home')) = array['Far away', 'Old bridge', 'Right here'], 'and clears the checkpoints that are done');
:nadia insert into public.places (circle_id, name, lat, lng, created_by) values (t.id('home'), 'Gran', 52, 0, t.id('nadia'));
:omar select public.start_journey(t.id('home'), (select id from public.places where name = 'Gran'));
select public.set_sharing(t.id('home'), false, true); 
select t.ok((select count(*) from public.journeys) = 0, 'pausing ends a trip, so nobody worries about the silence');
select public.set_sharing(t.id('home'), false, false);
select t.fails($$select private.check_journeys()$$, 'the app cannot run the trip clock');

\echo '— Planned trips'
:omar insert into t.ids(k, v) values ('plan', public.save_plan(t.id('home'), null, ' Istanbul ', current_date + 3, current_date + 9, array[t.id('omar'), t.id('out')]));
select t.ok((select title from public.plans) = 'Istanbul', 'a member can plan a trip');
select t.ok((select array_agg(user_id) from public.plan_people) = array[t.id('omar')], 'someone outside the circle cannot be put on it');
insert into t.ids(k, v) values ('flight', public.save_plan_item(t.id('plan'), null, 'flight', 'TK 709', 'Karachi', 'Istanbul', now() + interval '3 days', 'Asia/Karachi', now() + interval '3 days 6 hours', 'Europe/Istanbul', ' '));
select t.ok((select note is null and starts_tz = 'Asia/Karachi' from public.plan_items), 'a flight keeps the time zone at each end');
select t.fails($$select public.save_plan_item(t.id('plan'), null, 'stay', 'Hotel', null, null, now(), 'UTC', now() - interval '1 day', 'UTC', null)$$, 'plans cannot end before they start');
select t.fails($$select public.save_plan(t.id('home'), null, 'Backwards', current_date, current_date - 1, null)$$, 'and neither can trips');
:zoe select t.ok((select count(*) from public.plan_items) = 1, 'the circle sees the plans');
select t.ok((select count(*) from public.events where kind = 'planned' and note = 'Istanbul') = 1, 'and hears about the trip');
select t.fails($$select public.save_plan(t.id('home'), t.id('plan'), 'Mine now', current_date, current_date, null)$$, 'someone not on the trip cannot change it');
select t.fails($$select public.save_plan_item(t.id('plan'), t.id('flight'), 'flight', 'X', null, null, now(), 'UTC', null, null, null)$$, 'or its plans');
delete from public.plans; delete from public.plan_items;
:nadia select t.ok((select count(*) from public.plan_items) = 1, 'or delete them');
select public.save_plan(t.id('home'), t.id('plan'), 'Istanbul', current_date + 3, current_date + 9, array[t.id('omar'), t.id('zoe')]);
:zoe select public.save_plan_item(t.id('plan'), t.id('flight'), 'flight', 'TK 710', 'Karachi', 'Istanbul', now() + interval '3 days', 'Asia/Karachi', null, null, 'Seat 12A');
select t.ok((select title from public.plan_items) = 'TK 710', 'once added to the trip, they can');
:out select t.ok((select count(*) from public.plans) + (select count(*) from public.plan_items) + (select count(*) from public.plan_people) = 0, 'an outsider sees no trips');
select t.fails($$select public.save_plan(t.id('home'), null, 'Hi', current_date, current_date, null)$$, 'and cannot add one');
select t.fails($$insert into public.plans (circle_id, title, starts_on, ends_on) values (t.id('home'), 'x', current_date, current_date)$$, 'nobody writes trips directly');

\echo '— Meeting up'
:nadia select public.set_sharing(t.id('home'), false, false);
insert into t.ids(k, v) values ('meet', public.create_meetup(t.id('home'), 'Clock tower', 51.6000, -0.2000, now() + interval '1 hour'));
:zoe select t.ok((select count(*) from public.events where kind = 'meet' and place_name = 'Clock tower' and note::timestamptz > now()) = 1, 'the circle hears where and when to meet');
select public.answer_meetup(t.id('meet'), true);
select public.set_sharing(t.id('home'), false, false);
select public.report_location(51.6100, -0.2000, 10, 1, null, 0.5, false, now() - interval '20 seconds');
select t.ok((select arrived_at is null from public.meetup_people where user_id = t.id('zoe')), 'a kilometre away is not there yet');
select public.report_location(51.6005, -0.2000, 10, 1, null, 0.5, false, now() - interval '10 seconds');
select t.ok((select arrived_at is not null from public.meetup_people where user_id = t.id('zoe')), 'getting close counts as there');
select public.report_location(51.6004, -0.2000, 10, 1, null, 0.5, false, now() - interval '5 seconds');
select t.ok((select count(*) from public.events where kind = 'meet_there') = 1, 'and is told once');
delete from public.meetups;
select t.ok((select count(*) from public.meetups) = 1, 'a member cannot cancel someone else''s meeting point');
:out select t.fails($$select public.answer_meetup(t.id('meet'), true)$$, 'an outsider cannot answer');
select t.fails($$select public.create_meetup(t.id('home'), 'x', 0, 0, now())$$, 'or set one');
:nadia delete from public.meetups;
select t.ok((select count(*) from public.meetup_people) = 0, 'its owner can cancel it');

\echo '— Daily check-in'
select public.set_daily_check(t.id('home'), '00:00', 'Asia/Karachi');
select t.fails($$select public.set_daily_check(t.id('home'), '21:00', 'Mars/Olympus')$$, 'an unknown time zone is refused');
select t.fails($$insert into public.daily_checks (circle_id, user_id, by_time, tz) values (t.id('home'), t.id('omar'), '09:00', 'UTC')$$, 'nobody sets one for someone else');
reset role;
select private.check_daily();
select t.ok((select count(*) from public.events where kind = 'missed') = 0, 'setting it after today''s time starts tomorrow');
update public.daily_checks set since = now() - interval '3 days', last_done_on = null;
delete from public.events where kind = 'check_in' and actor_id = t.id('nadia');
select private.check_daily(); select private.check_daily();
select t.ok((select count(*) from public.events where kind = 'missed' and actor_id = t.id('nadia') and note = '00:00') = 1, 'a missed check-in is told once');
update public.daily_checks set last_done_on = null;
set role authenticated;
:nadia select public.check_in(t.id('home'), 'All good');
reset role;
select private.check_daily();
select t.ok((select count(*) from public.events where kind = 'missed') = 1, 'checking in that day keeps it quiet');
set role authenticated;
:zoe delete from public.daily_checks;
select t.ok((select count(*) from public.daily_checks) = 1, 'the circle can see it but not switch it off');
:nadia delete from public.daily_checks;
select t.ok((select count(*) from public.daily_checks) = 0, 'its owner can');
select t.fails($$select private.check_daily()$$, 'the app cannot run the daily clock');

\echo '— Emergency card'
insert into public.emergency_cards (user_id, blood, medicines) values (t.id('nadia'), 'O+', 'Penicillin allergy');
select t.fails($$insert into public.emergency_cards (user_id, blood) values (t.id('zoe'), 'A')$$, 'cannot write someone else''s card');
:zoe select t.ok((select count(*) from public.emergency_cards) = 0, 'the circle cannot read a card on a normal day');
:nadia select public.start_sos(t.id('home'), 51.5, -0.1);
:zoe select t.ok((select blood from public.emergency_cards) = 'O+', 'it can while their SOS is on');
:out select t.ok((select count(*) from public.emergency_cards) = 0, 'an outsider still cannot');
:nadia select public.end_sos(t.id('home'));
:zoe select t.ok((select count(*) from public.emergency_cards) = 0, 'and it closes again when the SOS ends');
update public.emergency_cards set blood = 'X';

\echo '— New cities'
:zoe select public.announce_city('Istanbul', 'Turkey'); select public.announce_city('Istanbul', 'Turkey'); select public.announce_city('Ankara', 'Turkey');
select t.ok((select count(*) from public.events where kind = 'city' and note = 'Istanbul, Turkey') = 1, 'reaching a city is told once, and not too often');
select public.set_sharing(t.id('home'), false, true);
reset role;
update public.events set created_at = now() - interval '1 hour' where kind = 'city';
set role authenticated;
:zoe select public.announce_city('Ankara', 'Turkey');
select t.ok((select count(*) from public.events where kind = 'city') = 1, 'a paused circle is not told');
select public.set_sharing(t.id('home'), false, false);

\echo '— Roles and leaving'
:zoe select t.fails($$select public.remove_member(t.id('home'), t.id('omar'))$$, 'member cannot remove people');
select t.fails($$select public.set_role(t.id('home'), t.id('zoe'), 'owner')$$, 'member cannot promote themselves');
update public.places set name = 'Hacked';
select t.ok((select count(*) from public.places where name = 'Hacked') = 0, 'member cannot edit someone else''s place');
:nadia select public.set_role(t.id('home'), t.id('zoe'), 'admin');
:zoe select t.fails($$select public.remove_member(t.id('home'), t.id('nadia'))$$, 'admin cannot remove the owner');
select public.remove_member(t.id('home'), t.id('omar'));
:omar select t.ok((select count(*) from public.member_states where circle_id = t.id('home')) = 0, 'a removed person sees nothing more');
select t.ok((select count(*) from public.events where circle_id = t.id('home')) = 0, 'not even past activity');
select t.ok((select count(*) from public.plans where circle_id = t.id('home')) = 0, 'or planned trips');
:zoe select t.ok((select count(*) from public.member_states where user_id = t.id('omar')) = 0, 'and their position is gone');
:nadia select public.leave_circle(t.id('home'));
:zoe select t.ok((select role from public.circle_members where user_id = t.id('zoe')) = 'owner', 'ownership passes on when the owner leaves');

\echo '— Accounts'
:omar select public.register_push_token('ExponentPushToken[x]', 'ios');
:zoe select public.register_push_token('ExponentPushToken[x]', 'ios');
:omar select t.ok((select count(*) from public.push_tokens) = 0, 'a shared phone notifies only its current user');
select public.delete_account();
reset role;
select t.ok(not exists (select 1 from auth.users where id = t.id('omar')), 'deleting the account removes the user');
select t.ok(not exists (select 1 from public.circles where id = t.id('friends')), 'and a circle only they were in');
select t.ok(not exists (select 1 from public.events where actor_id = t.id('omar')), 'and their activity');

\echo '— Sign-up safety'
insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ('00000000-0000-0000-0000-00000000000e', 'e@x', 'hash', '{"email_unverified": true}');
insert into t.ids(k, v) values ('eve', '00000000-0000-0000-0000-00000000000e');
insert into auth.sessions (user_id) values (t.id('eve'));
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
insert into public.profiles (id, name) values (t.id('eve'), 'Eve');
insert into t.ids(k, v) values ('eves', public.create_circle('Eve', '🎉'));
select public.report_location(51.5, -0.1, 10);
select t.fails($$select public.allow_signup('1.1.1.1')$$, 'the app cannot call server-only functions');
select t.fails($$select * from public.claim_push(gen_random_uuid())$$, 'or claim notifications');
reset role;
insert into auth.identities values ('google', t.id('eve'));
select t.ok((select encrypted_password = '' from auth.users where id = t.id('eve')), 'when Google proves who owns an address, the old password stops working');
select t.ok((select count(*) from auth.sessions where user_id = t.id('eve')) = 0, 'old sessions end');
select t.ok((select paused_at is not null from public.circle_members where user_id = t.id('eve')) and (select lat is null from public.member_states where user_id = t.id('eve')), 'and sharing waits for the owner');
select t.ok((select bool_and(public.allow_signup('9.9.9.9')) from generate_series(1, 10)), 'ten sign-ups an hour from one address are fine');
select t.ok(not public.allow_signup('9.9.9.9'), 'the eleventh is refused');
insert into public.push_tokens (token, user_id, platform) values ('tok', t.id('eve'), 'android');
insert into private.settings (push_url) values ('http://nowhere');
insert into public.events (circle_id, kind, actor_id, actor_name) values (t.id('eves'), 'sos', t.id('eve'), 'Eve');
select t.ok((select count(*) from public.events where kind = 'sos' and actor_id = t.id('eve')) = 1, 'a broken push sender never blocks an SOS');
select t.ok((select count(*) from public.claim_push((select id from public.events where actor_id = t.id('eve') and kind = 'sos'))) = 1, 'an event is claimed for push once');
select t.ok((select count(*) from public.claim_push((select id from public.events where actor_id = t.id('eve') and kind = 'sos'))) = 0, 'and only once');

\echo '— Signed out'
set role anon;
reset request.jwt.claim.sub;
select t.fails($$select * from public.member_states$$, 'signed-out visitor cannot read positions');
select t.fails($$select public.preview_invite('AAAAAAAA')$$, 'signed-out visitor cannot probe codes');
reset role;

\o
\echo 'All access rules hold.'
