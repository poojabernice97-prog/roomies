-- Roomies baseline schema: profiles, lifestyle, swipes, matches, chat, safety.
-- Compatibility weights (keep in sync with src/lib/compatibility.ts):
-- weights: interests=20 budget=15 move_in=10 location=15 cleanliness=10 sleep=10 noise=5 guests=5 pets=5 smoking=5

create schema if not exists extensions;

do $$
declare
  nsp text;
begin
  select n.nspname into nsp
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'postgis';

  if nsp is not null and nsp <> 'extensions' then
    raise exception
      'PostGIS is installed in schema "%". Roomies expects it in "extensions". Drop that extension on an empty database, or on Supabase run: create extension if not exists postgis with schema extensions;',
      nsp;
  end if;
end $$;

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

grant usage on schema extensions to anon, authenticated, service_role;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 500),
  budget_min integer,
  budget_max integer,
  move_in_date date,
  city text,
  neighborhood text,
  latitude numeric(8, 5),
  longitude numeric(9, 5),
  location extensions.geography(point, 4326),
  cleanliness smallint,
  sleep_schedule text,
  noise_level smallint,
  guests text,
  pets text,
  smoking text,
  housing text,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_budget_min_nonnegative check (budget_min is null or budget_min >= 0),
  constraint profiles_budget_range check (
    budget_min is null or budget_max is null or budget_max >= budget_min
  ),
  constraint profiles_city_length check (city is null or char_length(city) between 1 and 80),
  constraint profiles_neighborhood_length check (
    neighborhood is null or char_length(neighborhood) <= 80
  ),
  constraint profiles_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint profiles_longitude_range check (longitude is null or longitude between -180 and 180),
  constraint profiles_cleanliness_range check (cleanliness is null or cleanliness between 1 and 5),
  constraint profiles_noise_range check (noise_level is null or noise_level between 1 and 5),
  constraint profiles_sleep_schedule check (
    sleep_schedule is null or sleep_schedule in ('early_bird', 'night_owl', 'flexible')
  ),
  constraint profiles_guests check (
    guests is null or guests in ('rarely', 'sometimes', 'often')
  ),
  constraint profiles_pets check (
    pets is null or pets in ('none', 'has_pets', 'ok_with_pets', 'no_pets')
  ),
  constraint profiles_smoking check (
    smoking is null or smoking in ('never', 'outside', 'inside', 'no_preference')
  ),
  constraint profiles_housing check (
    housing is null or housing in ('have_room', 'need_room', 'either')
  ),
  constraint profiles_onboarding_ready check (
    not onboarding_complete
    or (
      budget_min is not null
      and budget_max is not null
      and move_in_date is not null
      and city is not null
      and cleanliness is not null
      and sleep_schedule is not null
      and noise_level is not null
      and guests is not null
      and pets is not null
      and smoking is not null
      and housing is not null
    )
  )
);

comment on table public.profiles is 'One row per auth user. Lifestyle fields drive the compatibility score.';
comment on column public.profiles.noise_level is '1 is quiet, 5 is loud. Similar levels score higher.';
comment on column public.profiles.location is 'PostGIS point derived from latitude/longitude. Longitude is x.';

create index profiles_location_idx on public.profiles using gist (location);
create index profiles_discoverable_idx on public.profiles (city) where onboarding_complete;

create table public.interests (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9_]+$'),
  label text not null unique
);

create table public.profile_interests (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  interest_id bigint not null references public.interests (id) on delete cascade,
  primary key (profile_id, interest_id)
);

create index profile_interests_interest_id_idx on public.profile_interests (interest_id);

create table public.photos (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 300),
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create index photos_profile_id_idx on public.photos (profile_id, sort_order, id);

create table public.swipes (
  swiper_id uuid not null references public.profiles (id) on delete cascade,
  swipee_id uuid not null references public.profiles (id) on delete cascade,
  decision text not null check (decision in ('like', 'pass')),
  created_at timestamptz not null default now(),
  primary key (swiper_id, swipee_id),
  constraint swipes_not_self check (swiper_id <> swipee_id)
);

create index swipes_swipee_id_idx on public.swipes (swipee_id);

create table public.matches (
  id bigint generated always as identity primary key,
  user_low_id uuid not null references public.profiles (id) on delete cascade,
  user_high_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_low_id, user_high_id),
  constraint matches_ordered_pair check (user_low_id < user_high_id)
);

create index matches_user_high_id_idx on public.matches (user_high_id);

create table public.conversations (
  id bigint generated always as identity primary key,
  match_id bigint not null unique references public.matches (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index messages_sender_id_idx on public.messages (sender_id);

alter table public.messages replica identity full;

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);

create index blocks_blocked_id_idx on public.blocks (blocked_id);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (
    reason in ('harassment', 'fake_profile', 'inappropriate', 'spam', 'safety', 'other')
  ),
  details text not null default '' check (char_length(details) <= 1000),
  created_at timestamptz not null default now(),
  constraint reports_not_self check (reporter_id <> reported_id)
);

create index reports_reporter_id_idx on public.reports (reporter_id, created_at);
create index reports_reported_id_idx on public.reports (reported_id);

create table public.push_tokens (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null check (char_length(token) between 1 and 255),
  platform text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now(),
  unique (user_id, token)
);

comment on table public.push_tokens is 'Expo push tokens registered by the app. Sending notifications is a later server step.';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create or replace function private.sync_profile_location()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.latitude is not null and new.longitude is not null then
    new.location := extensions.st_setsrid(
      extensions.st_makepoint(new.longitude::double precision, new.latitude::double precision),
      4326
    )::extensions.geography;
  else
    new.location := null;
  end if;
  return new;
end;
$$;

create trigger profiles_sync_location
before insert or update of latitude, longitude on public.profiles
for each row execute function private.sync_profile_location();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(split_part(coalesce(new.email, 'roommate'), '@', 1), ''),
      'Roommate'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.handle_swipe_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_match_id bigint;
  low_id uuid;
  high_id uuid;
begin
  if new.decision <> 'like' then
    return new;
  end if;

  if not exists (
    select 1
    from public.swipes s
    where s.swiper_id = new.swipee_id
      and s.swipee_id = new.swiper_id
      and s.decision = 'like'
  ) then
    return new;
  end if;

  if new.swiper_id < new.swipee_id then
    low_id := new.swiper_id;
    high_id := new.swipee_id;
  else
    low_id := new.swipee_id;
    high_id := new.swiper_id;
  end if;

  insert into public.matches (user_low_id, user_high_id)
  values (low_id, high_id)
  on conflict (user_low_id, user_high_id) do nothing
  returning id into new_match_id;

  if new_match_id is not null then
    insert into public.conversations (match_id) values (new_match_id);
  end if;

  return new;
end;
$$;

create trigger swipes_create_match
after insert or update of decision on public.swipes
for each row execute function private.handle_swipe_match();

-- True when either person has blocked the other. Security definer so a block
-- hides both sides without letting someone list who blocked them.
create or replace function private.is_blocked(other_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.blocks b
    where (
      b.blocker_id = (select auth.uid())
      and b.blocked_id = other_id
    ) or (
      b.blocker_id = other_id
      and b.blocked_id = (select auth.uid())
    )
  );
$$;

create or replace function private.haversine_km(
  lat1 numeric,
  lon1 numeric,
  lat2 numeric,
  lon2 numeric
)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

create or replace function private.compatibility_score(left_id uuid, right_id uuid)
returns integer
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  a public.profiles%rowtype;
  b public.profiles%rowtype;
  total numeric := 0;
  a_count integer;
  b_count integer;
  both_count integer;
  overlap_left integer;
  overlap_right integer;
  overlap integer;
  smaller integer;
  gap integer;
  days integer;
  km numeric;
  same_city boolean;
  guest_gap integer;
  pet_factor numeric;
  smoke_factor numeric;
begin
  select * into a from public.profiles where id = left_id;
  select * into b from public.profiles where id = right_id;
  if a.id is null or b.id is null then
    return 0;
  end if;

  select count(*) into a_count from public.profile_interests where profile_id = left_id;
  select count(*) into b_count from public.profile_interests where profile_id = right_id;
  select count(*) into both_count
  from public.profile_interests ia
  join public.profile_interests ib on ia.interest_id = ib.interest_id
  where ia.profile_id = left_id
    and ib.profile_id = right_id;

  if a_count = 0 and b_count = 0 then
    total := total + 10;
  elsif a_count > 0 and b_count > 0 then
    total := total + (20.0 * both_count) / (a_count + b_count - both_count);
  end if;

  if a.budget_min is null or a.budget_max is null or b.budget_min is null or b.budget_max is null then
    total := total + 7.5;
  else
    overlap_left := greatest(a.budget_min, b.budget_min);
    overlap_right := least(a.budget_max, b.budget_max);
    if overlap_right >= overlap_left then
      overlap := overlap_right - overlap_left;
      smaller := greatest(least(a.budget_max - a.budget_min, b.budget_max - b.budget_min), 1);
      total := total + (15.0 * least(overlap, smaller)) / smaller;
    else
      gap := overlap_left - overlap_right;
      if gap < 300 then
        total := total + (15.0 * (300 - gap)) / 300 / 2;
      end if;
    end if;
  end if;

  if a.move_in_date is null or b.move_in_date is null then
    total := total + 5;
  else
    days := abs(a.move_in_date - b.move_in_date);
    if days < 120 then
      total := total + (10.0 * (120 - days)) / 120;
    end if;
  end if;

  same_city := a.city is not null
    and b.city is not null
    and lower(btrim(a.city)) = lower(btrim(b.city));

  if a.latitude is not null and a.longitude is not null
    and b.latitude is not null and b.longitude is not null then
    km := private.haversine_km(a.latitude, a.longitude, b.latitude, b.longitude);
    if km <= 5 then
      total := total + 15;
    elsif km <= 15 then
      total := total + 12;
    elsif km <= 40 then
      total := total + 8;
    elsif km <= 80 then
      total := total + 4;
    elsif same_city then
      total := total + 2;
    end if;
  elsif same_city then
    total := total + 10;
  elsif a.city is null and b.city is null then
    total := total + 4;
  end if;

  if a.cleanliness is null or b.cleanliness is null then
    total := total + 5;
  else
    total := total + (10.0 * (4 - abs(a.cleanliness - b.cleanliness))) / 4;
  end if;

  if a.sleep_schedule is null or b.sleep_schedule is null then
    total := total + 5;
  elsif a.sleep_schedule = b.sleep_schedule then
    total := total + 10;
  elsif a.sleep_schedule = 'flexible' or b.sleep_schedule = 'flexible' then
    total := total + 7;
  else
    total := total + (10.0 * 3) / 20;
  end if;

  if a.noise_level is null or b.noise_level is null then
    total := total + 2.5;
  else
    total := total + (5.0 * (4 - abs(a.noise_level - b.noise_level))) / 4;
  end if;

  if a.guests is null or b.guests is null then
    total := total + 2.5;
  else
    guest_gap := abs(
      case a.guests when 'rarely' then 0 when 'sometimes' then 1 else 2 end
      - case b.guests when 'rarely' then 0 when 'sometimes' then 1 else 2 end
    );
    if guest_gap = 0 then
      total := total + 5;
    elsif guest_gap = 1 then
      total := total + 3;
    end if;
  end if;

  if a.pets is null or b.pets is null then
    total := total + 2.5;
  else
    pet_factor := case
      when a.pets = 'none' and b.pets = 'none' then 1
      when a.pets = 'none' and b.pets = 'has_pets' then 0.4
      when a.pets = 'none' and b.pets = 'ok_with_pets' then 0.8
      when a.pets = 'none' and b.pets = 'no_pets' then 1
      when a.pets = 'has_pets' and b.pets = 'none' then 0.4
      when a.pets = 'has_pets' and b.pets = 'has_pets' then 0.8
      when a.pets = 'has_pets' and b.pets = 'ok_with_pets' then 1
      when a.pets = 'has_pets' and b.pets = 'no_pets' then 0
      when a.pets = 'ok_with_pets' and b.pets = 'none' then 0.8
      when a.pets = 'ok_with_pets' and b.pets = 'has_pets' then 1
      when a.pets = 'ok_with_pets' and b.pets = 'ok_with_pets' then 1
      when a.pets = 'ok_with_pets' and b.pets = 'no_pets' then 0.6
      when a.pets = 'no_pets' and b.pets = 'none' then 1
      when a.pets = 'no_pets' and b.pets = 'has_pets' then 0
      when a.pets = 'no_pets' and b.pets = 'ok_with_pets' then 0.6
      when a.pets = 'no_pets' and b.pets = 'no_pets' then 1
      else 0
    end;
    total := total + 5.0 * pet_factor;
  end if;

  if a.smoking is null or b.smoking is null then
    total := total + 2.5;
  else
    smoke_factor := case
      when a.smoking = 'never' and b.smoking = 'never' then 1
      when a.smoking = 'never' and b.smoking = 'outside' then 0.4
      when a.smoking = 'never' and b.smoking = 'inside' then 0
      when a.smoking = 'never' and b.smoking = 'no_preference' then 0.8
      when a.smoking = 'outside' and b.smoking = 'never' then 0.4
      when a.smoking = 'outside' and b.smoking = 'outside' then 1
      when a.smoking = 'outside' and b.smoking = 'inside' then 0.2
      when a.smoking = 'outside' and b.smoking = 'no_preference' then 0.8
      when a.smoking = 'inside' and b.smoking = 'never' then 0
      when a.smoking = 'inside' and b.smoking = 'outside' then 0.2
      when a.smoking = 'inside' and b.smoking = 'inside' then 1
      when a.smoking = 'inside' and b.smoking = 'no_preference' then 0.8
      when a.smoking = 'no_preference' and b.smoking = 'never' then 0.8
      when a.smoking = 'no_preference' and b.smoking = 'outside' then 0.8
      when a.smoking = 'no_preference' and b.smoking = 'inside' then 0.8
      when a.smoking = 'no_preference' and b.smoking = 'no_preference' then 1
      else 0
    end;
    total := total + 5.0 * smoke_factor;
  end if;

  return least(100, greatest(0, round(total)::integer));
end;
$$;

comment on function private.compatibility_score(uuid, uuid) is
  'Deterministic 0-100 roommate score. Mirrors src/lib/compatibility.ts.';

create or replace function public.compatibility_score(candidate_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select private.compatibility_score((select auth.uid()), candidate_id);
$$;

create or replace function public.get_candidate_feed(
  result_limit integer default 20,
  max_distance_meters integer default null
)
returns table (
  id uuid,
  display_name text,
  bio text,
  budget_min integer,
  budget_max integer,
  move_in_date date,
  city text,
  neighborhood text,
  latitude numeric,
  longitude numeric,
  cleanliness smallint,
  sleep_schedule text,
  noise_level smallint,
  guests text,
  pets text,
  smoking text,
  housing text,
  score integer,
  distance_km numeric,
  photo_path text,
  interests text[]
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.display_name,
    p.bio,
    p.budget_min,
    p.budget_max,
    p.move_in_date,
    p.city,
    p.neighborhood,
    p.latitude,
    p.longitude,
    p.cleanliness,
    p.sleep_schedule,
    p.noise_level,
    p.guests,
    p.pets,
    p.smoking,
    p.housing,
    private.compatibility_score(viewer.id, p.id) as score,
    case
      when viewer.latitude is not null and viewer.longitude is not null
        and p.latitude is not null and p.longitude is not null
      then private.haversine_km(viewer.latitude, viewer.longitude, p.latitude, p.longitude)
      else null
    end as distance_km,
    (
      select ph.storage_path
      from public.photos ph
      where ph.profile_id = p.id
      order by ph.sort_order, ph.id
      limit 1
    ) as photo_path,
    (
      select coalesce(array_agg(i.slug order by i.slug), '{}'::text[])
      from public.profile_interests pi
      join public.interests i on i.id = pi.interest_id
      where pi.profile_id = p.id
    ) as interests
  from public.profiles p
  join public.profiles viewer on viewer.id = (select auth.uid())
  where p.id <> viewer.id
    and p.onboarding_complete
    and not exists (
      select 1
      from public.swipes s
      where s.swiper_id = viewer.id
        and s.swipee_id = p.id
    )
    and not (select private.is_blocked(p.id))
    and (
      max_distance_meters is null
      or (
        viewer.location is not null
        and p.location is not null
        and extensions.st_dwithin(viewer.location, p.location, max_distance_meters)
      )
    )
  order by score desc, p.display_name
  limit least(greatest(coalesce(result_limit, 20), 1), 50);
$$;

create or replace function public.get_my_matches()
returns table (
  match_id bigint,
  conversation_id bigint,
  other_user_id uuid,
  display_name text,
  city text,
  photo_path text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    m.id as match_id,
    c.id as conversation_id,
    p.id as other_user_id,
    p.display_name,
    p.city,
    (
      select ph.storage_path
      from public.photos ph
      where ph.profile_id = p.id
      order by ph.sort_order, ph.id
      limit 1
    ) as photo_path,
    m.created_at
  from public.matches m
  join public.conversations c on c.match_id = m.id
  join public.profiles p on p.id = case
    when m.user_low_id = (select auth.uid()) then m.user_high_id
    else m.user_low_id
  end
  where (select auth.uid()) in (m.user_low_id, m.user_high_id)
  order by m.created_at desc;
$$;

-- Security definer so the blocked person's name stays readable after the
-- profile policy hides them. The caller only receives rows they created.
create or replace function public.get_my_blocks()
returns table (
  user_id uuid,
  display_name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

insert into public.interests (slug, label)
values
  ('cooking', 'Cooking'),
  ('hiking', 'Hiking'),
  ('gaming', 'Gaming'),
  ('reading', 'Reading'),
  ('music', 'Music'),
  ('fitness', 'Fitness'),
  ('plants', 'Plants'),
  ('movies', 'Movies'),
  ('art', 'Art'),
  ('coffee', 'Coffee'),
  ('yoga', 'Yoga'),
  ('cycling', 'Cycling');

-- ---------------------------------------------------------------------------
-- Privileges. RLS still decides which rows a role can touch.
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from public, anon;
revoke all on table public.interests from public, anon;
revoke all on table public.profile_interests from public, anon;
revoke all on table public.photos from public, anon;
revoke all on table public.swipes from public, anon;
revoke all on table public.matches from public, anon;
revoke all on table public.conversations from public, anon;
revoke all on table public.messages from public, anon;
revoke all on table public.blocks from public, anon;
revoke all on table public.reports from public, anon;
revoke all on table public.push_tokens from public, anon;

grant select, insert, update on public.profiles to authenticated;
grant select on public.interests to authenticated;
grant select, insert, delete on public.profile_interests to authenticated;
grant select, insert, delete on public.photos to authenticated;
grant select, insert, update on public.swipes to authenticated;
grant select on public.matches to authenticated;
grant select on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert, delete on public.blocks to authenticated;
grant select, insert on public.reports to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;

grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.interests to service_role;
grant select, insert, update, delete on public.profile_interests to service_role;
grant select, insert, update, delete on public.photos to service_role;
grant select, insert, update, delete on public.swipes to service_role;
grant select, insert, update, delete on public.matches to service_role;
grant select, insert, update, delete on public.conversations to service_role;
grant select, insert, update, delete on public.messages to service_role;
grant select, insert, update, delete on public.blocks to service_role;
grant select, insert, update, delete on public.reports to service_role;
grant select, insert, update, delete on public.push_tokens to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

revoke all on function private.set_updated_at() from public;
revoke all on function private.sync_profile_location() from public;
revoke all on function private.handle_new_user() from public;
revoke all on function private.handle_swipe_match() from public;
revoke all on function private.is_blocked(uuid) from public;
revoke all on function private.haversine_km(numeric, numeric, numeric, numeric) from public;
revoke all on function private.compatibility_score(uuid, uuid) from public;
revoke all on function public.compatibility_score(uuid) from public;
revoke all on function public.get_candidate_feed(integer, integer) from public;
revoke all on function public.get_my_matches() from public;
revoke all on function public.get_my_blocks() from public;

grant execute on function private.set_updated_at() to authenticated, service_role;
grant execute on function private.sync_profile_location() to authenticated, service_role;
grant execute on function private.handle_swipe_match() to authenticated, service_role;
grant execute on function private.is_blocked(uuid) to authenticated, service_role;
grant execute on function private.haversine_km(numeric, numeric, numeric, numeric) to authenticated, service_role;
grant execute on function private.compatibility_score(uuid, uuid) to authenticated, service_role;
grant execute on function public.compatibility_score(uuid) to authenticated, service_role;
grant execute on function public.get_candidate_feed(integer, integer) to authenticated, service_role;
grant execute on function public.get_my_matches() to authenticated, service_role;
grant execute on function public.get_my_blocks() to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.handle_new_user() to supabase_auth_admin;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.interests enable row level security;
alter table public.profile_interests enable row level security;
alter table public.photos enable row level security;
alter table public.swipes enable row level security;
alter table public.matches enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.push_tokens enable row level security;

create policy profiles_select_own on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

create policy profiles_select_discoverable on public.profiles
for select to authenticated
using (
  onboarding_complete
  and id <> (select auth.uid())
  and not (select private.is_blocked(id))
);

create policy profiles_insert_own on public.profiles
for insert to authenticated
with check ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy interests_select on public.interests
for select to authenticated
using (true);

create policy profile_interests_select on public.profile_interests
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = profile_id
  )
);

create policy profile_interests_insert_own on public.profile_interests
for insert to authenticated
with check ((select auth.uid()) = profile_id);

create policy profile_interests_delete_own on public.profile_interests
for delete to authenticated
using ((select auth.uid()) = profile_id);

create policy photos_select on public.photos
for select to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = profile_id
  )
);

create policy photos_insert_own on public.photos
for insert to authenticated
with check ((select auth.uid()) = profile_id);

create policy photos_delete_own on public.photos
for delete to authenticated
using ((select auth.uid()) = profile_id);

create policy swipes_select_own on public.swipes
for select to authenticated
using ((select auth.uid()) = swiper_id);

create policy swipes_insert_own on public.swipes
for insert to authenticated
with check (
  (select auth.uid()) = swiper_id
  and swiper_id <> swipee_id
  and not (select private.is_blocked(swipee_id))
);

create policy swipes_update_own on public.swipes
for update to authenticated
using ((select auth.uid()) = swiper_id)
with check (
  (select auth.uid()) = swiper_id
  and swiper_id <> swipee_id
);

create policy matches_select_participant on public.matches
for select to authenticated
using (
  (select auth.uid()) in (user_low_id, user_high_id)
  and not (
    select private.is_blocked(
      case
        when user_low_id = (select auth.uid()) then user_high_id
        else user_low_id
      end
    )
  )
);

create policy conversations_select_participant on public.conversations
for select to authenticated
using (
  exists (
    select 1 from public.matches m
    where m.id = match_id
  )
);

create policy messages_select_participant on public.messages
for select to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
  )
);

create policy messages_insert_participant on public.messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
  )
);

create policy blocks_select_own on public.blocks
for select to authenticated
using ((select auth.uid()) = blocker_id);

create policy blocks_insert_own on public.blocks
for insert to authenticated
with check (
  (select auth.uid()) = blocker_id
  and blocker_id <> blocked_id
);

create policy blocks_delete_own on public.blocks
for delete to authenticated
using ((select auth.uid()) = blocker_id);

create policy reports_select_own on public.reports
for select to authenticated
using ((select auth.uid()) = reporter_id);

create policy reports_insert_own on public.reports
for insert to authenticated
with check (
  (select auth.uid()) = reporter_id
  and reporter_id <> reported_id
);

create policy push_tokens_select_own on public.push_tokens
for select to authenticated
using ((select auth.uid()) = user_id);

create policy push_tokens_insert_own on public.push_tokens
for insert to authenticated
with check ((select auth.uid()) = user_id);

create policy push_tokens_update_own on public.push_tokens
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy push_tokens_delete_own on public.push_tokens
for delete to authenticated
using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Storage and Realtime, when those Supabase schemas exist.
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'storage schema is not available; skipping the profile-photos bucket';
    return;
  end if;

  insert into storage.buckets (id, name, public)
  values ('profile-photos', 'profile-photos', false)
  on conflict (id) do nothing;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'buckets'
      and column_name = 'file_size_limit'
  ) then
    update storage.buckets
    set file_size_limit = 5242880
    where id = 'profile-photos';
  end if;

  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'storage'
      and table_name = 'buckets'
      and column_name = 'allowed_mime_types'
  ) then
    update storage.buckets
    set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
    where id = 'profile-photos';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'profile_photos_select'
  ) then
    create policy profile_photos_select on storage.objects
    for select to authenticated
    using (bucket_id = 'profile-photos');
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'profile_photos_insert'
  ) then
    create policy profile_photos_insert on storage.objects
    for insert to authenticated
    with check (
      bucket_id = 'profile-photos'
      and (storage.foldername(name))[1] = (select auth.uid())::text
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'profile_photos_update'
  ) then
    create policy profile_photos_update on storage.objects
    for update to authenticated
    using (
      bucket_id = 'profile-photos'
      and (storage.foldername(name))[1] = (select auth.uid())::text
    )
    with check (
      bucket_id = 'profile-photos'
      and (storage.foldername(name))[1] = (select auth.uid())::text
    );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'profile_photos_delete'
  ) then
    create policy profile_photos_delete on storage.objects
    for delete to authenticated
    using (
      bucket_id = 'profile-photos'
      and (storage.foldername(name))[1] = (select auth.uid())::text
    );
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
