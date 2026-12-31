-- For people who are often away:
--   plans       trips that are coming up, who's on them, and the flights, trains and stays
--   meetups     "let's meet here at five", with who's coming and who has got there
--   daily       a promise to check in every day. If it doesn't come, the circle is told
--   cards       emergency details that a circle can read only while your SOS is on
--   announce_city   tells your circles when you reach another city

alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check (kind in (
  'joined', 'left', 'removed', 'arrive', 'leave', 'check_in', 'ask', 'watch_hit', 'paused', 'resumed',
  'battery_low', 'sos', 'sos_end', 'buzz', 'heading', 'speeding',
  'passed', 'nearly', 'late', 'stopped', 'quiet',
  'city', 'planned', 'meet', 'meet_there', 'missed'));

-- ───────────────────────────── Tables ─────────────────────────────

create table public.plans (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 60),
  starts_on   date not null,
  ends_on     date not null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  check (ends_on >= starts_on),
  unique (id, circle_id)
);
create index plans_circle_idx on public.plans (circle_id, starts_on);
create index plans_creator_idx on public.plans (created_by);

create table public.plan_people (
  plan_id    uuid not null,
  circle_id  uuid not null,
  user_id    uuid not null,
  primary key (plan_id, user_id),
  foreign key (plan_id, circle_id) references public.plans (id, circle_id) on delete cascade,
  foreign key (circle_id, user_id) references public.circle_members (circle_id, user_id) on delete cascade
);
create index plan_people_member_idx on public.plan_people (circle_id, user_id);
create index plan_people_plan_idx on public.plan_people (plan_id, circle_id);

-- Times are kept with the time zone they were written in: a flight leaves in one and lands in another.
create table public.plan_items (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null,
  circle_id   uuid not null,
  kind        text not null check (kind in ('flight', 'train', 'bus', 'car', 'boat', 'stay', 'other')),
  title       text not null check (char_length(btrim(title)) between 1 and 80),
  from_name   text check (char_length(from_name) <= 60),
  to_name     text check (char_length(to_name) <= 60),
  starts_at   timestamptz not null,
  starts_tz   text not null check (char_length(starts_tz) <= 60),
  ends_at     timestamptz,
  ends_tz     text check (char_length(ends_tz) <= 60),
  note        text check (char_length(note) <= 500),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  foreign key (plan_id, circle_id) references public.plans (id, circle_id) on delete cascade
);
create index plan_items_plan_idx on public.plan_items (plan_id, circle_id);
create index plan_items_circle_idx on public.plan_items (circle_id);
create index plan_items_creator_idx on public.plan_items (created_by);

create table public.meetups (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.circles (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  meet_at     timestamptz not null,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (id, circle_id)
);
create index meetups_circle_idx on public.meetups (circle_id);
create index meetups_creator_idx on public.meetups (created_by);

create table public.meetup_people (
  meetup_id   uuid not null,
  circle_id   uuid not null,
  user_id     uuid not null,
  going       boolean not null,
  arrived_at  timestamptz,
  primary key (meetup_id, user_id),
  foreign key (meetup_id, circle_id) references public.meetups (id, circle_id) on delete cascade,
  foreign key (circle_id, user_id) references public.circle_members (circle_id, user_id) on delete cascade
);
create index meetup_people_member_idx on public.meetup_people (circle_id, user_id);
create index meetup_people_meetup_idx on public.meetup_people (meetup_id, circle_id);

create table public.daily_checks (
  circle_id     uuid not null,
  user_id       uuid not null,
  by_time       time not null,
  tz            text not null,
  since         timestamptz not null default now(),
  last_done_on  date,
  primary key (circle_id, user_id),
  foreign key (circle_id, user_id) references public.circle_members (circle_id, user_id) on delete cascade
);

create table public.emergency_cards (
  user_id        uuid primary key references public.profiles (id) on delete cascade,
  blood          text check (char_length(blood) <= 10),
  conditions     text check (char_length(conditions) <= 300),
  medicines      text check (char_length(medicines) <= 300),
  contact_name   text check (char_length(contact_name) <= 60),
  contact_phone  text check (char_length(contact_phone) <= 24),
  insurance      text check (char_length(insurance) <= 120),
  updated_at     timestamptz not null default now()
);

-- ───────────────────────────── Helpers ─────────────────────────────

-- Anyone on the trip, whoever made it, and the circle's admins.
create function private.can_edit_plan(p_plan uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.plans p
    join public.circle_members m on m.circle_id = p.circle_id and m.user_id = (select auth.uid())
    where p.id = p_plan and (
      m.role in ('owner', 'admin') or p.created_by = m.user_id
      or exists (select 1 from public.plan_people x where x.plan_id = p.id and x.user_id = m.user_id)));
$$;

-- True only while this person has an SOS on in a circle I'm in.
create function private.sos_shown_to_me(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.member_states s
    join public.circle_members mine on mine.circle_id = s.circle_id and mine.user_id = (select auth.uid())
    where s.user_id = p_user and s.sos_since is not null);
$$;

create function private.follow_meetups() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; v_exact boolean;
begin
  if new.lat is null or new.updated_at is not distinct from old.updated_at or coalesce(new.accuracy, 0) > 250 then
    return null;
  end if;
  for r in
    select m.id, m.name from public.meetup_people p
    join public.meetups m on m.id = p.meetup_id
    where p.circle_id = new.circle_id and p.user_id = new.user_id and p.going and p.arrived_at is null
      and now() between m.meet_at - interval '3 hours' and m.meet_at + interval '6 hours'
      and private.distance_m(new.lat, new.lng, m.lat, m.lng) <= 150
  loop
    select not approximate or new.sos_since is not null into v_exact from public.circle_members
    where circle_id = new.circle_id and user_id = new.user_id;
    if not coalesce(v_exact, false) then return null; end if;
    update public.meetup_people set arrived_at = now() where meetup_id = r.id and user_id = new.user_id;
    insert into public.events (circle_id, kind, actor_id, actor_name, place_name)
    select new.circle_id, 'meet_there', new.user_id, name, r.name from public.profiles where id = new.user_id;
  end loop;
  return null;
end $$;
create trigger follow_meetups after update on public.member_states
  for each row execute function private.follow_meetups();

-- Runs every minute on the server. Someone who promised to check in by nine, in the time zone they're
-- in, and hasn't checked in since midnight there, is reported once.
create function private.check_daily() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; v_today date;
begin
  for r in
    select d.*, now() at time zone d.tz as local_now from public.daily_checks d for update skip locked
  loop
    v_today := r.local_now::date;
    if r.local_now::time < r.by_time or r.last_done_on >= v_today then continue; end if;
    update public.daily_checks set last_done_on = v_today where circle_id = r.circle_id and user_id = r.user_id;
    if r.since > (v_today + r.by_time) at time zone r.tz then continue; end if;  -- set up after today's time
    if not exists (
      select 1 from public.events
      where circle_id = r.circle_id and actor_id = r.user_id and kind = 'check_in'
        and created_at >= v_today::timestamp at time zone r.tz)
    then
      perform private.log_event(r.circle_id, 'missed', r.user_id, null, null, to_char(r.by_time, 'HH24:MI'));
    end if;
  end loop;
  delete from public.meetups where meet_at < now() - interval '12 hours';
end $$;

-- ───────────────────────────── Functions the app calls ─────────────────────────────

-- Makes a trip, or changes one when p_plan is given.
create function public.save_plan(
  p_circle uuid, p_plan uuid, p_title text, p_from date, p_to date, p_people uuid[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_plan;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if v_id is null then
    if (select count(*) from public.plans where circle_id = p_circle) >= 100 then
      raise exception 'This circle has 100 trips. Delete an old one first.';
    end if;
    insert into public.plans (circle_id, title, starts_on, ends_on, created_by)
    values (p_circle, btrim(p_title), p_from, p_to, auth.uid()) returning id into v_id;
    perform private.log_event(p_circle, 'planned', auth.uid(), null, null, p_title);
  else
    if not private.can_edit_plan(v_id) then
      raise exception 'Only people on this trip can change it' using errcode = '42501';
    end if;
    update public.plans set title = btrim(p_title), starts_on = p_from, ends_on = p_to
    where id = v_id and circle_id = p_circle;
    if not found then raise exception 'That trip is not in this circle'; end if;
  end if;
  delete from public.plan_people where plan_id = v_id and user_id <> all (coalesce(p_people, '{}'));
  insert into public.plan_people (plan_id, circle_id, user_id)
  select v_id, p_circle, user_id from public.circle_members
  where circle_id = p_circle and user_id = any (p_people)
  on conflict do nothing;
  return v_id;
end $$;

create function public.save_plan_item(
  p_plan uuid, p_item uuid, p_kind text, p_title text, p_from text, p_to text,
  p_starts_at timestamptz, p_starts_tz text, p_ends_at timestamptz, p_ends_tz text, p_note text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_item;
begin
  if not private.can_edit_plan(p_plan) then
    raise exception 'Only people on this trip can change it' using errcode = '42501';
  end if;
  if p_ends_at < p_starts_at then raise exception 'It can’t end before it starts'; end if;
  if v_id is null then
    if (select count(*) from public.plan_items where plan_id = p_plan) >= 100 then
      raise exception 'That’s a lot of plans. Delete one first.';
    end if;
    insert into public.plan_items (plan_id, circle_id, kind, title, from_name, to_name, starts_at, starts_tz, ends_at, ends_tz, note, created_by)
    select id, circle_id, p_kind, btrim(p_title), nullif(btrim(p_from), ''), nullif(btrim(p_to), ''),
           p_starts_at, p_starts_tz, p_ends_at, p_ends_tz, nullif(btrim(p_note), ''), auth.uid()
    from public.plans where id = p_plan
    returning id into v_id;
  else
    update public.plan_items set
      kind = p_kind, title = btrim(p_title), from_name = nullif(btrim(p_from), ''), to_name = nullif(btrim(p_to), ''),
      starts_at = p_starts_at, starts_tz = p_starts_tz, ends_at = p_ends_at, ends_tz = p_ends_tz, note = nullif(btrim(p_note), '')
    where id = v_id and plan_id = p_plan;
    if not found then raise exception 'That is not part of this trip'; end if;
  end if;
  return v_id;
end $$;

create function public.create_meetup(p_circle uuid, p_name text, p_lat float8, p_lng float8, p_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if p_at not between now() - interval '15 minutes' and now() + interval '60 days' then
    raise exception 'Pick a time in the next 60 days';
  end if;
  if (select count(*) from public.meetups where circle_id = p_circle) >= 10 then
    raise exception 'There are already 10 meeting points. Cancel one first.';
  end if;
  insert into public.meetups (circle_id, name, lat, lng, meet_at, created_by)
  values (p_circle, btrim(p_name), p_lat, p_lng, p_at, auth.uid()) returning id into v_id;
  insert into public.meetup_people (meetup_id, circle_id, user_id, going) values (v_id, p_circle, auth.uid(), true);
  insert into public.events (circle_id, kind, actor_id, actor_name, place_name, note)
  select p_circle, 'meet', id, name, btrim(p_name), to_char(p_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  from public.profiles where id = auth.uid();
  return v_id;
end $$;

create function public.answer_meetup(p_meetup uuid, p_going boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_circle uuid;
begin
  select circle_id into v_circle from public.meetups where id = p_meetup;
  perform private.require_role(v_circle, 'owner', 'admin', 'member');
  insert into public.meetup_people (meetup_id, circle_id, user_id, going) values (p_meetup, v_circle, auth.uid(), p_going)
  on conflict (meetup_id, user_id) do update set going = excluded.going;
end $$;

create function public.set_daily_check(p_circle uuid, p_by time, p_tz text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'Unknown time zone';
  end if;
  insert into public.daily_checks (circle_id, user_id, by_time, tz) values (p_circle, auth.uid(), p_by, p_tz)
  on conflict (circle_id, user_id) do update set
    by_time = excluded.by_time, tz = excluded.tz,
    since = case when daily_checks.by_time = excluded.by_time then daily_checks.since else now() end;
end $$;

-- The phone works out which city it's in. Circles where sharing is paused aren't told.
create function public.announce_city(p_city text, p_country text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_note text := left(btrim(p_city), 60) || coalesce(', ' || nullif(left(btrim(p_country), 60), ''), '');
  m record;
begin
  if v_uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if nullif(btrim(p_city), '') is null then raise exception 'Which city?'; end if;
  for m in select * from public.circle_members where user_id = v_uid loop
    if private.is_paused(m.paused_at, m.paused_until) then continue; end if;
    if exists (
      select 1 from (
        select note, created_at from public.events
        where circle_id = m.circle_id and actor_id = v_uid and kind = 'city'
        order by created_at desc limit 1) last
      where last.note = v_note or last.created_at > now() - interval '10 minutes')
    then continue; end if;
    perform private.log_event(m.circle_id, 'city', v_uid, null, null, v_note);
  end loop;
end $$;

-- ───────────────────────────── Access ─────────────────────────────

alter table public.plans            enable row level security;
alter table public.plan_people      enable row level security;
alter table public.plan_items       enable row level security;
alter table public.meetups          enable row level security;
alter table public.meetup_people    enable row level security;
alter table public.daily_checks     enable row level security;
alter table public.emergency_cards  enable row level security;

create policy "see trips planned in your circles" on public.plans for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "people on a trip can delete it" on public.plans for delete to authenticated
  using (private.can_edit_plan(id));
create policy "see who is on a trip" on public.plan_people for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "see plans for a trip" on public.plan_items for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "people on a trip can delete its plans" on public.plan_items for delete to authenticated
  using (private.can_edit_plan(plan_id));

create policy "see meeting points" on public.meetups for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "creator or admin cancels a meeting point" on public.meetups for delete to authenticated
  using (private.my_role(circle_id) in ('owner', 'admin')
         or (private.my_role(circle_id) is not null and created_by = (select auth.uid())));
create policy "see who is coming" on public.meetup_people for select to authenticated
  using (private.my_role(circle_id) is not null);

create policy "see daily check-ins in your circles" on public.daily_checks for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "stop your own daily check-in" on public.daily_checks for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "read your own card, or one from someone whose SOS is on" on public.emergency_cards for select to authenticated
  using (user_id = (select auth.uid()) or private.sos_shown_to_me(user_id));
create policy "write your own card" on public.emergency_cards for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "change your own card" on public.emergency_cards for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete your own card" on public.emergency_cards for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.plans, public.plan_people, public.plan_items, public.meetups, public.meetup_people,
  public.daily_checks, public.emergency_cards from anon, authenticated;
grant select on public.plans, public.plan_people, public.plan_items, public.meetups, public.meetup_people,
  public.daily_checks, public.emergency_cards to authenticated;
grant delete on public.plans, public.plan_items, public.meetups, public.daily_checks, public.emergency_cards to authenticated;
grant insert (user_id, blood, conditions, medicines, contact_name, contact_phone, insurance, updated_at),
  update (blood, conditions, medicines, contact_name, contact_phone, insurance, updated_at) on public.emergency_cards to authenticated;

revoke execute on function private.can_edit_plan(uuid), private.sos_shown_to_me(uuid), private.follow_meetups(), private.check_daily() from public;
grant execute on function private.can_edit_plan(uuid), private.sos_shown_to_me(uuid) to authenticated;

revoke execute on function
  public.save_plan(uuid, uuid, text, date, date, uuid[]),
  public.save_plan_item(uuid, uuid, text, text, text, text, timestamptz, text, timestamptz, text, text),
  public.create_meetup(uuid, text, float8, float8, timestamptz), public.answer_meetup(uuid, boolean),
  public.set_daily_check(uuid, time, text), public.announce_city(text, text)
from public, anon, authenticated;
grant execute on function
  public.save_plan(uuid, uuid, text, date, date, uuid[]),
  public.save_plan_item(uuid, uuid, text, text, text, text, timestamptz, text, timestamptz, text, text),
  public.create_meetup(uuid, text, float8, float8, timestamptz), public.answer_meetup(uuid, boolean),
  public.set_daily_check(uuid, time, text), public.announce_city(text, text)
to authenticated;

alter publication supabase_realtime add table
  public.plans, public.plan_people, public.plan_items, public.meetups, public.meetup_people, public.daily_checks;
