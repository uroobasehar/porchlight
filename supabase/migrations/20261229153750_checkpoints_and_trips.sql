-- Checkpoints: drop a point on the way, and the circle is told when you pass it.
-- Trips: where you're heading, plus alerts for nearly there, late, stopped too long, and gone quiet.
--
-- Everything hangs off one trigger on member_states, which sees the last position and the new one.
-- So a checkpoint counts as passed when the line between two reports goes by it, even if neither
-- report was close. At motorway speed a phone can travel a kilometre between reports.

alter table public.events drop constraint events_kind_check;
alter table public.events add constraint events_kind_check check (kind in (
  'joined', 'left', 'removed', 'arrive', 'leave', 'check_in', 'ask', 'watch_hit', 'paused', 'resumed',
  'battery_low', 'sos', 'sos_end', 'buzz', 'heading', 'speeding',
  'passed', 'nearly', 'late', 'stopped', 'quiet'));

create table public.checkpoints (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null,
  user_id     uuid not null,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  radius_m    integer not null default 200 check (radius_m between 50 and 1000),
  every_time  boolean not null default false,
  armed       boolean not null default true,
  passed_at   timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (circle_id, user_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);
create index checkpoints_member_idx on public.checkpoints (circle_id, user_id);

create table public.journeys (
  circle_id        uuid not null,
  user_id          uuid not null,
  place_id         uuid references public.places (id) on delete set null,
  near_m           integer check (near_m between 200 and 100000),
  near_sent_at     timestamptz,
  due_at           timestamptz,
  late_sent_at     timestamptz,
  watch            boolean not null default true,
  moved_at         timestamptz not null default now(),
  trouble_sent_at  timestamptz,
  started_at       timestamptz not null default now(),
  primary key (circle_id, user_id),
  foreign key (circle_id, user_id)
    references public.circle_members (circle_id, user_id) on delete cascade
);
create index journeys_place_idx on public.journeys (place_id);

-- How far a point is from the straight line between two others. Flat-earth maths, which is exact
-- enough over the few kilometres between two reports.
create function private.segment_distance_m(
  a_lat float8, a_lng float8, b_lat float8, b_lng float8, p_lat float8, p_lng float8
) returns float8
language plpgsql immutable set search_path = '' as $$
declare
  k constant float8 := 6371000 * pi() / 180;
  kx float8 := k * cos(radians(p_lat));
  x1 float8 := (a_lng - p_lng) * kx;  y1 float8 := (a_lat - p_lat) * k;
  x2 float8 := (b_lng - p_lng) * kx;  y2 float8 := (b_lat - p_lat) * k;
  len2 float8 := (x2 - x1) ^ 2 + (y2 - y1) ^ 2;
  t float8 := case when len2 = 0 then 0 else greatest(0, least(1, -(x1 * (x2 - x1) + y1 * (y2 - y1)) / len2)) end;
begin
  return sqrt((x1 + t * (x2 - x1)) ^ 2 + (y1 + t * (y2 - y1)) ^ 2);
end $$;

create function private.follow_journey() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cp public.checkpoints;
  j public.journeys;
  v_exact boolean;
  v_lat float8 := new.lat;
  v_lng float8 := new.lng;
  v_step float8;
  v_left float8;
begin
  -- A check-in answers "are you all right?", so the long-stop clock starts again.
  if new.status_at is distinct from old.status_at then
    update public.journeys set moved_at = now(), trouble_sent_at = null
    where circle_id = new.circle_id and user_id = new.user_id;
  end if;
  if new.updated_at is not distinct from old.updated_at then return null; end if;

  select not approximate or new.sos_since is not null into v_exact from public.circle_members
  where circle_id = new.circle_id and user_id = new.user_id;
  if new.lat is null or not coalesce(v_exact, false) then
    delete from public.journeys where circle_id = new.circle_id and user_id = new.user_id;
    return null;
  end if;

  if old.lat is not null and coalesce(old.accuracy, 0) <= 250 and new.updated_at - old.updated_at < interval '10 minutes' then
    v_lat := old.lat;
    v_lng := old.lng;
  end if;
  v_step := private.distance_m(v_lat, v_lng, new.lat, new.lng);

  if coalesce(new.accuracy, 0) <= 250 then
    for cp in
      select * from public.checkpoints
      where circle_id = new.circle_id and user_id = new.user_id
      order by private.distance_m(v_lat, v_lng, lat, lng)
    loop
      -- Roads bend, so allow more room the further apart the two reports are.
      if cp.armed and private.segment_distance_m(v_lat, v_lng, new.lat, new.lng, cp.lat, cp.lng)
                      <= greatest(cp.radius_m, least(v_step * 0.2, 500)) then
        update public.checkpoints set armed = false, passed_at = new.updated_at where id = cp.id;
        perform private.log_event(new.circle_id, 'passed', new.user_id, null, null, cp.name);
      elsif not cp.armed and (cp.every_time or cp.passed_at is null)
            and private.distance_m(new.lat, new.lng, cp.lat, cp.lng) > cp.radius_m + 500 then
        update public.checkpoints set armed = true where id = cp.id;
      end if;
    end loop;
  end if;

  select * into j from public.journeys where circle_id = new.circle_id and user_id = new.user_id;
  if j.circle_id is null then return null; end if;

  if new.place_id is not null and new.place_id = j.place_id then
    delete from public.journeys where circle_id = new.circle_id and user_id = new.user_id;
    delete from public.checkpoints
    where circle_id = new.circle_id and user_id = new.user_id and not every_time and passed_at is not null;
    return null;
  end if;

  if v_step > 60 or new.speed >= 1.5 then
    update public.journeys set moved_at = new.updated_at, trouble_sent_at = null
    where circle_id = new.circle_id and user_id = new.user_id;
  end if;

  if j.near_m is not null and j.near_sent_at is null and j.place_id is not null then
    select private.distance_m(new.lat, new.lng, lat, lng) into v_left from public.places where id = j.place_id;
    if v_left <= j.near_m then
      update public.journeys set near_sent_at = now() where circle_id = new.circle_id and user_id = new.user_id;
      perform private.log_event(new.circle_id, 'nearly', new.user_id, null, j.place_id, round(v_left)::text);
    end if;
  end if;
  return null;
end $$;
create trigger follow_journey after update on public.member_states
  for each row execute function private.follow_journey();

-- Runs every minute on the server, so it still works if the phone is off, lost or out of signal.
create function private.check_journeys() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select j.*, s.updated_at as seen_at, s.place_id as at_place
    from public.journeys j
    join public.member_states s on s.circle_id = j.circle_id and s.user_id = j.user_id
    for update of j skip locked
  loop
    if r.started_at < now() - interval '24 hours' then
      delete from public.journeys where circle_id = r.circle_id and user_id = r.user_id;
      update public.member_states set heading_place_id = null, heading_since = null
      where circle_id = r.circle_id and user_id = r.user_id;
      continue;
    end if;
    if r.due_at < now() and r.late_sent_at is null then
      update public.journeys set late_sent_at = now() where circle_id = r.circle_id and user_id = r.user_id;
      perform private.log_event(r.circle_id, 'late', r.user_id, null, r.place_id);
    end if;
    if r.watch and r.trouble_sent_at is null and r.at_place is null then
      if greatest(r.seen_at, r.started_at) < now() - interval '20 minutes' then
        update public.journeys set trouble_sent_at = now() where circle_id = r.circle_id and user_id = r.user_id;
        perform private.log_event(r.circle_id, 'quiet', r.user_id, null, r.place_id);
      elsif greatest(r.moved_at, r.started_at) < now() - interval '15 minutes' then
        update public.journeys set trouble_sent_at = now() where circle_id = r.circle_id and user_id = r.user_id;
        perform private.log_event(r.circle_id, 'stopped', r.user_id, null, r.place_id);
      end if;
    end if;
  end loop;
end $$;

create function public.add_checkpoint(
  p_circle uuid, p_name text, p_lat float8, p_lng float8, p_every_time boolean default false, p_radius integer default 200
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.member_states; v_id uuid;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  if (select count(*) from public.checkpoints where circle_id = p_circle and user_id = auth.uid()) >= 20 then
    raise exception 'You can have up to 20 checkpoints. Remove one first.';
  end if;
  select * into s from public.member_states where circle_id = p_circle and user_id = auth.uid();
  -- Someone standing on the spot hasn't passed it. It switches on once they've gone away.
  insert into public.checkpoints (circle_id, user_id, name, lat, lng, every_time, radius_m, armed)
  values (p_circle, auth.uid(), btrim(p_name), p_lat, p_lng, p_every_time, p_radius,
          s.lat is null or private.distance_m(s.lat, s.lng, p_lat, p_lng) > p_radius)
  returning id into v_id;
  return v_id;
end $$;

-- Starts a trip, or changes the one that's running.
create function public.start_journey(
  p_circle uuid, p_place uuid default null, p_near_m integer default null,
  p_due_at timestamptz default null, p_watch boolean default true
) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.member_states; cm public.circle_members; old_trip public.journeys; v_left float8;
begin
  perform private.require_role(p_circle, 'owner', 'admin', 'member');
  select * into cm from public.circle_members where circle_id = p_circle and user_id = auth.uid();
  select * into s from public.member_states where circle_id = p_circle and user_id = auth.uid();
  if s.sos_since is null and (cm.approximate or private.is_paused(cm.paused_at, cm.paused_until)) then
    raise exception 'Share your exact location with this circle first';
  end if;
  if p_due_at is not null and p_due_at <= now() then raise exception 'Pick a time that is still to come'; end if;
  if p_place is not null then
    select private.distance_m(s.lat, s.lng, lat, lng) into v_left from public.places where id = p_place and circle_id = p_circle;
    if not found then raise exception 'That place is not in this circle'; end if;
    if s.place_id = p_place then raise exception 'You are already there'; end if;
  end if;

  select * into old_trip from public.journeys where circle_id = p_circle and user_id = auth.uid();
  insert into public.journeys (circle_id, user_id, place_id, near_m, near_sent_at, due_at, watch)
  values (p_circle, auth.uid(), p_place, p_near_m, case when v_left <= p_near_m then now() end, p_due_at, p_watch)
  on conflict (circle_id, user_id) do update set
    place_id = excluded.place_id, near_m = excluded.near_m, near_sent_at = excluded.near_sent_at,
    due_at = excluded.due_at, late_sent_at = null, watch = excluded.watch, moved_at = now(), trouble_sent_at = null;
  update public.member_states set heading_place_id = p_place, heading_since = now()
  where circle_id = p_circle and user_id = auth.uid();
  if old_trip.circle_id is null or old_trip.place_id is distinct from p_place then
    perform private.log_event(p_circle, 'heading', auth.uid(), null, p_place);
  end if;
end $$;

create function public.end_journey(p_circle uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.journeys where circle_id = p_circle and user_id = auth.uid();
  delete from public.checkpoints
  where circle_id = p_circle and user_id = auth.uid() and not every_time and passed_at is not null;
  update public.member_states set heading_place_id = null, heading_since = null
  where circle_id = p_circle and user_id = auth.uid();
$$;

alter table public.checkpoints enable row level security;
alter table public.journeys enable row level security;
create policy "see checkpoints in your circles" on public.checkpoints for select to authenticated
  using (private.my_role(circle_id) is not null);
create policy "remove your own checkpoints" on public.checkpoints for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "see trips in your circles" on public.journeys for select to authenticated
  using (private.my_role(circle_id) is not null);

revoke all on public.checkpoints, public.journeys from anon, authenticated;
grant select, delete on public.checkpoints to authenticated;
grant select on public.journeys to authenticated;
revoke execute on function
  private.segment_distance_m(float8, float8, float8, float8, float8, float8), private.follow_journey(), private.check_journeys()
from public;
revoke execute on function
  public.add_checkpoint(uuid, text, float8, float8, boolean, integer),
  public.start_journey(uuid, uuid, integer, timestamptz, boolean), public.end_journey(uuid)
from public, anon, authenticated;
grant execute on function
  public.add_checkpoint(uuid, text, float8, float8, boolean, integer),
  public.start_journey(uuid, uuid, integer, timestamptz, boolean), public.end_journey(uuid)
to authenticated;
alter publication supabase_realtime add table public.checkpoints, public.journeys;
