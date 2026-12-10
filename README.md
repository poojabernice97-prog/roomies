# Roomies

Roomies matches people who want to live together. It works like a swipe app, but the deck is ordered by a compatibility score: interests, budget, move-in date, distance, and the habits that decide whether a lease will feel calm.

This repository is a working baseline. Accounts, profiles, swipes, matches, chat, reports, and blocks are real. Ranking is a deterministic database function, not a model. Push delivery is wired far enough to register a device and store the token.

## Stack

- Expo SDK 58 with Expo Router, TypeScript, one codebase for iOS and Android
- Supabase Postgres, Auth (email and password), Storage, and Realtime
- PostGIS for distance filtering, plus latitude and longitude on the profile
- Vitest for the scoring formula and small helpers

## Run the app

```bash
npm install
cp .env.example .env
npx expo start
```

Open the project in Expo Go, a simulator, or the web bundler. Without Supabase keys, the welcome screen offers **Preview with sample roommates**. That path stays on the device: swipes, chat, reports, and blocks are not shared. Add keys when you want accounts and live chat.

The anon key in `.env` is a public client key. Do not put the service role key in the app.

## Create the Supabase project

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In **Project Settings → API**, copy the project URL and the anon key, or the newer publishable key. Put the publishable key in `EXPO_PUBLIC_SUPABASE_ANON_KEY` if that is what the dashboard shows. Both are public client keys.
3. In **Authentication → Providers → Email**, leave email sign-in on. For a local trial, turn off “Confirm email” so sign-up returns a session immediately. If confirmation stays on, the app tells the person to check their inbox.
4. Enable **PostGIS** in the `extensions` schema if it is not already there. The migration does `create extension if not exists postgis with schema extensions`. Supabase’s SQL snippet uses that schema. If PostGIS is already installed somewhere else, move it to `extensions` before running the migration.
5. Apply the database:

**SQL editor.** Run `supabase/migrations/20261210012025_init_roomies.sql`, then `supabase/migrations/20261210031708_revoke_anon_get_my_blocks.sql`, then `supabase/seed.sql`.

**Supabase CLI.** Install the CLI, run `supabase link`, then `supabase db push`. Locally, `supabase start` and `supabase db reset` apply the migrations and the seed.

Seed accounts all use the password `RoomiesDemo!1`:

| Email               | City     |
| ------------------- | -------- |
| maya@roomies.test   | Austin   |
| sam@roomies.test    | Austin   |
| jordan@roomies.test | Austin   |
| priya@roomies.test  | Austin   |
| riley@roomies.test  | Austin   |
| alex@roomies.test   | Brooklyn |
| chris@roomies.test  | Brooklyn |
| noah@roomies.test   | Brooklyn |

Create your own account in the app to swipe on them. Signing in as a seed user also works after the seed has run.

`scripts/verify-sql.sh` loads the migrations and seed on a throwaway Postgres database and checks scores plus row-level security. CI runs the same script. It needs Postgres with PostGIS and the `psql` client.

## Data model

| Table                            | What it stores                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `profiles`                       | One row per auth user: bio, budget, move-in date, city, coordinates, PostGIS point, and lifestyle answers              |
| `interests`, `profile_interests` | Shared catalog and the interests a person picked                                                                       |
| `photos`                         | Storage path for a profile photo. Files live in the private `profile-photos` bucket under `{user id}/...`              |
| `swipes`                         | One like or pass from one person to another                                                                            |
| `matches`, `conversations`       | Created by a trigger when both people have liked each other. The pair is stored in id order so it cannot be duplicated |
| `messages`                       | Chat for a match. Realtime listens for inserts                                                                         |
| `blocks`                         | One-way blocks. Either direction hides profiles, the feed, matches, and messages                                       |
| `reports`                        | A reason and optional details. Reports do not by themselves block anyone                                               |
| `push_tokens`                    | Expo push tokens registered from the profile screen                                                                    |

Row Level Security is on for every table. Signed-in users can read completed profiles that have not blocked them, change only their own profile, see only their own swipes, and read messages only for matches they belong to. Blocks are enforced in the policies, including the case where the other person blocked you, so that list is not exposed. `get_my_blocks()` is the one definer function that returns names of people you blocked after their profiles are hidden. Only signed-in users may execute it; the `anon` role cannot.

A new auth user gets an empty profile from a trigger. The app marks `onboarding_complete` only after the required answers are saved.

## Compatibility score

`private.compatibility_score` ranks two profiles from 0 to 100. `get_candidate_feed` returns people you have not swiped, excluding blocks, highest score first. Pass `max_distance_meters` to keep the deck inside a PostGIS radius. The same formula lives in `src/lib/compatibility.ts` and is what the tests lock.

| Part        | Points | How it is scored                                                               |
| ----------- | ------ | ------------------------------------------------------------------------------ |
| Interests   | 20     | Jaccard overlap of the interest sets. Both empty is half credit                |
| Budget      | 15     | Overlap divided by the tighter range. A gap under $300 gets partial credit     |
| Move-in     | 10     | Full credit on the same day, falling to zero at 120 days                       |
| Location    | 15     | Distance buckets from 5 km to 80 km, then city name if coordinates are missing |
| Cleanliness | 10     | Closer on a 1–5 scale scores higher                                            |
| Sleep       | 10     | Same schedule is full credit. Flexible is a partial match                      |
| Noise       | 5      | 1 is quiet and 5 is loud. Similar levels score higher                          |
| Guests      | 5      | Rarely, sometimes, or often. Neighbors on that scale still get some credit     |
| Pets        | 5      | A fixed matrix. “I have pets” and “no pets please” score zero                  |
| Smoking     | 5      | A fixed matrix. Never and inside score zero                                    |

The card shows the database score. The short reasons under it are the strongest parts of that same formula.

## Push notifications

The profile screen asks for permission, creates an Android channel, and requests an Expo push token when an EAS project id is present. Live mode stores the token in `push_tokens`. Nothing sends a notification yet. Delivery on a new match or message belongs in a server job that reads those tokens. Credentials for FCM and APNs are described in the [Expo push setup guide](https://docs.expo.dev/push-notifications/push-notifications-setup/).

Chat uses a Supabase Realtime subscription on `messages` inserts for that conversation. The migration adds `messages` to the `supabase_realtime` publication when the publication exists, which it does on Supabase.

## Checks

```bash
npm test
npm run typecheck
npm run lint
bash scripts/verify-sql.sh
```

## Roadmap

- Email confirmation and password reset deep links through the `roomies://` scheme
- A server job that sends a push when a match is created or a message arrives
- Multiple photos, and a way to change a like into a pass
- Show people who already liked you
- Age range, gender, and “have a room / need a room” inside the score
- Moderation queue for reports, and an appeal for blocks
- Dark mode and a calmer empty state when the city has nobody new
