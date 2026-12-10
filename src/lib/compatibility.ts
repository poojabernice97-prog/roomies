/**
 * Roommate compatibility score. The same weights and formulas are implemented in
 * `private.compatibility_score` (see supabase/migrations). Keep the two in sync.
 *
 * weights: interests=20 budget=15 move_in=10 location=15 cleanliness=10 sleep=10 noise=5 guests=5 pets=5 smoking=5
 */

export const WEIGHTS = {
  interests: 20,
  budget: 15,
  moveIn: 10,
  location: 15,
  cleanliness: 10,
  sleep: 10,
  noise: 5,
  guests: 5,
  pets: 5,
  smoking: 5,
} as const;

export type SleepSchedule = 'early_bird' | 'night_owl' | 'flexible';
export type GuestFrequency = 'rarely' | 'sometimes' | 'often';
export type PetPreference = 'none' | 'has_pets' | 'ok_with_pets' | 'no_pets';
export type SmokingPreference = 'never' | 'outside' | 'inside' | 'no_preference';

export type Lifestyle = {
  budgetMin: number | null;
  budgetMax: number | null;
  moveInDate: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  cleanliness: number | null;
  sleepSchedule: SleepSchedule | null;
  noiseLevel: number | null;
  guests: GuestFrequency | null;
  pets: PetPreference | null;
  smoking: SmokingPreference | null;
  interests: string[];
};

export type ScorePart = keyof typeof WEIGHTS;

export type ScoreBreakdown = {
  total: number;
  parts: Record<ScorePart, number>;
};

const EARTH_RADIUS_KM = 6371;

const GUEST_RANK: Record<GuestFrequency, number> = {
  rarely: 0,
  sometimes: 1,
  often: 2,
};

/** Fraction of the pets weight, as numerator/denominator so the math stays exact. */
const PET_FACTOR: Record<PetPreference, Record<PetPreference, readonly [number, number]>> = {
  none: { none: [1, 1], has_pets: [2, 5], ok_with_pets: [4, 5], no_pets: [1, 1] },
  has_pets: { none: [2, 5], has_pets: [4, 5], ok_with_pets: [1, 1], no_pets: [0, 1] },
  ok_with_pets: { none: [4, 5], has_pets: [1, 1], ok_with_pets: [1, 1], no_pets: [3, 5] },
  no_pets: { none: [1, 1], has_pets: [0, 1], ok_with_pets: [3, 5], no_pets: [1, 1] },
};

const SMOKING_FACTOR: Record<
  SmokingPreference,
  Record<SmokingPreference, readonly [number, number]>
> = {
  never: { never: [1, 1], outside: [2, 5], inside: [0, 1], no_preference: [4, 5] },
  outside: { never: [2, 5], outside: [1, 1], inside: [1, 5], no_preference: [4, 5] },
  inside: { never: [0, 1], outside: [1, 5], inside: [1, 1], no_preference: [4, 5] },
  no_preference: { never: [4, 5], outside: [4, 5], inside: [4, 5], no_preference: [1, 1] },
};

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

function utcDayNumber(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return Number.NaN;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

function interestPoints(a: string[], b: string[]): number {
  const left = new Set(a.map((slug) => slug.toLowerCase()));
  const right = new Set(b.map((slug) => slug.toLowerCase()));
  if (left.size === 0 && right.size === 0) {
    return WEIGHTS.interests / 2;
  }
  if (left.size === 0 || right.size === 0) {
    return 0;
  }
  let shared = 0;
  for (const slug of left) {
    if (right.has(slug)) {
      shared += 1;
    }
  }
  const union = left.size + right.size - shared;
  return (WEIGHTS.interests * shared) / union;
}

function budgetPoints(a: Lifestyle, b: Lifestyle): number {
  if (a.budgetMin == null || a.budgetMax == null || b.budgetMin == null || b.budgetMax == null) {
    return WEIGHTS.budget / 2;
  }
  const overlapLeft = Math.max(a.budgetMin, b.budgetMin);
  const overlapRight = Math.min(a.budgetMax, b.budgetMax);
  if (overlapRight >= overlapLeft) {
    const overlap = overlapRight - overlapLeft;
    const smaller = Math.max(Math.min(a.budgetMax - a.budgetMin, b.budgetMax - b.budgetMin), 1);
    return (WEIGHTS.budget * Math.min(overlap, smaller)) / smaller;
  }
  const gap = overlapLeft - overlapRight;
  if (gap >= 300) {
    return 0;
  }
  return (WEIGHTS.budget * (300 - gap)) / 300 / 2;
}

function moveInPoints(a: string | null, b: string | null): number {
  if (!a || !b) {
    return WEIGHTS.moveIn / 2;
  }
  const days = Math.abs(utcDayNumber(a) - utcDayNumber(b));
  if (!Number.isFinite(days) || days >= 120) {
    return 0;
  }
  return (WEIGHTS.moveIn * (120 - days)) / 120;
}

function locationPoints(a: Lifestyle, b: Lifestyle): number {
  const sameCity = Boolean(
    a.city && b.city && a.city.trim().toLowerCase() === b.city.trim().toLowerCase(),
  );
  const aLocated = a.latitude != null && a.longitude != null;
  const bLocated = b.latitude != null && b.longitude != null;
  if (aLocated && bLocated) {
    const km = haversineKm(
      a.latitude as number,
      a.longitude as number,
      b.latitude as number,
      b.longitude as number,
    );
    if (km <= 5) return WEIGHTS.location;
    if (km <= 15) return 12;
    if (km <= 40) return 8;
    if (km <= 80) return 4;
    if (sameCity) return 2;
    return 0;
  }
  if (sameCity) return 10;
  if (!a.city && !b.city) return 4;
  return 0;
}

function scalePoints(weight: number, a: number | null, b: number | null): number {
  if (a == null || b == null) {
    return weight / 2;
  }
  return (weight * (4 - Math.abs(a - b))) / 4;
}

function sleepPoints(a: SleepSchedule | null, b: SleepSchedule | null): number {
  if (!a || !b) return WEIGHTS.sleep / 2;
  if (a === b) return WEIGHTS.sleep;
  if (a === 'flexible' || b === 'flexible') return (WEIGHTS.sleep * 7) / 10;
  return (WEIGHTS.sleep * 3) / 20;
}

function guestPoints(a: GuestFrequency | null, b: GuestFrequency | null): number {
  if (!a || !b) return WEIGHTS.guests / 2;
  const gap = Math.abs(GUEST_RANK[a] - GUEST_RANK[b]);
  if (gap === 0) return WEIGHTS.guests;
  if (gap === 1) return 3;
  return 0;
}

function matrixPoints(
  weight: number,
  a: string | null,
  b: string | null,
  matrix: Record<string, Record<string, readonly [number, number]>>,
): number {
  if (!a || !b) return weight / 2;
  const factor = matrix[a]?.[b];
  if (!factor) return 0;
  return (weight * factor[0]) / factor[1];
}

export function compatibilityScore(a: Lifestyle, b: Lifestyle): ScoreBreakdown {
  const parts: Record<ScorePart, number> = {
    interests: interestPoints(a.interests, b.interests),
    budget: budgetPoints(a, b),
    moveIn: moveInPoints(a.moveInDate, b.moveInDate),
    location: locationPoints(a, b),
    cleanliness: scalePoints(WEIGHTS.cleanliness, a.cleanliness, b.cleanliness),
    sleep: sleepPoints(a.sleepSchedule, b.sleepSchedule),
    noise: scalePoints(WEIGHTS.noise, a.noiseLevel, b.noiseLevel),
    guests: guestPoints(a.guests, b.guests),
    pets: matrixPoints(WEIGHTS.pets, a.pets, b.pets, PET_FACTOR),
    smoking: matrixPoints(WEIGHTS.smoking, a.smoking, b.smoking, SMOKING_FACTOR),
  };
  const raw = Object.values(parts).reduce((sum, value) => sum + value, 0);
  const total = Math.max(0, Math.min(100, Math.round(raw)));
  return { total, parts };
}

export function topMatchReasons(breakdown: ScoreBreakdown, limit = 3): string[] {
  const labels: Record<ScorePart, string> = {
    interests: 'Shared interests',
    budget: 'Budget lines up',
    moveIn: 'Similar move-in',
    location: 'Lives nearby',
    cleanliness: 'Same cleanliness',
    sleep: 'Sleep schedule fits',
    noise: 'Similar noise level',
    guests: 'Guest habits match',
    pets: 'Pet compatible',
    smoking: 'Smoking compatible',
  };
  return (Object.keys(WEIGHTS) as ScorePart[])
    .map((part) => ({ part, ratio: breakdown.parts[part] / WEIGHTS[part] }))
    .filter((entry) => entry.ratio >= 0.75)
    .sort((left, right) => right.ratio - left.ratio)
    .slice(0, limit)
    .map((entry) => labels[entry.part]);
}
