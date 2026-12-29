-- Porchlight database.
--
-- Three rules shape this file:
--   1. The server keeps only the latest position of each person. No route is stored. Drives are
--      saved as a summary: when, how far, how fast, and which saved places they joined up.
--   2. Each circle gets its own copy of a position, already blurred or blanked to
--      match what that person chose for that circle. The app can't leak what the
--      database never hands out.
--   3. Clients never write positions, memberships or events directly. They call the
--      functions below, which check who is asking.

create schema if not exists private;
revoke all on schema private from public;

-- ───────────────────────────── Tables ─────────────────────────────

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  phone       text check (phone is null or char_length(phone) between 3 and 24),
  color       text not null default 'spruce' check (char_length(color) <= 20),
  sign        text check (char_length(sign) between 1 and 12),  -- an emoji hung on the door
  created_at  timestamptz not null default now()
);

create table public.circles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  emoji       text not null default '🏡' check (char_length(emoji) between 1 and 12),
  speed_alert_kmh  integer check (speed_alert_kmh between 30 and 250),  -- null = off
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.circle_members (
  circle_id     uuid not null references public.circles (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  role          text not null default 'member' check (role in ('owner', 'admin', 'member')),
  approximate   boolean not null default false,
  paused_at     timestamptz,
  paused_until  timestamptz,
  joined_at     timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);
create unique index one_owner_per_circle on public.circle_members (circle_id) where role = 'owner';

create table public.places (
  id             uuid primary key default gen_random_uuid(),
  circle_id      uuid not null references public.circles (id) on delete cascade,
  name           text not null check (char_length(btrim(name)) between 1 and 40),
  icon           text not null default 'pin' check (char_length(icon) <= 20),
  lat            double precision not null check (lat between -90 and 90),
  lng            double precision not null check (lng between -180 and 180),
  radius_m       integer not null default 150 check (radius_m between 100 and 2000),
  notify_arrive  boolean not null default true,
  notify_leave   boolean not null default true,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index places_circle_idx on public.places (circle_id);

create table public.member_states (
  circle_id    uuid not null,
  user_id      uuid not null,
  lat          double precision check (lat between -90 and 90),
  lng          double precision check (lng between -180 and 180),
  accuracy     real,
  speed        real,              -- metres per second
  heading      real,
  battery      real,              -- 0 to 1
  charging     boolean,
  place_id     uuid references public.places (id) on delete set null,
  place_since  timestamptz,
  status       text check (status is null or char_length(status) <= 80),
  status_at    timestamptz,
  heading_place_id  uuid references public.places (id) on delete set null,
  heading_since     timestamptz,
  sos_since    timestamptz,
  updated_at   timestamptz,
  primary key (circle_id, user_id),
  foreign key (circle_id, user_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);
create index member_states_place_idx on public.member_states (place_id);
create index member_states_heading_idx on public.member_states (heading_place_id);

create table public.drives (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null,
  user_id     uuid not null,
  started_at  timestamptz not null,
  ended_at    timestamptz not null,
  distance_m  integer not null,
  top_speed   real not null,       -- metres per second
  from_place  text,
  to_place    text,
  foreign key (circle_id, user_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);
create index drives_circle_time_idx on public.drives (circle_id, started_at desc);
create index drives_member_idx on public.drives (circle_id, user_id);

-- A drive that is still going on. Never shown to anyone.
create table private.trips (
  circle_id       uuid not null,
  user_id         uuid not null,
  started_at      timestamptz not null,
  last_moving_at  timestamptz not null,
  distance_m      double precision not null default 0,
  top_speed       real not null default 0,
  from_place      text,
  alerted         boolean not null default false,
  primary key (circle_id, user_id),
  foreign key (circle_id, user_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);

create table public.invites (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles (id) on delete cascade,
  code        text not null unique,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  max_uses    integer not null default 10 check (max_uses between 1 and 50),
  uses        integer not null default 0,
  revoked_at  timestamptz
);
create index invites_circle_idx on public.invites (circle_id);

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete cascade,
  actor_name  text not null,
  target_id   uuid references public.profiles (id) on delete cascade,  -- set = private to that person
  kind        text not null check (kind in (
                'joined', 'left', 'removed', 'arrive', 'leave', 'check_in', 'ask',
                'watch_hit', 'paused', 'resumed', 'battery_low', 'sos', 'sos_end',
                'buzz', 'heading', 'speeding')),
  place_id    uuid references public.places (id) on delete set null,
  place_name  text,
  note        text,
  lat         double precision,
  lng         double precision,
  created_at  timestamptz not null default now(),
  pushed_at   timestamptz
);
create index events_circle_time_idx on public.events (circle_id, created_at desc);
create index events_actor_idx on public.events (actor_id);
create index events_target_idx on public.events (target_id);

-- "Tell me when Omar arrives." Both people can see the request, and either can cancel it.
create table public.watches (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null,
  watcher_id  uuid not null,
  target_id   uuid not null check (target_id <> watcher_id),
  kind        text not null check (kind in ('arrive', 'leave')),
  created_at  timestamptz not null default now(),
  unique (circle_id, watcher_id, target_id, kind),
  foreign key (circle_id, watcher_id)
    references public.circle_members (circle_id, user_id) on delete cascade,
  foreign key (circle_id, target_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);
create index watches_target_idx on public.watches (target_id, circle_id);

create table public.push_tokens (
  token       text primary key check (char_length(token) <= 200),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  platform    text not null check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

-- ───────────────────────────── Helpers (not callable from the app) ─────────────────────────────

create function private.my_role(p_circle uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.circle_members
  where circle_id = p_circle and user_id = (select auth.uid());
$$;

create function private.shares_circle_with_me(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.circle_members mine
    join public.circle_members theirs using (circle_id)
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user
  );
$$;

create function private.distance_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8) returns float8
language sql immutable set search_path = '' as $$
  select 6371000 * 2 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )));
$$;

-- Snap to the middle of a grid cell about 2 km across.
create function private.blur(p float8) returns float8
language sql immutable set search_path = '' as $$
  select round((floor(p / 0.02) * 0.02 + 0.01)::numeric, 4)::float8;
$$;

create function private.is_paused(p_at timestamptz, p_until timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select p_at is not null and (p_until is null or p_until > now());
$$;

create function private.require_role(p_circle uuid, variadic p_roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_role text := private.my_role(p_circle);
begin
  if v_role is null then
    raise exception 'You are not in this circle' using errcode = '42501';
  end if;
  if not v_role = any (p_roles) then
    raise exception 'Only a circle admin can do that' using errcode = '42501';
  end if;
end $$;

create function private.log_event(
  p_circle uuid, p_kind text, p_actor uuid, p_target uuid default null,
  p_place uuid default null, p_note text default null,
  p_lat float8 default null, p_lng float8 default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.events (circle_id, kind, actor_id, actor_name, target_id, place_id, place_name, note, lat, lng)
  values (
    p_circle, p_kind, p_actor,
    (select name from public.profiles where id = p_actor),
    p_target, p_place,
    (select name from public.places where id = p_place),
    nullif(btrim(p_note), ''), p_lat, p_lng
  );
  -- Activity is kept for 30 days.
  delete from public.events
  where circle_id = p_circle and created_at < now() - interval '30 days';
end $$;

-- Ends a drive and saves its summary, unless it was too short to count.
create function private.finish_trip(p_circle uuid, p_user uuid, p_to_place text) returns void
language plpgsql security definer set search_path = '' as $$
declare t private.trips;
begin
  delete from private.trips where circle_id = p_circle and user_id = p_user returning * into t;
  if t.circle_id is not null and t.distance_m >= 500 then
    insert into public.drives (circle_id, user_id, started_at, ended_at, distance_m, top_speed, from_place, to_place)
    values (p_circle, p_user, t.started_at, t.last_moving_at, round(t.distance_m), t.top_speed, t.from_place, p_to_place);
    delete from public.drives where circle_id = p_circle and started_at < now() - interval '30 days';
  end if;
end $$;

-- Clears everything a circle can see about where someone is.
create function private.blank_state(p_circle uuid, p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.member_states set
    lat = null, lng = null, accuracy = null, speed = null, heading = null, battery = null, charging = null,
    place_id = null, place_since = null, heading_place_id = null, heading_since = null, updated_at = now()
  where circle_id = p_circle and user_id = p_user;
  delete from private.trips where circle_id = p_circle and user_id = p_user;
$$;

-- Swaps the exact spot for a rough one.
create function private.blur_state(p_circle uuid, p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.member_states set
    lat = private.blur(lat), lng = private.blur(lng), accuracy = 1500, speed = null, heading = null,
    place_id = null, place_since = null, heading_place_id = null, heading_since = null
  where circle_id = p_circle and user_id = p_user and lat is not null;
  delete from private.trips where circle_id = p_circle and user_id = p_user;
$$;

create function private.fire_watches(p_circle uuid, p_target uuid, p_kind text, p_place uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare w record;
begin
  for w in
    delete from public.watches
    where circle_id = p_circle and target_id = p_target and kind = p_kind
    returning watcher_id
  loop
    perform private.log_event(p_circle, 'watch_hit', p_target, w.watcher_id, p_place, p_kind);
  end loop;
end $$;

create function private.new_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  raw text := replace(gen_random_uuid()::text, '-', '');
  hex text := substr(raw, 1, 12) || substr(raw, 21, 12);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, 1 + (('x' || substr(hex, i * 3 + 1, 3))::bit(12)::int % 31), 1);
  end loop;
  return code;
end $$;

-- Removes one person and hands the circle on if they owned it.
create function private.drop_member(p_circle uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role text; v_heir uuid;
begin
  delete from public.circle_members
  where circle_id = p_circle and user_id = p_user
  returning role into v_role;

  -- What they shared goes with them.
  update public.events set lat = null, lng = null
  where circle_id = p_circle and actor_id = p_user and lat is not null;
  update public.invites set revoked_at = now()
  where circle_id = p_circle and created_by = p_user and revoked_at is null;

  if v_role = 'owner' then
    select user_id into v_heir from public.circle_members
    where circle_id = p_circle
    order by (role = 'admin') desc, joined_at limit 1;
    if v_heir is null then
      delete from public.circles where id = p_circle;
    else
      update public.circle_members set role = 'owner'
      where circle_id = p_circle and user_id = v_heir;
    end if;
  end if;
end $$;

-- ───────────────────────────── Functions the app calls ─────────────────────────────

create function public.create_circle(p_name text, p_emoji text default '🏡') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if (select count(*) from public.circle_members where user_id = v_uid) >= 20 then
    raise exception 'You can be in up to 20 circles';
  end if;
  insert into public.circles (name, emoji, created_by) values (btrim(p_name), p_emoji, v_uid) returning id into v_id;
  insert into public.circle_members (circle_id, user_id, role) values (v_id, v_uid, 'owner');
  insert into public.member_states (circle_id, user_id) values (v_id, v_uid);
  return v_id;
end $$;

create function public.create_invite(p_circle uuid, p_hours integer default 72, p_max_uses integer default 10)
returns public.invites
language plpgsql security definer set search_path = '' as $$
declare v_row public.invites;
begin
  perform private.require_role(p_circle, 'owner', 'admin');
  insert into public.invites (circle_id, code, created_by, expires_at, max_uses)
  values (p_circle, private.new_code(), auth.uid(),
          now() + make_interval(hours => least(greatest(p_hours, 1), 720)), p_max_uses)
  returning * into v_row;
  return v_row;
end $$;

create function public.revoke_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_circle uuid;
begin
  select circle_id into v_circle from public.invites where id = p_invite;
  perform private.require_role(v_circle, 'owner', 'admin');
  update public.invites set revoked_at = now() where id = p_invite and revoked_at is null;
end $$;

-- Lets someone see who is in a circle before they agree to share with it.
create function public.preview_invite(p_code text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare v_inv public.invites;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_inv from public.invites
  where code = upper(btrim(p_code)) and revoked_at is null and expires_at > now() and uses < max_uses;
  if not found then return null; end if;
  return json_build_object(
    'circleId', v_inv.circle_id,
    'circleName', (select name from public.circles where id = v_inv.circle_id),
    'circleEmoji', (select emoji from public.circles where id = v_inv.circle_id),
    'invitedBy', (select name from public.profiles where id = v_inv.created_by),
    'members', (select json_agg(json_build_object('name', p.name, 'color', p.color, 'sign', p.sign) order by m.joined_at)
                from public.circle_members m join public.profiles p on p.id = m.user_id
                where m.circle_id = v_inv.circle_id),
    'alreadyIn', exists (select 1 from public.circle_members
                         where circle_id = v_inv.circle_id and user_id = auth.uid())
  );
end $$;

create function public.join_circle(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_inv public.invites;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_inv from public.invites
  where code = upper(btrim(p_code)) and revoked_at is null and expires_at > now() and uses < max_uses
  for update;
  if not found then
    raise exception 'That code has expired or was already used. Ask for a new one.';
  end if;
  if exists (select 1 from public.circle_members where circle_id = v_inv.circle_id and user_id = v_uid) then
    return v_inv.circle_id;
  end if;
  if (select count(*) from public.circle_members where circle_id = v_inv.circle_id) >= 30 then
    raise exception 'This circle is full';
  end if;
  insert into public.circle_members (circle_id, user_id) values (v_inv.circle_id, v_uid);
  insert into public.member_states (circle_id, user_id) values (v_inv.circle_id, v_uid);
  update public.invites set uses = uses + 1 where id = v_inv.id;
  perform private.log_event(v_inv.circle_id, 'joined', v_uid);
  return v_inv.circle_id;
end $$;

create function public.leave_circle(p_circle uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  perform private.log_event(p_circle, 'left', auth.uid());
  perform private.drop_member(p_circle, auth.uid());
end $$;

create function public.remove_member(p_circle uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_theirs text;
begin
  perform private.require_role(p_circle, 'owner', 'admin');
  select role into v_theirs from public.circle_members where circle_id = p_circle and user_id = p_user;
  if v_theirs is null then raise exception 'They are not in this circle'; end if;
  if p_user = auth.uid() then raise exception 'Use leave to remove yourself'; end if;
  if v_theirs = 'owner' or (v_theirs = 'admin' and private.my_role(p_circle) <> 'owner') then
    raise exception 'Only the owner can remove an admin' using errcode = '42501';
  end if;
  perform private.log_event(p_circle, 'removed', auth.uid(), null, null,
    (select name from public.profiles where id = p_user));
  perform private.drop_member(p_circle, p_user);
end $$;

create function public.set_role(p_circle uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner');
  if p_user = auth.uid() then raise exception 'Pick someone else to change'; end if;
  if p_role not in ('owner', 'admin', 'member') then raise exception 'Unknown role'; end if;
  if not exists (select 1 from public.circle_members where circle_id = p_circle and user_id = p_user) then
    raise exception 'They are not in this circle';
  end if;
  if p_role = 'owner' then
    update public.circle_members set role = 'admin' where circle_id = p_circle and user_id = auth.uid();
  end if;
  update public.circle_members set role = p_role where circle_id = p_circle and user_id = p_user;
end $$;

create function public.set_sharing(
  p_circle uuid, p_approximate boolean, p_paused boolean, p_until timestamptz default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_was_paused boolean; v_sos timestamptz;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  select paused_at is not null into v_was_paused from public.circle_members
  where circle_id = p_circle and user_id = v_uid for update;
  select sos_since into v_sos from public.member_states where circle_id = p_circle and user_id = v_uid;
  if p_paused and v_sos is not null then
    raise exception 'End your SOS before you pause sharing';
  end if;

  update public.circle_members set
    approximate  = p_approximate,
    paused_at    = case when p_paused then coalesce(paused_at, now()) end,
    paused_until = case when p_paused then p_until end
  where circle_id = p_circle and user_id = v_uid;

  if p_paused then
    perform private.blank_state(p_circle, v_uid);
  elsif p_approximate and v_sos is null then
    perform private.blur_state(p_circle, v_uid);
  end if;

  -- The circle is told, so a missing light is never a mystery.
  if p_paused and not v_was_paused then
    perform private.log_event(p_circle, 'paused', v_uid);
  elsif v_was_paused and not p_paused then
    perform private.log_event(p_circle, 'resumed', v_uid);
  end if;
end $$;

-- One phone report, copied into each of the person's circles at the precision they chose there.
create function public.report_location(
  p_lat float8, p_lng float8, p_accuracy real default null, p_speed real default null,
  p_heading real default null, p_battery real default null, p_charging boolean default null,
  p_at timestamptz default now()
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_at  timestamptz := least(coalesce(p_at, now()), now());
  m record;
  v_blur boolean;
  v_place uuid;
  v_speed real := case when coalesce(p_accuracy, 0) <= 100 then greatest(p_speed, 0) end;
  v_step float8;
  t private.trips;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Bad coordinates';
  end if;
  if v_at < now() - interval '1 hour' then return; end if;  -- too old to be worth showing

  for m in
    select s.*, cm.approximate, cm.paused_at, cm.paused_until, c.speed_alert_kmh
    from public.member_states s
    join public.circle_members cm on cm.circle_id = s.circle_id and cm.user_id = s.user_id
    join public.circles c on c.id = s.circle_id
    where s.user_id = v_uid
    order by s.circle_id
    for update of s
  loop
    if m.updated_at is not null and v_at <= m.updated_at then continue; end if;

    if m.sos_since is null and private.is_paused(m.paused_at, m.paused_until) then continue; end if;

    if m.paused_at is not null and not private.is_paused(m.paused_at, m.paused_until) then
      update public.circle_members set paused_at = null, paused_until = null
      where circle_id = m.circle_id and user_id = v_uid;
      perform private.log_event(m.circle_id, 'resumed', v_uid);
    end if;

    v_blur := m.approximate and m.sos_since is null;
    v_place := null;

    if not v_blur then
      if m.place_id is not null and (
        coalesce(p_accuracy, 0) > 250 or exists (
          -- A wider exit ring stops GPS drift from logging false exits.
          select 1 from public.places p
          where p.id = m.place_id
            and private.distance_m(p_lat, p_lng, p.lat, p.lng) <= p.radius_m * 1.2 + 30))
      then
        v_place := m.place_id;
      elsif coalesce(p_accuracy, 0) <= 250 then
        select p.id into v_place from public.places p
        where p.circle_id = m.circle_id
          and private.distance_m(p_lat, p_lng, p.lat, p.lng) <= p.radius_m
        order by private.distance_m(p_lat, p_lng, p.lat, p.lng)
        limit 1;
      end if;

      -- Only a real move counts. The first report after joining or resuming is silent.
      if m.lat is not null and v_place is distinct from m.place_id then
        if m.place_id is not null then
          perform private.log_event(m.circle_id, 'leave', v_uid, null, m.place_id);
          perform private.fire_watches(m.circle_id, v_uid, 'leave', m.place_id);
        end if;
        if v_place is not null then
          perform private.log_event(m.circle_id, 'arrive', v_uid, null, v_place);
          perform private.fire_watches(m.circle_id, v_uid, 'arrive', v_place);
        end if;
      end if;

      -- Drives. One starts at about 25 km/h, and ends on arrival or after 5 minutes without moving.
      select * into t from private.trips where circle_id = m.circle_id and user_id = v_uid;
      if t.circle_id is not null then
        if v_at - t.last_moving_at > interval '5 minutes' then
          perform private.finish_trip(m.circle_id, v_uid, (select name from public.places where id = m.place_id));
          t := null;
        else
          v_step := case when m.lat is null then 0 else private.distance_m(m.lat, m.lng, p_lat, p_lng) end;
          update private.trips set
            distance_m = distance_m + v_step,
            top_speed = greatest(top_speed, coalesce(v_speed, 0)),
            last_moving_at = case when v_speed >= 2.5 or v_step > 100 then v_at else last_moving_at end
          where circle_id = m.circle_id and user_id = v_uid;
          if v_place is not null and coalesce(v_speed, 0) < 2.5 then
            perform private.finish_trip(m.circle_id, v_uid, (select name from public.places where id = v_place));
          end if;
        end if;
      end if;
      if t.circle_id is null and v_speed >= 7 then
        insert into private.trips (circle_id, user_id, started_at, last_moving_at, top_speed, from_place)
        values (m.circle_id, v_uid, v_at, v_at, v_speed, (select name from public.places where id = m.place_id))
        returning * into t;
      end if;
      if t.circle_id is not null and not t.alerted and m.speed_alert_kmh is not null
         and v_speed * 3.6 > m.speed_alert_kmh then
        update private.trips set alerted = true where circle_id = m.circle_id and user_id = v_uid;
        perform private.log_event(m.circle_id, 'speeding', v_uid, null, null, round(v_speed * 3.6)::text);
      end if;
    end if;

    if p_battery < 0.15 and not coalesce(p_charging, false) and m.battery >= 0.15 then
      perform private.log_event(m.circle_id, 'battery_low', v_uid);
    end if;

    update public.member_states set
      lat         = case when v_blur then private.blur(p_lat) else p_lat end,
      lng         = case when v_blur then private.blur(p_lng) else p_lng end,
      accuracy    = case when v_blur then 1500 else p_accuracy end,
      speed       = case when v_blur then null else greatest(p_speed, 0) end,
      heading     = case when v_blur then null else p_heading end,
      battery     = p_battery,
      charging    = p_charging,
      place_id    = v_place,
      place_since = case when v_place is null then null
                         when v_place = m.place_id then m.place_since
                         else v_at end,
      heading_place_id = case when v_blur or v_place = m.heading_place_id then null else m.heading_place_id end,
      heading_since    = case when v_blur or v_place = m.heading_place_id then null else m.heading_since end,
      updated_at  = v_at
    where circle_id = m.circle_id and user_id = v_uid;
  end loop;
end $$;

create function public.check_in(p_circle uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.member_states;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  update public.member_states set status = left(btrim(p_status), 80), status_at = now()
  where circle_id = p_circle and user_id = auth.uid() returning * into s;
  perform private.log_event(p_circle, 'check_in', auth.uid(), null, s.place_id, s.status, s.lat, s.lng);
end $$;

-- A short message that makes phones buzz: to one person, or to the whole circle.
create function public.send_buzz(p_circle uuid, p_message text, p_target uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if char_length(btrim(coalesce(p_message, ''))) not between 1 and 140 then
    raise exception 'Write a message of up to 140 characters';
  end if;
  if p_target is not null and (p_target = auth.uid() or not exists (
    select 1 from public.circle_members where circle_id = p_circle and user_id = p_target)) then
    raise exception 'They are not in this circle';
  end if;
  if (select count(*) from public.events
      where circle_id = p_circle and actor_id = auth.uid() and kind = 'buzz'
        and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'That''s a lot of buzzing. Wait a minute.';
  end if;
  perform private.log_event(p_circle, 'buzz', auth.uid(), p_target, null, p_message);
end $$;

-- "Omar is on the way to Home." Clears itself on arrival.
create function public.set_heading(p_circle uuid, p_place uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if p_place is not null and not exists (
    select 1 from public.places where id = p_place and circle_id = p_circle) then
    raise exception 'That place is not in this circle';
  end if;
  update public.member_states set
    heading_place_id = p_place, heading_since = case when p_place is not null then now() end
  where circle_id = p_circle and user_id = auth.uid();
  if p_place is not null then
    perform private.log_event(p_circle, 'heading', auth.uid(), null, p_place);
  end if;
end $$;

create function public.clear_status(p_circle uuid) returns void
language sql security definer set search_path = '' as $$
  update public.member_states set status = null, status_at = null
  where circle_id = p_circle and user_id = auth.uid();
$$;

create function public.ask_check_in(p_circle uuid, p_target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if p_target = auth.uid() or not exists (
    select 1 from public.circle_members where circle_id = p_circle and user_id = p_target) then
    raise exception 'They are not in this circle';
  end if;
  if exists (select 1 from public.events
             where circle_id = p_circle and kind = 'ask' and actor_id = auth.uid()
               and target_id = p_target and created_at > now() - interval '2 minutes') then
    raise exception 'You just asked. Give them a couple of minutes.';
  end if;
  perform private.log_event(p_circle, 'ask', auth.uid(), p_target);
end $$;

create function public.start_sos(p_circle uuid, p_lat float8 default null, p_lng float8 default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_was timestamptz;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  select sos_since into v_was from public.member_states
  where circle_id = p_circle and user_id = auth.uid() for update;
  update public.member_states set
    sos_since  = coalesce(sos_since, now()),
    lat        = coalesce(p_lat, lat),
    lng        = coalesce(p_lng, lng),
    updated_at = case when p_lat is null then updated_at else now() end
  where circle_id = p_circle and user_id = auth.uid();
  if v_was is null then
    perform private.log_event(p_circle, 'sos', auth.uid(), null, null, null, p_lat, p_lng);
  end if;
end $$;

create function public.end_sos(p_circle uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cm public.circle_members; v_was timestamptz;
begin
  select * into cm from public.circle_members where circle_id = p_circle and user_id = auth.uid();
  if not found then raise exception 'You are not in this circle' using errcode = '42501'; end if;
  select sos_since into v_was from public.member_states
  where circle_id = p_circle and user_id = auth.uid() for update;
  if v_was is null then return; end if;

  update public.member_states set sos_since = null
  where circle_id = p_circle and user_id = auth.uid();
  perform private.log_event(p_circle, 'sos_end', auth.uid());

  -- Go straight back to whatever they had chosen before the SOS.
  if private.is_paused(cm.paused_at, cm.paused_until) then
    perform private.blank_state(p_circle, auth.uid());
  elsif cm.approximate then
    perform private.blur_state(p_circle, auth.uid());
  end if;
  if private.is_paused(cm.paused_at, cm.paused_until) or cm.approximate then
    update public.events set lat = null, lng = null
    where circle_id = p_circle and actor_id = auth.uid() and kind = 'sos';
  end if;
end $$;

create function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  insert into public.push_tokens (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

-- App Store and Google Play both require deletion from inside the app.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); c record;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  for c in select circle_id from public.circle_members where user_id = v_uid loop
    perform private.drop_member(c.circle_id, v_uid);
  end loop;
  delete from auth.users where id = v_uid;
end $$;

-- ───────────────────────────── Sign-up safety ─────────────────────────────

create table private.signup_attempts (ip text not null, at timestamptz not null default now());
create index signup_attempts_ip_idx on private.signup_attempts (ip, at);

-- Used by the signup function: at most 10 new accounts an hour from one internet address.
create function public.allow_signup(p_ip text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.signup_attempts where at < now() - interval '1 hour';
  if (select count(*) from private.signup_attempts where ip = p_ip) >= 10 then return false; end if;
  insert into private.signup_attempts (ip) values (p_ip);
  return true;
end $$;

-- Email accounts are created without proving who owns the address. If the real owner later signs in
-- with Google, whoever made the account must not stay inside it. So the old password and sessions
-- stop working, and sharing is paused everywhere until the owner has looked at their circles.
create function private.owner_proved_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if new.provider <> 'email' and exists (
    select 1 from auth.users
    where id = new.user_id and raw_app_meta_data ->> 'email_unverified' = 'true')
  then
    update auth.users set
      encrypted_password = '', raw_app_meta_data = raw_app_meta_data - 'email_unverified'
    where id = new.user_id;
    delete from auth.sessions where user_id = new.user_id;
    delete from public.push_tokens where user_id = new.user_id;
    for c in select circle_id from public.circle_members where user_id = new.user_id loop
      update public.circle_members set paused_at = now(), paused_until = null
      where circle_id = c.circle_id and user_id = new.user_id;
      perform private.blank_state(c.circle_id, new.user_id);
    end loop;
  end if;
  return new;
end $$;
create trigger owner_proved_email after insert on auth.identities
  for each row execute function private.owner_proved_email();

-- ───────────────────────────── Push ─────────────────────────────

create table private.settings (one boolean primary key default true check (one), push_url text);

-- Hands new events to the push function. It never blocks the event itself: an SOS has to be
-- saved even if notifications are broken.
create function private.push_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_url text;
begin
  if new.kind not in ('left', 'removed', 'paused', 'resumed') and exists (select 1 from public.push_tokens) then
    select push_url into v_url from private.settings;
    if v_url is not null then
      perform net.http_post(url := v_url, body := jsonb_build_object('event', new.id));
    end if;
  end if;
  return new;
exception when others then
  return new;
end $$;
create trigger push_event after insert on public.events
  for each row execute function private.push_event();

-- The push function calls this first. Each event can be claimed once, so calling the function
-- again, by anyone, sends nothing.
create function public.claim_push(p_event uuid) returns setof public.events
language sql security definer set search_path = '' as $$
  update public.events set pushed_at = now()
  where id = p_event and pushed_at is null and created_at > now() - interval '5 minutes'
  returning *;
$$;

-- ───────────────────────────── Row level security ─────────────────────────────

alter table public.profiles       enable row level security;
alter table public.circles        enable row level security;
alter table public.circle_members enable row level security;
alter table public.places         enable row level security;
alter table public.member_states  enable row level security;
alter table public.invites        enable row level security;
alter table public.events         enable row level security;
alter table public.watches        enable row level security;
alter table public.push_tokens    enable row level security;
alter table public.drives         enable row level security;

create policy "see yourself and people in your circles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_circle_with_me(id));
create policy "create your own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "edit your own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "see your circles" on public.circles for select to authenticated
  using (private.my_role(id) is not null);
create policy "admins rename" on public.circles for update to authenticated
  using (private.my_role(id) in ('owner', 'admin')) with check (private.my_role(id) in ('owner', 'admin'));
create policy "owner deletes" on public.circles for delete to authenticated
  using (private.my_role(id) = 'owner');

create policy "see members of your circles" on public.circle_members for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "see states in your circles" on public.member_states for select to authenticated
  using (private.my_role(circle_id) is not null);

create policy "see places" on public.places for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "members add places" on public.places for insert to authenticated
  with check (private.my_role(circle_id) is not null and created_by = (select auth.uid()));
create policy "creator or admin edits places" on public.places for update to authenticated
  using (private.my_role(circle_id) in ('owner', 'admin')
         or (private.my_role(circle_id) is not null and created_by = (select auth.uid())))
  with check (private.my_role(circle_id) is not null);
create policy "creator or admin deletes places" on public.places for delete to authenticated
  using (private.my_role(circle_id) in ('owner', 'admin')
         or (private.my_role(circle_id) is not null and created_by = (select auth.uid())));

create policy "admins see invites" on public.invites for select to authenticated
  using (private.my_role(circle_id) in ('owner', 'admin'));

create policy "see events meant for you" on public.events for select to authenticated
  using (private.my_role(circle_id) is not null
         and (target_id is null or target_id = (select auth.uid()) or actor_id = (select auth.uid())));

create policy "see drives in your circles" on public.drives for select to authenticated
  using (private.my_role(circle_id) is not null);

create policy "see watches you set or that are on you" on public.watches for select to authenticated
  using ((select auth.uid()) in (watcher_id, target_id));
create policy "watch someone in your circle" on public.watches for insert to authenticated
  with check (watcher_id = (select auth.uid()) and private.my_role(circle_id) is not null);
create policy "either side cancels a watch" on public.watches for delete to authenticated
  using ((select auth.uid()) in (watcher_id, target_id));

create policy "see your own devices" on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy "remove your own devices" on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));

-- ───────────────────────────── Grants ─────────────────────────────

-- Start from nothing, touching only what this file created.
revoke all on public.profiles, public.circles, public.circle_members, public.member_states,
  public.places, public.invites, public.events, public.watches, public.push_tokens, public.drives
from anon, authenticated;
revoke execute on all functions in schema private from public;
revoke execute on function
  public.create_circle(text, text), public.create_invite(uuid, integer, integer), public.revoke_invite(uuid),
  public.preview_invite(text), public.join_circle(text), public.leave_circle(uuid),
  public.remove_member(uuid, uuid), public.set_role(uuid, uuid, text),
  public.set_sharing(uuid, boolean, boolean, timestamptz),
  public.report_location(float8, float8, real, real, real, real, boolean, timestamptz),
  public.send_buzz(uuid, text, uuid), public.set_heading(uuid, uuid),
  public.check_in(uuid, text), public.clear_status(uuid), public.ask_check_in(uuid, uuid),
  public.start_sos(uuid, float8, float8), public.end_sos(uuid),
  public.register_push_token(text, text), public.delete_account()
from public, anon, authenticated;

grant usage on schema private to authenticated;
grant execute on function private.my_role(uuid), private.shares_circle_with_me(uuid) to authenticated;

grant select on public.profiles, public.circles, public.circle_members, public.member_states,
  public.places, public.invites, public.events, public.watches, public.push_tokens, public.drives to authenticated;
grant insert (id, name, phone, color, sign), update (name, phone, color, sign) on public.profiles to authenticated;
grant update (name, emoji, speed_alert_kmh), delete on public.circles to authenticated;
grant insert (circle_id, name, icon, lat, lng, radius_m, notify_arrive, notify_leave, created_by),
  update (name, icon, lat, lng, radius_m, notify_arrive, notify_leave), delete on public.places to authenticated;
grant insert (circle_id, watcher_id, target_id, kind), delete on public.watches to authenticated;
grant delete on public.push_tokens to authenticated;

grant execute on function
  public.create_circle(text, text), public.create_invite(uuid, integer, integer), public.revoke_invite(uuid),
  public.preview_invite(text), public.join_circle(text), public.leave_circle(uuid),
  public.remove_member(uuid, uuid), public.set_role(uuid, uuid, text),
  public.set_sharing(uuid, boolean, boolean, timestamptz),
  public.report_location(float8, float8, real, real, real, real, boolean, timestamptz),
  public.send_buzz(uuid, text, uuid), public.set_heading(uuid, uuid),
  public.check_in(uuid, text), public.clear_status(uuid), public.ask_check_in(uuid, uuid),
  public.start_sos(uuid, float8, float8), public.end_sos(uuid),
  public.register_push_token(text, text), public.delete_account()
to authenticated;

-- Server functions only.
revoke execute on function public.allow_signup(text), public.claim_push(uuid) from public, anon, authenticated;
grant execute on function public.allow_signup(text), public.claim_push(uuid) to service_role;
grant select on public.profiles, public.circles, public.circle_members, public.places, public.push_tokens to service_role;
grant delete on public.push_tokens to service_role;

-- ───────────────────────────── Live updates ─────────────────────────────

alter publication supabase_realtime add table
  public.member_states, public.events, public.circle_members, public.circles,
  public.places, public.watches, public.profiles, public.drives;
