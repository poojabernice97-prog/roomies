-- Sample roommates for local `supabase db reset` and the hosted SQL editor.
-- Every account signs in with password: RoomiesDemo!1
-- Keep the people aligned with src/lib/sampleProfiles.ts.

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  recovery_token,
  email_change,
  email_change_token_new,
  is_sso_user,
  is_anonymous
)
select
  '00000000-0000-0000-0000-000000000000',
  person.id,
  'authenticated',
  'authenticated',
  person.email,
  extensions.crypt('RoomiesDemo!1', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', person.display_name),
  now(),
  now(),
  '',
  '',
  '',
  '',
  false,
  false
from (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'maya@roomies.test', 'Maya Alvarez'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'jordan@roomies.test', 'Jordan Lee'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'priya@roomies.test', 'Priya Shah'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'sam@roomies.test', 'Sam Patel'),
    ('55555555-5555-4555-8555-555555555555'::uuid, 'alex@roomies.test', 'Alex Kim'),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'chris@roomies.test', 'Chris Nguyen'),
    ('77777777-7777-4777-8777-777777777777'::uuid, 'riley@roomies.test', 'Riley Ortega'),
    ('88888888-8888-4888-8888-888888888888'::uuid, 'noah@roomies.test', 'Noah Brooks')
) as person(id, email, display_name);

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  person.id::text,
  person.id,
  jsonb_build_object('sub', person.id::text, 'email', person.email),
  'email',
  now(),
  now(),
  now()
from (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'maya@roomies.test'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'jordan@roomies.test'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'priya@roomies.test'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'sam@roomies.test'),
    ('55555555-5555-4555-8555-555555555555'::uuid, 'alex@roomies.test'),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'chris@roomies.test'),
    ('77777777-7777-4777-8777-777777777777'::uuid, 'riley@roomies.test'),
    ('88888888-8888-4888-8888-888888888888'::uuid, 'noah@roomies.test')
) as person(id, email);

update public.profiles as p
set
  display_name = s.display_name,
  bio = s.bio,
  budget_min = s.budget_min,
  budget_max = s.budget_max,
  move_in_date = s.move_in_date,
  city = s.city,
  neighborhood = s.neighborhood,
  latitude = s.latitude,
  longitude = s.longitude,
  cleanliness = s.cleanliness,
  sleep_schedule = s.sleep_schedule,
  noise_level = s.noise_level,
  guests = s.guests,
  pets = s.pets,
  smoking = s.smoking,
  housing = s.housing,
  onboarding_complete = true
from (
  values
    (
      '11111111-1111-4111-8111-111111111111'::uuid,
      'Maya Alvarez',
      'Design researcher who cooks most nights and likes a quiet apartment after 10.',
      1000, 1400, date '2026-06-01', 'Austin', 'Downtown',
      30.26720, -97.74310, 5, 'early_bird', 2, 'rarely', 'no_pets', 'never', 'need_room'
    ),
    (
      '22222222-2222-4222-8222-222222222222'::uuid,
      'Jordan Lee',
      'Night-shift barista with a very social cat. Fine with a lived-in place.',
      600, 900, date '2026-09-01', 'Austin', 'South Congress',
      30.25000, -97.75000, 2, 'night_owl', 4, 'often', 'has_pets', 'outside', 'either'
    ),
    (
      '33333333-3333-4333-8333-333333333333'::uuid,
      'Priya Shah',
      'Grad student looking for a calm place near campus. Happy to share groceries.',
      900, 1600, date '2026-07-01', 'Austin', 'West Campus',
      30.28490, -97.73410, 4, 'flexible', 3, 'sometimes', 'ok_with_pets', 'no_preference', 'need_room'
    ),
    (
      '44444444-4444-4444-8444-444444444444'::uuid,
      'Sam Patel',
      'Has a sunny second bedroom in Hyde Park. Up early, plants everywhere.',
      1100, 1500, date '2026-06-15', 'Austin', 'Hyde Park',
      30.30720, -97.75600, 4, 'early_bird', 2, 'sometimes', 'none', 'never', 'have_room'
    ),
    (
      '55555555-5555-4555-8555-555555555555'::uuid,
      'Alex Kim',
      'Editor working from home. Looking for a roommate who treats the place gently.',
      1800, 2400, date '2026-08-01', 'Brooklyn', 'Park Slope',
      40.65010, -73.94960, 4, 'early_bird', 2, 'rarely', 'no_pets', 'never', 'need_room'
    ),
    (
      '66666666-6666-4666-8666-666666666666'::uuid,
      'Chris Nguyen',
      'Plays records, cooks for friends, and wants someone easygoing about both.',
      1600, 2200, date '2026-07-15', 'Brooklyn', 'Williamsburg',
      40.70810, -73.95710, 3, 'flexible', 3, 'sometimes', 'ok_with_pets', 'outside', 'either'
    ),
    (
      '77777777-7777-4777-8777-777777777777'::uuid,
      'Riley Ortega',
      'Keeps the kitchen spotless and is usually asleep by 10. Spare room available.',
      1000, 1300, date '2026-05-15', 'Austin', 'East Austin',
      30.26720, -97.72000, 5, 'early_bird', 1, 'rarely', 'none', 'never', 'have_room'
    ),
    (
      '88888888-8888-4888-8888-888888888888'::uuid,
      'Noah Brooks',
      'Loud, late, and the proud parent of two dogs. Brooklyn only.',
      2800, 3500, date '2026-12-01', 'Brooklyn', 'Bed-Stuy',
      40.67820, -73.94420, 1, 'night_owl', 5, 'often', 'has_pets', 'inside', 'have_room'
    )
) as s (
  id, display_name, bio, budget_min, budget_max, move_in_date, city, neighborhood,
  latitude, longitude, cleanliness, sleep_schedule, noise_level, guests, pets, smoking, housing
)
where p.id = s.id;

insert into public.profile_interests (profile_id, interest_id)
select person.profile_id, interest.id
from (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'cooking'),
    ('11111111-1111-4111-8111-111111111111'::uuid, 'hiking'),
    ('11111111-1111-4111-8111-111111111111'::uuid, 'coffee'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'gaming'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'movies'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'cooking'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'yoga'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'plants'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'coffee'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'cooking'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'hiking'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'coffee'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'plants'),
    ('55555555-5555-4555-8555-555555555555'::uuid, 'reading'),
    ('55555555-5555-4555-8555-555555555555'::uuid, 'coffee'),
    ('55555555-5555-4555-8555-555555555555'::uuid, 'art'),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'music'),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'movies'),
    ('66666666-6666-4666-8666-666666666666'::uuid, 'cooking'),
    ('77777777-7777-4777-8777-777777777777'::uuid, 'yoga'),
    ('77777777-7777-4777-8777-777777777777'::uuid, 'plants'),
    ('77777777-7777-4777-8777-777777777777'::uuid, 'hiking'),
    ('88888888-8888-4888-8888-888888888888'::uuid, 'gaming')
) as person(profile_id, slug)
join public.interests interest on interest.slug = person.slug;
